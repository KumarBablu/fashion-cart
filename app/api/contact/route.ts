import { NextRequest, NextResponse, after } from "next/server";
import { sendContactInquiryEmail, sendEmail } from "@/lib/email/service";
import { z } from "zod";
import { rateLimit, clientKeyFromRequest } from "@/lib/rate-limit";

const contactSchema = z.object({
  name: z.string().trim().min(2, "Please provide your name").max(120),
  email: z.string().trim().email("Please provide a valid email address").max(180),
  subject: z.string().trim().min(3, "Please provide a subject").max(160),
  orderNumber: z.string().trim().max(64).optional(),
  message: z.string().trim().min(10, "Please enter your message (at least 10 characters)").max(3000),
});

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function stripCrlf(str: string): string {
  return str.replace(/[\r\n]+/g, " ").trim();
}

export async function POST(req: NextRequest) {
  if (!rateLimit(clientKeyFromRequest(req, "contact"), 5, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many contact messages sent. Please try again later." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
  }

  const { name, email, subject, orderNumber, message } = parsed.data;
  const cleanSubject = stripCrlf(subject);
  const cleanOrderNumber = orderNumber ? stripCrlf(orderNumber) : undefined;
  const fullSubject = cleanOrderNumber ? `[Order #${cleanOrderNumber}] ${cleanSubject}` : cleanSubject;

  const safeName = escapeHtml(stripCrlf(name));
  const safeSubject = escapeHtml(fullSubject);
  const safeMessage = escapeHtml(message).replace(/\r?\n/g, "<br />");

  after(async () => {
    // 1. Notify Admin/Store Owner with sanitized HTML
    await sendContactInquiryEmail(safeName, email, fullSubject, safeMessage).catch((err) => {
      console.error("Admin contact inquiry email failed:", err);
    });

    // 2. Send safe Auto-Acknowledgement Email without reflecting arbitrary untrusted message bodies
    const ackHtml = `
      <div style="font-family: sans-serif; color: #f3f4f6; background-color: #14171d; padding: 24px; border-radius: 12px;">
        <h2 style="color: #fbbf24; margin-top: 0;">We have received your message!</h2>
        <p>Hello ${safeName},</p>
        <p>Thank you for reaching out to JYOMERA. Our customer care team has received your inquiry regarding <strong>&quot;${safeSubject}&quot;</strong> and will respond within 24 hours.</p>
        <p style="font-size: 12px; color: #9ca3af;">If you did not submit this inquiry, please ignore this automated confirmation.</p>
        <p style="font-size: 12px; color: #9ca3af;">Warm regards,<br />JYOMERA Support Team</p>
      </div>
    `;

    await sendEmail({
      to: email,
      subject: "We received your inquiry — JYOMERA Concierge",
      html: ackHtml,
      templateName: "CONTACT_ACK",
    }).catch(() => null);
  });

  return NextResponse.json({
    success: true,
    message: "Thank you! Your message has been sent successfully. Check your email for confirmation.",
  });
}
