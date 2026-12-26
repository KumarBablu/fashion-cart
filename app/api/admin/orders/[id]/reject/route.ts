import { NextRequest, NextResponse, after } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getCurrentAdmin } from "@/lib/auth/session";
import { restockVariant } from "@/lib/inventory";
import { initiateGatewayRefund } from "@/lib/payments/refunds";
import { recomputeOrderFinanceLedger } from "@/lib/finance/ledger";
import { sendOrderRejectedEmail } from "@/lib/email/service";
import { sendMobileSms, formatOrderRejectedSms } from "@/lib/notifications/sms";

const rejectSchema = z.object({
  reason: z.string().trim().min(3, "Please specify the issue / rejection reason.").max(200),
  apologyNote: z
    .string()
    .trim()
    .max(1000)
    .optional(),
  store: z.enum(["garments", "jewellery"]).optional(),
});

const DEFAULT_APOLOGY =
  "We sincerely apologize for the inconvenience caused. Unfortunately, we are unable to fulfill this order due to an unexpected stock or quality issue at our atelier. Your complete refund is being handled with priority.";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getCurrentAdmin(req);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json().catch(() => null);
    const parsed = rejectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid rejection details." },
        { status: 400 }
      );
    }

    const reason = parsed.data.reason;
    const apologyNote =
      parsed.data.apologyNote && parsed.data.apologyNote.length >= 5
        ? parsed.data.apologyNote
        : DEFAULT_APOLOGY;

    let store: "garments" | "jewellery" = parsed.data.store === "jewellery" ? "jewellery" : "garments";
    let db = getDb(store);

    const includeShape = {
      items: true,
      user: true,
      payment: true,
      shipment: true,
    } as const;

    let order = await db.order.findUnique({ where: { id }, include: includeShape });
    if (!order) {
      const altStore = store === "jewellery" ? "garments" : "jewellery";
      const altDb = getDb(altStore);
      const altOrder = await altDb.order.findUnique({ where: { id }, include: includeShape });
      if (altOrder) {
        order = altOrder;
        store = altStore;
        db = altDb;
      }
    }

    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (order.status === "DELIVERED") {
      return NextResponse.json(
        { error: "Delivered orders cannot be rejected." },
        { status: 400 }
      );
    }

    if (["CANCELLED", "REFUND_PENDING", "REFUNDED"].includes(order.status) || order.cancelledAt) {
      return NextResponse.json(
        { error: "This order has already been cancelled, rejected, or refunded." },
        { status: 400 }
      );
    }

    const isPrepaidVerified = order.payment?.status === "VERIFIED";
    const isRazorpayPrepaid = isPrepaidVerified && Boolean(order.payment?.utrNumber?.startsWith("pay_"));
    const amountToRefund = Number(order.total);

    let refundData: {
      refundId?: string;
      refundStatus?: string;
      refundAmount: number;
      refundArn?: string | null;
      refundSpeed?: string;
    } = {
      refundAmount: amountToRefund,
    };

    // 1. Trigger automatic gateway refund when prepaid via Razorpay
    if (isRazorpayPrepaid && !order.payment?.refundId) {
      const refundRes = await initiateGatewayRefund({
        paymentId: order.payment!.utrNumber!,
        amountInRupees: amountToRefund,
        reason: `Order #${order.orderNumber} could not be fulfilled: ${reason}`,
        notes: {
          store,
          rejectedBy: admin.email,
          issueReason: reason.slice(0, 120),
        },
      });

      if (!refundRes.success) {
        return NextResponse.json(
          {
            error:
              refundRes.error ||
              "Automatic Razorpay refund failed. Order was not closed so you can retry or verify via Gateway Sync.",
          },
          { status: 400 }
        );
      }

      refundData = {
        refundId: refundRes.refundId,
        refundStatus: refundRes.refundStatus || "INITIATED",
        refundAmount: refundRes.refundAmount || amountToRefund,
        refundArn: refundRes.refundArn || null,
        refundSpeed: refundRes.speed || "optimum",
      };
    } else if (isPrepaidVerified) {
      refundData = {
        refundId: order.payment?.refundId || undefined,
        refundStatus: order.payment?.refundStatus || "INITIATED",
        refundAmount: order.payment?.refundAmount ? Number(order.payment.refundAmount) : amountToRefund,
        refundArn: order.payment?.refundArn || null,
        refundSpeed: order.payment?.refundSpeed || "normal",
      };
    }

    const effectiveRefundStatus = isPrepaidVerified ? refundData.refundStatus || "INITIATED" : null;
    const nextOrderStatus = isPrepaidVerified
      ? effectiveRefundStatus === "PROCESSED"
        ? "REFUNDED"
        : "REFUND_PENDING"
      : "CANCELLED";

    const creditTimeline = isRazorpayPrepaid
      ? order.payment?.paymentChannel === "UPI"
        ? "UPI: Within 2–24 hours to your bank account"
        : "Cards / NetBanking: 3–5 business days to your original payment source"
      : isPrepaidVerified
        ? "Manual UPI Refund: Within 1–2 business days directly to your UPI ID / bank account"
        : "No payment was collected (₹0 charged)";

    // 2. Atomic DB Update: Order + Payment Refund + Inventory Restock + Void Any Pending Shipment
    const updatedOrder = await db.$transaction(async (tx) => {
      const now = new Date();

      for (const item of order.items) {
        if (item.variantId) {
          await restockVariant(tx, item.variantId, item.quantity, {
            type: "CANCELLED_ORDER",
            orderId: order.id,
            notes: `Stock released: Order #${order.orderNumber} rejected by Admin (${reason})`,
          });
        }
      }

      if (order.shipment && order.shipment.status !== "CANCELLED") {
        await tx.shipment.update({
          where: { id: order.shipment.id },
          data: {
            status: "CANCELLED",
            statusDescription: `No fulfillment — ${reason}`,
          },
        });
        await tx.shipmentActivity.create({
          data: {
            shipmentId: order.shipment.id,
            status: "CANCELLED",
            location: "JYOMERA Operations Desk",
            description: `Order rejected prior to dispatch: ${reason}`,
          },
        });
      }

      if (order.payment) {
        if (isPrepaidVerified) {
          await tx.payment.update({
            where: { id: order.payment.id },
            data: {
              refundId: refundData.refundId || undefined,
              refundStatus: effectiveRefundStatus || "INITIATED",
              refundAmount: refundData.refundAmount,
              refundArn: refundData.refundArn || undefined,
              refundSpeed: refundData.refundSpeed || "optimum",
              refundNotes: `[Admin Issue/Rejection] ${reason} — ${apologyNote}`,
              refundCreatedAt: order.payment.refundCreatedAt || now,
              refundCompletedAt: effectiveRefundStatus === "PROCESSED" ? now : undefined,
            },
          });
        } else if (order.payment.status !== "VERIFIED") {
          await tx.payment.update({
            where: { id: order.payment.id },
            data: {
              status: "REJECTED",
              rejectionReason: `Order could not be fulfilled: ${reason}`,
            },
          });
        }
      }

      return tx.order.update({
        where: { id: order.id },
        data: {
          status: nextOrderStatus,
          cancelledAt: now,
          cancelRequestedAt: order.cancelRequestedAt || now,
          cancelReason: `Rejected by Store Operations: ${reason}`,
          cancellationStatus: "COMPLETED",
          cancellationNotes: apologyNote,
        },
        include: { user: true, items: true, payment: true },
      });
    });

    await recomputeOrderFinanceLedger(store, order.id, undefined, db).catch((err) =>
      console.error("Finance ledger sync after admin order reject failed:", err)
    );

    // 3. Notify customer reliably via Next.js after() with apology, reason, refund details & credit timeline
    after(async () => {
      const phone =
        updatedOrder.user?.phone ||
        (updatedOrder.shippingAddressSnapshot as { mobileNumber?: string } | null)?.mobileNumber;

      const settled = await Promise.allSettled([
        sendOrderRejectedEmail(
          updatedOrder,
          {
            reason,
            apologyNote,
            isPrepaid: isPrepaidVerified,
            refundAmount: refundData.refundAmount,
            refundStatus: effectiveRefundStatus,
            refundId: refundData.refundId || updatedOrder.payment?.refundId,
            refundArn: refundData.refundArn || updatedOrder.payment?.refundArn,
            creditTimeline,
          },
          store
        ),
        ...(phone
          ? [
              sendMobileSms({
                to: phone,
                message: formatOrderRejectedSms(
                  updatedOrder,
                  {
                    isPrepaid: isPrepaidVerified,
                    refundAmount: refundData.refundAmount,
                    creditTimeline,
                    reason,
                  },
                  store
                ),
                templateType: "ORDER_REJECTED",
                store,
              }),
            ]
          : []),
      ]);

      for (const r of settled) {
        if (r.status === "rejected") {
          console.error(`[Admin Reject Order ${order.orderNumber}] Notification failed:`, r.reason);
        }
      }
    });

    return NextResponse.json({
      success: true,
      store,
      status: nextOrderStatus,
      isPrepaid: isPrepaidVerified,
      creditTimeline,
      refund: isPrepaidVerified
        ? {
            refundId: refundData.refundId || null,
            refundStatus: effectiveRefundStatus,
            refundAmount: refundData.refundAmount,
            refundArn: refundData.refundArn || null,
          }
        : null,
      message: isPrepaidVerified
        ? `Order rejected with apology. Refund of ₹${refundData.refundAmount} (${effectiveRefundStatus}) initiated automatically (${creditTimeline}).`
        : "Order rejected with apology and inventory restored.",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to reject order.";
    console.error("[Admin Order Reject Error]:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
