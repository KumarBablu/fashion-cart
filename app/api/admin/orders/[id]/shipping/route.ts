import { NextRequest, NextResponse, after } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentAdmin } from "@/lib/auth/session";
import { sendOrderShippedEmail } from "@/lib/email/service";
import { sendMobileSms, formatOrderShippedSms } from "@/lib/notifications/sms";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const { carrierName, trackingNumber } = body;

  let store: "garments" | "jewellery" = "garments";
  let db = getDb("garments");
  let existing = await db.order.findUnique({ where: { id } });

  if (!existing) {
    const jwDb = getDb("jewellery");
    existing = await jwDb.order.findUnique({ where: { id } });
    if (existing) {
      store = "jewellery";
      db = jwDb;
    }
  }

  if (!existing) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const order = await db.order.update({
    where: { id },
    data: {
      carrierName: carrierName || null,
      trackingNumber: trackingNumber || null,
      status: trackingNumber ? "SHIPPED" : undefined,
    },
    include: { user: true, items: true },
  });

  // Dispatch live tracking & shipping email + WhatsApp/SMS reliably via after()
  if (trackingNumber) {
    after(async () => {
      const phone =
        order.user.phone ||
        (order.shippingAddressSnapshot as { mobileNumber?: string } | null)?.mobileNumber;

      const settled = await Promise.allSettled([
        sendOrderShippedEmail(order, store),
        ...(phone
          ? [
              sendMobileSms({
                to: phone,
                message: formatOrderShippedSms(order, store),
                templateType: "ORDER_SHIPPED",
                store,
              }),
            ]
          : []),
      ]);
      for (const r of settled) {
        if (r.status === "rejected") {
          console.error("Order shipped notification dispatch failed:", r.reason);
        }
      }
    });
  }

  return NextResponse.json({ order });
}
