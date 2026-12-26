import { NextRequest, NextResponse, after } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentAdmin } from "@/lib/auth/session";
import { sendPaymentRejectedEmail } from "@/lib/email/service";
import { sendMobileSms, formatPaymentRejectedSms } from "@/lib/notifications/sms";
import { z } from "zod";

const rejectSchema = z.object({ reason: z.string().trim().max(500).optional() });

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const parsed = rejectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  let store: "garments" | "jewellery" = "garments";
  let db = getDb("garments");
  let payment = await db.payment.findUnique({ where: { id } });

  if (!payment) {
    const jwDb = getDb("jewellery");
    payment = await jwDb.payment.findUnique({ where: { id } });
    if (payment) {
      store = "jewellery";
      db = jwDb;
    }
  }

  if (!payment) return NextResponse.json({ error: "Payment not found" }, { status: 404 });

  const updated = await db.$transaction(async (tx) => {
    const rejected = await tx.payment.update({
      where: { id },
      data: {
        status: "REJECTED",
        verifiedAt: new Date(),
        verifiedById: admin.id,
        rejectionReason: parsed.data.reason || "Payment could not be verified.",
      },
    });

    await tx.order.update({
      where: { id: payment.orderId },
      data: { status: "PAYMENT_REVIEW" },
    });

    return rejected;
  });

  const reason = parsed.data.reason || "Payment could not be verified.";
  after(async () => {
    const fullOrder = await db.order
      .findUnique({
        where: { id: payment!.orderId },
        include: { user: true, items: true },
      })
      .catch(() => null);
    if (!fullOrder) return;

    await sendPaymentRejectedEmail(fullOrder, reason, store).catch(() => null);

    const phone =
      fullOrder.user.phone ||
      (fullOrder.shippingAddressSnapshot as Record<string, string> | null)?.mobileNumber;
    if (phone) {
      await sendMobileSms({
        to: phone,
        message: formatPaymentRejectedSms(fullOrder, store),
        templateType: "PAYMENT_REJECTED",
        store,
      }).catch(() => null);
    }
  });

  return NextResponse.json({ payment: updated });
}
