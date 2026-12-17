import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  verifyOtpChallengeToken,
  createAdminOtpChallenge,
  maskEmail,
} from "@/lib/auth/admin-otp";
import { rateLimit, clientKeyFromRequest } from "@/lib/rate-limit";
import { sendAdminLoginOtpEmail } from "@/lib/email/service";

const resendSchema = z.object({
  challengeToken: z.string().min(10, "Verification session is missing."),
});

export async function POST(req: NextRequest) {
  if (!rateLimit(clientKeyFromRequest(req, "admin-otp-resend"), 5, 15 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Too many OTP resend requests. Please wait a few minutes." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = resendSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  const tokenCheck = verifyOtpChallengeToken(parsed.data.challengeToken, {
    allowExpiredForResend: true,
  });
  if (!tokenCheck.valid) {
    return NextResponse.json({ error: tokenCheck.error }, { status: 401 });
  }

  if (!rateLimit(`admin-otp-resend-user:${tokenCheck.userId}`, 5, 15 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Too many OTP requests for this admin account. Please try again later." },
      { status: 429 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: tokenCheck.userId },
  });

  if (!user || !user.isActive || user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Administrator account not found or deactivated." },
      { status: 403 }
    );
  }

  const challenge = await createAdminOtpChallenge(user.id);
  const emailRes = await sendAdminLoginOtpEmail({
    name: user.name,
    email: user.email,
    otpCode: challenge.otpCode,
    expiryMinutes: 10,
    userAgent: req.headers.get("user-agent"),
  });

  if (!emailRes.success) {
    return NextResponse.json(
      { error: "Failed to resend OTP verification email. Please try again." },
      { status: 503 }
    );
  }

  return NextResponse.json({
    success: true,
    challengeToken: challenge.challengeToken,
    maskedEmail: maskEmail(emailRes.deliveredTo || user.email),
    expiresInSeconds: challenge.expiresInSeconds,
    message: "A new 6-digit verification code has been sent.",
  });
}
