import crypto from "crypto";
import { prisma } from "@/lib/db";

export const ADMIN_OTP_TTL_MINUTES = 10;
export const ADMIN_OTP_TTL_MS = ADMIN_OTP_TTL_MINUTES * 60 * 1000;
export const ADMIN_OTP_MAX_ATTEMPTS = 5;
const RESEND_GRACE_MS = 30 * 60 * 1000;

function getOtpSecret(): string {
  return process.env.SESSION_SECRET || process.env.JWT_SECRET || "fc-auth-security-salt-v1";
}

/** Generates a cryptographically secure 6-digit numeric OTP. */
export function generateOtpCode(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

/** Computes an HMAC-SHA256 digest of the OTP bound to its challenge ID. */
export function hashOtpCode(challengeId: string, otpCode: string): string {
  return crypto
    .createHmac("sha256", getOtpSecret())
    .update(`${challengeId}:${otpCode.trim()}`)
    .digest("hex");
}

/** Signs an admin OTP challenge token bound to challengeId, userId, and expiry. */
export function signOtpChallengeToken(challengeId: string, userId: string, expiresAtMs: number): string {
  const payload = `${challengeId}:${userId}:${expiresAtMs}`;
  const signature = crypto
    .createHmac("sha256", getOtpSecret())
    .update(`admin-otp:${payload}`)
    .digest("hex");
  return Buffer.from(`${payload}:${signature}`).toString("base64url");
}

/** Verifies the cryptographic signature and expiry of an admin OTP challenge token. */
export function verifyOtpChallengeToken(
  token: string,
  options?: { allowExpiredForResend?: boolean }
):
  | { valid: true; challengeId: string; userId: string; expiresAtMs: number }
  | { valid: false; error: string } {
  try {
    if (!token || typeof token !== "string") {
      return { valid: false, error: "Missing verification challenge. Please sign in again." };
    }

    const decoded = Buffer.from(token, "base64url").toString("utf-8");
    const parts = decoded.split(":");
    if (parts.length !== 4) {
      return { valid: false, error: "Malformed verification challenge." };
    }

    const [challengeId, userId, expiresAtStr, signature] = parts;
    if (!challengeId || !userId || !expiresAtStr || !signature) {
      return { valid: false, error: "Malformed verification challenge." };
    }

    const expiresAtMs = parseInt(expiresAtStr, 10);
    if (isNaN(expiresAtMs)) {
      return { valid: false, error: "Malformed verification challenge." };
    }

    const payload = `${challengeId}:${userId}:${expiresAtStr}`;
    const expectedSig = crypto
      .createHmac("sha256", getOtpSecret())
      .update(`admin-otp:${payload}`)
      .digest("hex");

    const sigBuf = Buffer.from(signature, "utf-8");
    const expBuf = Buffer.from(expectedSig, "utf-8");
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return { valid: false, error: "Invalid verification challenge signature." };
    }

    const now = Date.now();
    if (options?.allowExpiredForResend) {
      if (now > expiresAtMs + RESEND_GRACE_MS) {
        return { valid: false, error: "Login session timed out. Please re-enter your password." };
      }
    } else if (now > expiresAtMs) {
      return { valid: false, error: "OTP has expired. Please click 'Resend OTP' to receive a new code." };
    }

    return { valid: true, challengeId, userId, expiresAtMs };
  } catch {
    return { valid: false, error: "Invalid verification challenge." };
  }
}

/** Masks an email address for safe UI display without exposing the full address. */
export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  if (local.length <= 2) return `${local[0] || "*"}***@${domain}`;
  const head = local.slice(0, 2);
  const tail = local.length > 4 ? local.slice(-2) : "";
  return `${head}***${tail}@${domain}`;
}

/** Creates a single-use, attempt-limited OTP challenge in PostgreSQL and invalidates prior active ones. */
export async function createAdminOtpChallenge(userId: string) {
  const challengeId = crypto.randomUUID();
  const otpCode = generateOtpCode();
  const expiresAtMs = Date.now() + ADMIN_OTP_TTL_MS;
  const expiresAt = new Date(expiresAtMs);
  const codeHash = hashOtpCode(challengeId, otpCode);
  const challengeToken = signOtpChallengeToken(challengeId, userId, expiresAtMs);

  await prisma.$transaction([
    prisma.adminOtpChallenge.updateMany({
      where: { userId, consumedAt: null },
      data: { consumedAt: new Date() },
    }),
    prisma.adminOtpChallenge.create({
      data: {
        id: challengeId,
        userId,
        codeHash,
        maxAttempts: ADMIN_OTP_MAX_ATTEMPTS,
        expiresAt,
      },
    }),
  ]);

  return {
    challengeId,
    challengeToken,
    otpCode,
    expiresAt,
    expiresInSeconds: ADMIN_OTP_TTL_MINUTES * 60,
  };
}

/** Verifies an entered 6-digit OTP against the signed challenge and consumes it atomically on success. */
export async function verifyAdminOtpChallenge(
  challengeToken: string,
  enteredOtp: string
): Promise<
  | { valid: true; userId: string }
  | { valid: false; error: string; remainingAttempts?: number }
> {
  const cleanedOtp = (enteredOtp || "").trim();
  if (!/^\d{6}$/.test(cleanedOtp)) {
    return { valid: false, error: "Please enter a valid 6-digit numeric OTP." };
  }

  const tokenCheck = verifyOtpChallengeToken(challengeToken);
  if (!tokenCheck.valid) {
    return { valid: false, error: tokenCheck.error };
  }

  const record = await prisma.adminOtpChallenge.findUnique({
    where: { id: tokenCheck.challengeId },
  });

  if (!record || record.userId !== tokenCheck.userId) {
    return { valid: false, error: "Verification session not found. Please log in again." };
  }

  if (record.consumedAt) {
    return { valid: false, error: "This OTP has already been used or invalidated. Please request a new code." };
  }

  if (record.expiresAt < new Date()) {
    return { valid: false, error: "OTP has expired. Please click 'Resend OTP' to receive a new code." };
  }

  if (record.attempts >= record.maxAttempts) {
    return {
      valid: false,
      error: "Maximum verification attempts exceeded. Please sign in again.",
      remainingAttempts: 0,
    };
  }

  const expectedHash = hashOtpCode(record.id, cleanedOtp);
  const actualBuf = Buffer.from(expectedHash, "utf-8");
  const storedBuf = Buffer.from(record.codeHash, "utf-8");
  const isMatch =
    actualBuf.length === storedBuf.length && crypto.timingSafeEqual(actualBuf, storedBuf);

  if (!isMatch) {
    const nextAttempts = record.attempts + 1;
    const remainingAttempts = Math.max(0, record.maxAttempts - nextAttempts);

    await prisma.adminOtpChallenge.update({
      where: { id: record.id },
      data: {
        attempts: { increment: 1 },
        ...(remainingAttempts === 0 ? { consumedAt: new Date() } : {}),
      },
    });

    return {
      valid: false,
      error:
        remainingAttempts > 0
          ? `Incorrect OTP code. ${remainingAttempts} attempt${remainingAttempts === 1 ? "" : "s"} remaining.`
          : "Too many incorrect OTP attempts. Please sign in with your password again.",
      remainingAttempts,
    };
  }

  // Atomically mark challenge as consumed so concurrent requests cannot reuse the same OTP
  const consumed = await prisma.adminOtpChallenge.updateMany({
    where: {
      id: record.id,
      consumedAt: null,
      attempts: { lt: record.maxAttempts },
    },
    data: { consumedAt: new Date() },
  });

  if (consumed.count === 0) {
    return { valid: false, error: "This OTP has already been used. Please request a new code." };
  }

  return { valid: true, userId: record.userId };
}
