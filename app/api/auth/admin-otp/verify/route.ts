import { NextRequest, NextResponse, after } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { verifyAdminOtpChallenge } from "@/lib/auth/admin-otp";
import { createSession, setSessionCookie } from "@/lib/auth/session";
import { rateLimit, clientKeyFromRequest } from "@/lib/rate-limit";
import { sendLoginAlertEmail } from "@/lib/email/service";

const verifyOtpSchema = z.object({
  challengeToken: z.string().min(10, "Verification session is missing."),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Please enter the 6-digit numeric OTP sent to your email."),
});

export async function POST(req: NextRequest) {
  if (!rateLimit(clientKeyFromRequest(req, "admin-otp-verify"), 15, 15 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Too many OTP verification attempts. Please wait a few minutes and try again." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = verifyOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid OTP input." },
      { status: 400 }
    );
  }

  const result = await verifyAdminOtpChallenge(parsed.data.challengeToken, parsed.data.otp);
  if (!result.valid) {
    return NextResponse.json(
      {
        error: result.error,
        remainingAttempts: result.remainingAttempts,
        code: "INVALID_OTP",
      },
      { status: 401 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: result.userId },
  });

  if (!user || !user.isActive || user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Administrator account not found or deactivated." },
      { status: 403 }
    );
  }

  const userAgent = req.headers.get("user-agent");
  const { rawToken, expiresAt } = await createSession(user.id, userAgent);
  await setSessionCookie(rawToken, expiresAt, user.role);

  after(async () => {
    await sendLoginAlertEmail({
      name: user.name,
      email: user.email,
      identifier: `${user.email} (2FA OTP Verified)`,
      userAgent,
    }).catch((err) => {
      console.error("Admin OTP login alert email failed:", err);
    });
  });

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
    },
  });
}
