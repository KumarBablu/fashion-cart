import { NextRequest, NextResponse, after } from "next/server";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { createSession, setSessionCookie, syncUserToStore } from "@/lib/auth/session";
import { createAdminOtpChallenge, maskEmail } from "@/lib/auth/admin-otp";
import { loginSchema } from "@/lib/validation/schemas";
import { rateLimit, clientKeyFromRequest } from "@/lib/rate-limit";
import { sendLoginAlertEmail, sendFailedLoginAlertEmail, sendAdminLoginOtpEmail, sendAdminAccessAttemptAlertEmail } from "@/lib/email/service";
import { sendMobileSms, formatLoginAlertSms } from "@/lib/notifications/sms";
import { logSecurityEvent, getRequestIp } from "@/lib/security/audit";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const rawId = (parsed.data.identifier || parsed.data.email || "").trim();
  const password = parsed.data.password;

  if (!rawId) {
    return NextResponse.json(
      { error: "Please enter your email address or mobile number." },
      { status: 400 }
    );
  }

  // Rate limit by IP + identifier
  if (
    !rateLimit(clientKeyFromRequest(req, "login"), 20, 15 * 60 * 1000) ||
    !rateLimit(`login-id:${rawId.toLowerCase()}`, 10, 15 * 60 * 1000)
  ) {
    return NextResponse.json({ error: "Too many attempts. Please try again later." }, { status: 429 });
  }

  let user = null;

  // If identifier has @, query by email
  if (rawId.includes("@")) {
    user = await prisma.user.findUnique({
      where: { email: rawId.toLowerCase() },
    });
  } else {
    // Treat as phone number (or alphanumeric username fallback)
    const phoneDigits = rawId.replace(/\D/g, "").slice(-10);
    if (phoneDigits.length === 10) {
      user = await prisma.user.findFirst({
        where: {
          OR: [
            { phone: phoneDigits },
            { phone: `+91${phoneDigits}` },
            { email: rawId.toLowerCase() },
          ],
        },
      });
    } else {
      user = await prisma.user.findUnique({
        where: { email: rawId.toLowerCase() },
      });
    }
  }

  if (!user) {
    return NextResponse.json(
      {
        error: "No account exists with this email address or mobile number. Please create a new account.",
        code: "ACCOUNT_NOT_FOUND",
      },
      { status: 404 }
    );
  }

  if (!user.isActive) {
    return NextResponse.json(
      {
        error: "This account has been deactivated. Please contact concierge support.",
        code: "ACCOUNT_DEACTIVATED",
      },
      { status: 403 }
    );
  }

  const valid = await verifyPassword(password, user.passwordHash);

  if (!valid) {
    logSecurityEvent({
      event: "AUTH_LOGIN_FAILED",
      severity: "WARN",
      actorId: user.id,
      actorRole: user.role,
      ip: getRequestIp(req.headers),
    });
    // Unauthorized/failed password attempt detected: notify account owner reliably via after()
    const ua = req.headers.get("user-agent");
    after(async () => {
      await sendFailedLoginAlertEmail({
        name: user.name,
        email: user.email,
        identifier: rawId,
        userAgent: ua,
      }).catch((err) => {
        console.error("Failed login alert dispatch error:", err);
      });
    });

    return NextResponse.json(
      {
        error: "Incorrect password. Please try again or use 'Forgot password' to recover your account.",
        code: "INVALID_PASSWORD",
      },
      { status: 401 }
    );
  }

  const effectiveRole = user.role;
  const isAdminPortal = body?.portal === "admin";
  const userAgent = req.headers.get("user-agent");

  // Never allow Admin OTP / sign-in from the public customer login page
  if (effectiveRole === "ADMIN" && !isAdminPortal) {
    after(async () => {
      await sendAdminAccessAttemptAlertEmail({
        attemptEmail: `${rawId} (Public /login attempt)`,
        userAgent,
      }).catch(() => null);
    });
    return NextResponse.json(
      {
        error: "Administrator sign-in is restricted to the private Operations Portal.",
        code: "ADMIN_PORTAL_REQUIRED",
      },
      { status: 403 }
    );
  }

  // Block non-admin customer credentials entered into the private Admin Portal
  if (effectiveRole !== "ADMIN" && isAdminPortal) {
    after(async () => {
      await sendAdminAccessAttemptAlertEmail({
        attemptEmail: rawId,
        userAgent,
      }).catch(() => null);
    });
    return NextResponse.json(
      {
        error: "Access Denied: Administrator privileges are required for this portal.",
        code: "ADMIN_ONLY",
      },
      { status: 403 }
    );
  }

  // Enforce Two-Factor OTP authentication for ALL Administrator logins
  if (effectiveRole === "ADMIN") {
    logSecurityEvent({
      event: "AUTH_ADMIN_OTP_REQUIRED",
      severity: "INFO",
      actorId: user.id,
      actorRole: "ADMIN",
      ip: getRequestIp(req.headers),
    });
    const challenge = await createAdminOtpChallenge(user.id);
    const emailRes = await sendAdminLoginOtpEmail({
      name: user.name,
      email: user.email,
      otpCode: challenge.otpCode,
      expiryMinutes: 10,
      userAgent,
    });

    const hasLiveSmsGateway = Boolean(
      process.env.FAST2SMS_API_KEY ||
        (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER)
    );
    if (hasLiveSmsGateway && user.phone) {
      sendMobileSms({
        to: user.phone,
        message: `JYOMERA Admin OTP: ${challenge.otpCode}. Valid for 10 minutes. Do not share this code with anyone.`,
        templateType: "OTP",
      }).catch((err) => console.error("Admin OTP SMS dispatch error:", err));
    }

    if (!emailRes.success) {
      return NextResponse.json(
        {
          error: "Unable to deliver OTP verification code to your admin email. Please verify SMTP settings.",
          code: "OTP_DELIVERY_FAILED",
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      requiresOtp: true,
      challengeToken: challenge.challengeToken,
      maskedEmail: maskEmail(emailRes.deliveredTo || user.email),
      expiresInSeconds: challenge.expiresInSeconds,
      simulated: emailRes.simulated,
      message: "Verification code sent to your registered admin email.",
    });
  }

  const { rawToken, expiresAt } = await createSession(user.id, userAgent);
  await setSessionCookie(rawToken, expiresAt, user.role);

  logSecurityEvent({
    event: "AUTH_LOGIN_SUCCESS",
    severity: "INFO",
    actorId: user.id,
    actorRole: user.role,
    ip: getRequestIp(req.headers),
  });

  const activeStore = req.cookies.get("fc_store")?.value === "jewellery" ? "jewellery" : "garments";

  // Keep user synced across both store DBs & dispatch Login Alert Email + WhatsApp/SMS reliably via after()
  after(async () => {
    await syncUserToStore(user, "jewellery").catch(() => null);

    await sendLoginAlertEmail({
      name: user.name,
      email: user.email,
      identifier: rawId,
      userAgent,
      store: activeStore,
    }).catch((err) => {
      console.error("Login alert email dispatch failed:", err);
    });

    if (user.phone) {
      await sendMobileSms({
        to: user.phone,
        message: formatLoginAlertSms(user.name),
        templateType: "LOGIN_ALERT",
        store: activeStore,
      }).catch((err) => {
        console.error("Login alert WhatsApp/SMS dispatch failed:", err);
      });
    }
  });

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: effectiveRole,
    },
  });
}
