import { NextRequest, NextResponse, after } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { createSession, setSessionCookie, syncUserToStore } from "@/lib/auth/session";
import { registerSchema } from "@/lib/validation/schemas";
import { rateLimit, clientKeyFromRequest } from "@/lib/rate-limit";
import { sendWelcomeEmail } from "@/lib/email/service";
import { sendMobileSms, formatWelcomeSms } from "@/lib/notifications/sms";
import { generateStandardUserId } from "@/lib/db/identifiers";

export async function POST(req: NextRequest) {
  if (!rateLimit(clientKeyFromRequest(req, "register"), 10, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many attempts. Please try again later." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const { name, email, phone, password } = parsed.data;
  const cleanEmail = email.trim().toLowerCase();
  const cleanPhone = phone ? phone.replace(/\D/g, "").slice(-10) : null;

  // Check if email already registered
  const existingEmail = await prisma.user.findUnique({ where: { email: cleanEmail } });
  if (existingEmail) {
    return NextResponse.json(
      { error: "An account with this email address already exists. Please sign in." },
      { status: 409 }
    );
  }

  // Check if mobile number already registered
  if (cleanPhone) {
    const existingPhone = await prisma.user.findFirst({
      where: {
        OR: [
          { phone: cleanPhone },
          { phone: `+91${cleanPhone}` },
        ],
      },
    });

    if (existingPhone) {
      return NextResponse.json(
        { error: "An account with this mobile number already exists. Please sign in." },
        { status: 409 }
      );
    }
  }

  const passwordHash = await hashPassword(password);
  const userRole = cleanEmail === "bablusoni2825@gmail.com" ? "ADMIN" : "CUSTOMER";
  const standardId = await generateStandardUserId(userRole);

  const user = await prisma.user.create({
    data: {
      id: standardId,
      name: name.trim(),
      email: cleanEmail,
      phone: cleanPhone || undefined,
      passwordHash,
      role: userRole,
    },
  });

  await prisma.cart.create({ data: { userId: user.id } });
  await prisma.wishlist.create({ data: { userId: user.id } });

  const { rawToken, expiresAt } = await createSession(user.id, req.headers.get("user-agent"));
  await setSessionCookie(rawToken, expiresAt);

  const activeStore = req.cookies.get("fc_store")?.value === "jewellery" ? "jewellery" : "garments";

  // Sync user to Jewellery DB and dispatch Welcome Email + WhatsApp/SMS reliably via Next.js after()
  after(async () => {
    await syncUserToStore(user, "jewellery").catch((err) => {
      console.error("Jewellery DB user sync after register failed:", err);
    });

    await sendWelcomeEmail({ name: user.name, email: user.email }, activeStore).catch((err) => {
      console.error("Welcome email failed to dispatch:", err);
    });

    if (user.phone) {
      await sendMobileSms({
        to: user.phone,
        message: formatWelcomeSms(user.name, activeStore),
        templateType: "WELCOME",
        store: activeStore,
      }).catch((err) => {
        console.error("Welcome WhatsApp/SMS dispatch error:", err);
      });
    }
  });

  return NextResponse.json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
}
