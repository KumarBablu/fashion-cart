import crypto from "crypto";
import { NextRequest, NextResponse, after } from "next/server";
import { prisma } from "@/lib/db";
import { verifyPasswordResetToken } from "@/lib/auth/password-reset";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { syncUserToStore } from "@/lib/auth/session";
import { sendPasswordChangedEmail } from "@/lib/email/service";
import { rateLimit, clientKeyFromRequest } from "@/lib/rate-limit";
import { logSecurityEvent, getRequestIp } from "@/lib/security/audit";
import { z } from "zod";

const resetSchema = z.object({
  token: z.string().min(1, "Reset token is required"),
  code: z.string().optional(),
  newPassword: z.string().min(8, "Password must be at least 8 characters"),
});

export async function POST(req: NextRequest) {
  if (!rateLimit(clientKeyFromRequest(req, "reset-password"), 5, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many password reset attempts. Please try again later." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = resetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
  }

  const { token, code, newPassword } = parsed.data;
  const verification = await verifyPasswordResetToken(token, code);

  if (!verification.valid || !verification.user) {
    return NextResponse.json({ error: verification.error || "Invalid or expired token." }, { status: 400 });
  }

  // Enforce changing to a genuinely new password so replay via same hash cannot bypass binding
  const isSamePassword = await verifyPassword(newPassword, verification.user.passwordHash);
  if (isSamePassword) {
    return NextResponse.json(
      { error: "Please choose a new password different from your current password." },
      { status: 400 }
    );
  }

  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const passwordHash = await hashPassword(newPassword);

  const updatedUser = await prisma.$transaction(async (tx) => {
    // Enforce single-use DB token when PasswordResetToken records exist for this email
    const existingTokens = await tx.passwordResetToken.count({
      where: { email: verification.user.email },
    });
    if (existingTokens > 0) {
      const consumed = await tx.passwordResetToken.deleteMany({
        where: {
          email: verification.user.email,
          token: tokenHash,
          expiresAt: { gte: new Date() },
        },
      });
      if (consumed.count === 0) {
        return null;
      }
      await tx.passwordResetToken.deleteMany({ where: { email: verification.user.email } });
    }

    const updated = await tx.user.update({
      where: { id: verification.user.id },
      data: { passwordHash },
    });

    // Invalidate all existing sessions for security
    await tx.session.deleteMany({
      where: { userId: verification.user.id },
    });

    return updated;
  });

  if (!updatedUser) {
    return NextResponse.json({ error: "Invalid, expired, or already used password reset link." }, { status: 400 });
  }

  logSecurityEvent({
    event: "AUTH_PASSWORD_RESET_COMPLETED",
    severity: "INFO",
    actorId: updatedUser.id,
    actorRole: updatedUser.role,
    ip: getRequestIp(req.headers),
  });

  after(async () => {
    await syncUserToStore(updatedUser, "jewellery").catch(() => null);
    await sendPasswordChangedEmail({
      name: updatedUser.name,
      email: updatedUser.email,
    }).catch((err) => {
      console.error("Password changed email dispatch failed:", err);
    });
  });

  return NextResponse.json({
    success: true,
    message: "Your password has been reset successfully. You can now login with your new password.",
  });
}
