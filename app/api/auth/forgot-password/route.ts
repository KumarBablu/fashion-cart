import crypto from "crypto";
import { NextRequest, NextResponse, after } from "next/server";
import { prisma } from "@/lib/db";
import { generatePasswordResetToken } from "@/lib/auth/password-reset";
import { sendPasswordResetEmail } from "@/lib/email/service";
import { rateLimit, clientKeyFromRequest } from "@/lib/rate-limit";
import { logSecurityEvent, getRequestIp } from "@/lib/security/audit";
import { z } from "zod";

const forgotSchema = z.object({
  identifier: z.string().trim().min(3, "Please enter your registered email address or mobile number"),
});

export async function POST(req: NextRequest) {
  if (!rateLimit(clientKeyFromRequest(req, "forgot-password"), 10, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many password recovery attempts. Please try again in a few minutes." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = forgotSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
  }

  const raw = parsed.data.identifier.trim();
  let user = null;

  if (raw.includes("@")) {
    user = await prisma.user.findUnique({
      where: { email: raw.toLowerCase() },
    });
  } else {
    const digits = raw.replace(/\D/g, "").slice(-10);
    if (digits.length === 10) {
      user = await prisma.user.findFirst({
        where: {
          OR: [
            { phone: digits },
            { phone: `+91${digits}` },
            { email: raw.toLowerCase() },
          ],
        },
      });
    } else {
      user = await prisma.user.findUnique({
        where: { email: raw.toLowerCase() },
      });
    }
  }

  // If active user exists, persist single-use token hash and dispatch password reset email
  if (user && user.isActive) {
    const origin = req.nextUrl.origin || process.env.NEXT_PUBLIC_APP_URL || "https://jyomera.vercel.app";
    const { token, code: recoveryCode, expiresAt } = generatePasswordResetToken(user);
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const resetUrl = `${origin}/reset-password?token=${token}`;

    await prisma.passwordResetToken.deleteMany({ where: { email: user.email } }).catch(() => null);
    await prisma.passwordResetToken.create({
      data: {
        email: user.email,
        token: tokenHash,
        expiresAt,
      },
    }).catch(() => null);

    logSecurityEvent({
      event: "AUTH_PASSWORD_RESET_REQUESTED",
      severity: "INFO",
      actorId: user.id,
      ip: getRequestIp(req.headers),
    });

    const targetUser = user;
    after(async () => {
      await sendPasswordResetEmail(
        { name: targetUser.name, email: targetUser.email },
        resetUrl,
        recoveryCode
      ).catch((err) => {
        console.error("Password reset email dispatch failed:", err);
      });
    });
  }

  // Uniform generic response to prevent account and name enumeration
  return NextResponse.json({
    success: true,
    message: "If an active account exists with the provided email or mobile number, password reset instructions have been dispatched.",
  });
}
