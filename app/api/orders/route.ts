import { NextRequest, NextResponse, after } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { checkoutSchema } from "@/lib/validation/schemas";
import { createOrder, CheckoutError } from "@/lib/orders/create-order";
import { recomputeOrderFinanceLedger } from "@/lib/finance/ledger";
import { generateInvoiceBufferForOrder } from "@/lib/invoice/generate";
import { sendOrderPlacedEmail, sendPaymentPendingEmail, sendPaymentVerifiedEmail } from "@/lib/email/service";
import { sendMobileSms, formatOrderPlacedSms, formatPaymentPendingSms } from "@/lib/notifications/sms";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [garmentsOrders, jewelleryOrders] = await Promise.all([
    getDb("garments").order.findMany({
      where: { user: { email: user.email } },
      orderBy: { createdAt: "desc" },
      include: { items: true, payment: true, invoice: true },
    }).catch(() => []),
    getDb("jewellery").order.findMany({
      where: { user: { email: user.email } },
      orderBy: { createdAt: "desc" },
      include: { items: true, payment: true, invoice: true },
    }).catch(() => []),
  ]);

  const allOrders = [...garmentsOrders, ...jewelleryOrders].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return NextResponse.json({ orders: allOrders });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const sp = req.nextUrl.searchParams;
  const cookieStore = req.cookies.get("fc_store")?.value;
  const explicitStore = (body?.store || sp.get("store") || cookieStore) as "garments" | "jewellery" | undefined;
  const store = explicitStore === "jewellery" ? "jewellery" : "garments";

  try {
    const order = await createOrder(user.id, parsed.data.addressId, {
      couponCode: parsed.data.couponCode,
      paymentMethod: parsed.data.paymentMethod,
      customerNotes: parsed.data.customerNotes,
      store,
      variantId: parsed.data.variantId,
      quantity: parsed.data.quantity,
      deferLedger: true,
      deferNotifications: true,
    });

    const db = getDb(store);
    const settings = await db.paymentSettings.findFirst({ where: { isActive: true } }).catch(() => null);

    // Run finance ledger + Email + WhatsApp/SMS reliably in Next.js after() without blocking HTTP response
    after(async () => {
      try {
        await recomputeOrderFinanceLedger(store, order.id, undefined, db).catch((err) =>
          console.error("Deferred order finance ledger sync failed:", err)
        );

        const fullOrder = await db.order.findUnique({
          where: { id: order.id },
          include: { user: true, items: true, payment: true },
        });
        if (!fullOrder) return;

        const phone =
          fullOrder.user.phone ||
          (fullOrder.shippingAddressSnapshot as Record<string, string> | null)?.mobileNumber;

        if (fullOrder.status === "CONFIRMED") {
          await sendOrderPlacedEmail(fullOrder, store).catch((err) =>
            console.error("Order placed email failed:", err)
          );
          if (phone) {
            await sendMobileSms({
              to: phone,
              message: formatOrderPlacedSms(fullOrder, store),
              templateType: "ORDER_PLACED",
              store,
            }).catch(() => null);
          }
          try {
            const { buffer, invoiceNumber } = await generateInvoiceBufferForOrder(order.id);
            await sendPaymentVerifiedEmail(
              fullOrder,
              buffer,
              `JYOMERA-Invoice-${order.orderNumber}-${invoiceNumber}.pdf`,
              store
            ).catch(() => null);
          } catch {
            // invoice deferred
          }
        } else {
          // MANUAL_UPI / PENDING_PAYMENT order initiated: send reservation & payment instructions email + SMS
          await sendPaymentPendingEmail(fullOrder, store).catch((err) =>
            console.error("Payment pending email failed:", err)
          );
          if (phone) {
            await sendMobileSms({
              to: phone,
              message: formatPaymentPendingSms(fullOrder, store),
              templateType: "PAYMENT_PENDING",
              store,
            }).catch(() => null);
          }
        }
      } catch (bgErr) {
        console.error("Post-order notification background error:", bgErr);
      }
    });

    return NextResponse.json(
      {
        order,
        store,
        paymentSettings: settings
          ? {
              qrCodePath: settings.qrCodePath,
              upiId: settings.upiId,
              instructions: settings.instructions,
              manualUpiEnabled: settings.manualUpiEnabled ?? true,
              codEnabled: settings.codEnabled,
              codFee: Number(settings.codFee),
            }
          : null,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof CheckoutError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 400 });
    }
    const message = err instanceof Error ? err.message : "Internal order error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
