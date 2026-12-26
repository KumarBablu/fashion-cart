import { NextRequest, NextResponse, after } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentAdmin } from "@/lib/auth/session";
import { restockVariant } from "@/lib/inventory";
import {
  sendOrderDeliveredEmail,
  sendOrderProgressEmail,
  sendOrderShippedEmail,
  sendOrderCancelledEmail,
  sendRefundProcessedEmail,
} from "@/lib/email/service";
import {
  sendMobileSms,
  formatOrderProgressSms,
  formatOrderShippedSms,
  formatOrderDeliveredSms,
  formatOrderCancelledSms,
  formatRefundProcessedSms,
} from "@/lib/notifications/sms";
import { initiateGatewayRefund } from "@/lib/payments/refunds";
import { recomputeOrderFinanceLedger } from "@/lib/finance/ledger";
import { z } from "zod";

const statusSchema = z.object({
  status: z.enum([
    "PENDING_PAYMENT",
    "PAYMENT_REVIEW",
    "CONFIRMED",
    "PROCESSING",
    "PACKED",
    "SHIPPED",
    "DELIVERED",
    "CANCELLED",
    "REFUND_PENDING",
    "REFUNDED",
  ]),
});

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  let db = getDb("garments");
  let order = await db.order.findUnique({
    where: { id },
    include: { user: true, items: true, payment: true, address: true, invoice: true },
  });

  if (!order) {
    const jwDb = getDb("jewellery");
    order = await jwDb.order.findUnique({
      where: { id },
      include: { user: true, items: true, payment: true, address: true, invoice: true },
    });
    if (order) {
      db = jwDb;
    }
  }

  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  return NextResponse.json({ order });
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json().catch(() => null);
  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  let store: "garments" | "jewellery" = "garments";
  let db = getDb("garments");
  let current = await db.order.findUnique({
    where: { id },
    include: { items: true, user: true, payment: true },
  });

  if (!current) {
    const jwDb = getDb("jewellery");
    current = await jwDb.order.findUnique({
      where: { id },
      include: { items: true, user: true, payment: true },
    });
    if (current) {
      store = "jewellery";
      db = jwDb;
    }
  }

  if (!current) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  const isCancelling = ["CANCELLED", "REFUND_PENDING", "REFUNDED"].includes(parsed.data.status);
  const wasNotCancelled = !["CANCELLED", "REFUND_PENDING", "REFUNDED"].includes(current.status) && !current.cancelledAt;

  if (!wasNotCancelled && !isCancelling) {
    return NextResponse.json(
      {
        error: `Cannot change status to ${parsed.data.status}. This order was already cancelled/refunded and inventory was restocked.`,
      },
      { status: 400 }
    );
  }

  let refundData: {
    refundId?: string;
    refundStatus?: string;
    refundAmount?: number;
    refundArn?: string | null;
    refundSpeed?: string;
  } = {};

  // If cancelling a prepaid verified order that hasn't been refunded yet, trigger gateway refund
  if (
    isCancelling &&
    wasNotCancelled &&
    current.payment?.status === "VERIFIED" &&
    current.payment?.utrNumber &&
    !current.payment?.refundId
  ) {
    const refundRes = await initiateGatewayRefund({
      paymentId: current.payment.utrNumber,
      amountInRupees: Number(current.total),
      reason: `Order #${current.orderNumber} cancelled by Store Operations`,
    });

    if (refundRes.success) {
      refundData = {
        refundId: refundRes.refundId,
        refundStatus: refundRes.refundStatus || "PROCESSED",
        refundAmount: refundRes.refundAmount || Number(current.total),
        refundArn: refundRes.refundArn,
        refundSpeed: refundRes.speed || "normal",
      };
    }
  }

  const updatedOrder = await db.$transaction(async (tx) => {
    const now = new Date();
    const releasesStock = isCancelling && wasNotCancelled;

    if (releasesStock) {
      for (const item of current.items) {
        if (item.variantId) {
          await restockVariant(tx, item.variantId, item.quantity, {
            type: "CANCELLED_ORDER",
            orderId: current.id,
            notes: `Stock released: order #${current.orderNumber} set to ${parsed.data.status} by Admin`,
          });
        }
      }
    }

    if (current.payment && refundData.refundId) {
      await tx.payment.update({
        where: { id: current.payment.id },
        data: {
          refundId: refundData.refundId,
          refundStatus: refundData.refundStatus || "PROCESSED",
          refundAmount: refundData.refundAmount || Number(current.total),
          refundArn: refundData.refundArn || undefined,
          refundSpeed: refundData.refundSpeed || "normal",
          refundCreatedAt: now,
          refundCompletedAt: refundData.refundStatus === "PROCESSED" ? now : undefined,
        },
      });
    }

    return tx.order.update({
      where: { id },
      data: {
        status: parsed.data.status,
        cancelledAt: isCancelling && !current.cancelledAt ? now : undefined,
        cancellationStatus: isCancelling ? "COMPLETED" : undefined,
        cancelReason: isCancelling && !current.cancelReason ? "Cancelled by Store Operations" : undefined,
      },
      include: { user: true, items: true, payment: true },
    });
  });

  await recomputeOrderFinanceLedger(store, id, undefined, db).catch((err) =>
    console.error("Finance ledger sync after admin order status failed:", err)
  );

  // Dispatch customer email + WhatsApp/SMS reliably via Next.js after()
  const newStatus = parsed.data.status;
  if (newStatus !== current.status) {
    after(async () => {
      const phone =
        updatedOrder.user?.phone ||
        (updatedOrder.shippingAddressSnapshot as { mobileNumber?: string } | null)?.mobileNumber;

      const tasks: Promise<unknown>[] = [];

      if (newStatus === "DELIVERED") {
        tasks.push(sendOrderDeliveredEmail(updatedOrder, store));
        if (phone) {
          tasks.push(
            sendMobileSms({
              to: phone,
              message: formatOrderDeliveredSms(updatedOrder, store),
              templateType: "ORDER_DELIVERED",
              store,
            })
          );
        }
      } else if (newStatus === "SHIPPED") {
        tasks.push(sendOrderShippedEmail(updatedOrder, store));
        if (phone) {
          tasks.push(
            sendMobileSms({
              to: phone,
              message: formatOrderShippedSms(updatedOrder, store),
              templateType: "ORDER_SHIPPED",
              store,
            })
          );
        }
      } else if (newStatus === "CONFIRMED" || newStatus === "PROCESSING" || newStatus === "PACKED") {
        const progressMeta: Record<string, { label: string; desc: string }> = {
          CONFIRMED: {
            label: "Order Confirmed",
            desc: "Your order has been confirmed and queued with our styling & fulfillment team.",
          },
          PROCESSING: {
            label: "Being Prepared",
            desc: "Your pieces are undergoing quality inspection, steaming, and boutique finishing.",
          },
          PACKED: {
            label: "Packed & Ready for Dispatch",
            desc: "Your parcel has been sealed in tamper-evident luxury packaging and awaits courier pickup.",
          },
        };
        const meta = progressMeta[newStatus];
        tasks.push(sendOrderProgressEmail(updatedOrder, meta.label, meta.desc, store));
        if (phone) {
          tasks.push(
            sendMobileSms({
              to: phone,
              message: formatOrderProgressSms(updatedOrder, meta.label, store),
              templateType: "ORDER_PROGRESS",
              store,
            })
          );
        }
      } else if (newStatus === "CANCELLED") {
        const reason = updatedOrder.cancelReason || "Updated by Store Operations";
        tasks.push(sendOrderCancelledEmail(updatedOrder, reason, store));
        if (phone) {
          tasks.push(
            sendMobileSms({
              to: phone,
              message: formatOrderCancelledSms(updatedOrder, store),
              templateType: "ORDER_CANCELLED",
              store,
            })
          );
        }
      } else if (newStatus === "REFUNDED" || newStatus === "REFUND_PENDING") {
        const refundAmount = refundData.refundAmount || Number(updatedOrder.total);
        const refundStatus = refundData.refundStatus || (newStatus === "REFUNDED" ? "PROCESSED" : "INITIATED");
        tasks.push(
          sendRefundProcessedEmail(
            updatedOrder,
            {
              refundAmount,
              refundStatus,
              refundId: refundData.refundId || updatedOrder.payment?.refundId,
              refundArn: refundData.refundArn || updatedOrder.payment?.refundArn,
              reason: updatedOrder.cancelReason || "Refund processed by Store Operations",
            },
            store
          )
        );
        if (phone) {
          tasks.push(
            sendMobileSms({
              to: phone,
              message: formatRefundProcessedSms(updatedOrder, refundAmount, store),
              templateType: "REFUND_PROCESSED",
              store,
            })
          );
        }
      }

      const settled = await Promise.allSettled(tasks);
      for (const r of settled) {
        if (r.status === "rejected") {
          console.error(`[Admin Order Status ${newStatus}] Notification failed:`, r.reason);
        }
      }
    });
  }

  return NextResponse.json({ order: updatedOrder });
}
