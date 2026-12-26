"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatINR } from "@/lib/format";
import { useToast } from "@/components/providers/ToastProvider";

const ISSUE_PRESETS = [
  "Item Out of Stock / Inventory Shortage",
  "Quality Control Check Failed Before Dispatch",
  "Artisan / Workshop Fulfillment Delay",
  "Courier Unserviceable Delivery Pincode",
  "Pricing / Listing Verification Issue",
];

interface AdminRejectOrderModalProps {
  orderId: string;
  orderNumber: string;
  customerName?: string | null;
  totalAmount: number;
  isPaid: boolean;
  isRazorpay?: boolean;
  paymentChannel?: string | null;
  store: "garments" | "jewellery";
  variant?: "row" | "header";
}

export default function AdminRejectOrderModal({
  orderId,
  orderNumber,
  customerName,
  totalAmount,
  isPaid,
  isRazorpay = false,
  paymentChannel,
  store,
  variant = "row",
}: AdminRejectOrderModalProps) {
  const router = useRouter();
  const { success, error: toastError } = useToast();

  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(ISSUE_PRESETS[0]);
  const [apologyNote, setApologyNote] = useState(
    `We sincerely apologize for the inconvenience caused. Unfortunately, we are unable to fulfill Order #${orderNumber} at this time due to an unforeseen availability/quality issue. Thank you for your kind understanding.`
  );
  const [submitting, setSubmitting] = useState(false);

  const expectedCreditTimeline = isPaid
    ? isRazorpay
      ? paymentChannel === "UPI"
        ? "Within 2–24 hours via UPI"
        : "3–5 business days via Cards / NetBanking (UPI: 2–24h)"
      : "Within 1–2 business days via Manual UPI reversal"
    : "No amount was deducted (₹0 charge)";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reason.trim() || reason.trim().length < 3) {
      toastError("Reason Required", "Please provide a clear issue reason (at least 3 characters).");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: reason.trim(),
          apologyNote: apologyNote.trim(),
          store,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toastError("Could Not Reject Order", data?.error || "Failed to process order rejection.");
        setSubmitting(false);
        return;
      }

      success(
        isPaid ? "Order Rejected & Refund Triggered" : "Order Rejected & Customer Notified",
        data?.message || `Order #${orderNumber} has been closed with apology.`
      );
      setOpen(false);
      router.refresh();
    } catch {
      toastError("Network Error", "Could not reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          variant === "header"
            ? "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200 transition-all shadow-xs cursor-pointer"
            : "px-2.5 py-1 rounded-lg text-[10px] font-bold border border-rose-300 text-rose-700 bg-rose-50 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300 transition-colors cursor-pointer"
        }
        title="Reject order with apology & auto-refund"
      >
        <span>🚫</span>
        <span>{variant === "header" ? "Reject Order" : "Reject"}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => !submitting && setOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl border border-[#E7DFD5] dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl p-6 space-y-4 text-left whitespace-normal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b pb-3" style={{ borderColor: "var(--fc-border)" }}>
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800">
                  No Fulfillment · {store === "jewellery" ? "Jewellery" : "Garments"}
                </span>
                <h3 className="font-display text-lg font-bold text-[#141416] dark:text-white mt-1.5">
                  Reject Order #{orderNumber}
                </h3>
                <p className="text-xs text-dim">
                  Customer: <strong>{customerName || "Customer"}</strong> · Order Value: <strong>{formatINR(totalAmount)}</strong>
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setOpen(false)}
                className="text-dim hover:text-text text-sm font-bold px-2 py-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-dim mb-1.5">
                  Issue / Reason (Select or Type)
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {ISSUE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setReason(preset)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border transition-all cursor-pointer ${
                        reason === preset
                          ? "bg-rose-600 text-white border-rose-600"
                          : "border-[#E7DFD5] dark:border-neutral-700 text-dim hover:border-rose-400"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Describe why this order cannot be fulfilled…"
                  className="w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none focus:border-rose-500"
                  style={{ backgroundColor: "var(--fc-bg)", borderColor: "var(--fc-border)" }}
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-dim mb-1.5">
                  Apology Message Sent to Customer
                </label>
                <textarea
                  rows={3}
                  required
                  value={apologyNote}
                  onChange={(e) => setApologyNote(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none focus:border-rose-500 leading-relaxed"
                  style={{ backgroundColor: "var(--fc-bg)", borderColor: "var(--fc-border)" }}
                />
              </div>

              <div
                className={`p-3.5 rounded-2xl border text-xs space-y-1 ${
                  isPaid
                    ? "bg-emerald-50/80 border-emerald-200 text-emerald-950 dark:bg-emerald-950/30 dark:border-emerald-900 dark:text-emerald-200"
                    : "bg-slate-50 border-slate-200 text-slate-800 dark:bg-neutral-800/50 dark:border-neutral-700 dark:text-slate-200"
                }`}
              >
                <p className="font-bold">
                  {isPaid
                    ? `💸 Automatic Full Refund: ${formatINR(totalAmount)}`
                    : "ℹ️ Unpaid / COD Order — Zero Charge Cancellation"}
                </p>
                <p className="text-[11px] opacity-90">
                  {isPaid
                    ? isRazorpay
                      ? `Razorpay refund will be initiated immediately. Credit timeline communicated to customer: ${expectedCreditTimeline}.`
                      : `Order will move to Refund Pending and notify customer (${expectedCreditTimeline}).`
                    : "Reserved inventory will be released and any pending shipment/payment hold will be voided automatically."}
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setOpen(false)}
                  className="px-4 py-2 rounded-full border text-xs font-bold text-dim hover:text-text cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-full bg-rose-600 text-white text-xs font-bold uppercase tracking-wider hover:bg-rose-700 disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>{isPaid && isRazorpay ? "Rejecting & Refunding…" : "Rejecting Order…"}</span>
                    </>
                  ) : (
                    <span>{isPaid ? `Reject & Refund ${formatINR(totalAmount)}` : "Confirm Reject & Notify"}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
