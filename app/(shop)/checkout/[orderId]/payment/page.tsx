"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { formatINR } from "@/lib/format";
import { useToast } from "@/components/providers/ToastProvider";
import WhatsAppConciergeButton from "@/components/ui/WhatsAppConciergeButton";
import DynamicUpiQr from "@/components/payments/DynamicUpiQr";
import { trackPurchase } from "@/lib/pixel";
import { pushWithBrandLogo } from "@/lib/utils/navigateWithLogo";

type OrderItemData = {
  id: string;
  productNameSnapshot: string;
  sizeSnapshot: string;
  colourSnapshot: string;
  quantity: number;
  unitPrice: string | number;
  total: string | number;
  product?: {
    images?: { url: string; altText?: string | null }[];
  };
};

type OrderData = {
  order: {
    id: string;
    orderNumber: string;
    subtotal: string | number;
    discount: string | number;
    deliveryCharge: string | number;
    total: string | number;
    status: string;
    createdAt: string;
    shippingAddressSnapshot?: {
      fullName?: string;
      mobileNumber?: string;
      addressLine1?: string;
      addressLine2?: string;
      city?: string;
      state?: string;
      pinCode?: string;
      landmark?: string;
    } | null;
    items?: OrderItemData[];
    payment: {
      id: string;
      status: string;
      utrNumber?: string | null;
      screenshotPath?: string | null;
      rejectionReason?: string | null;
      submittedAt?: string | null;
      verifiedAt?: string | null;
    } | null;
  };
  paymentSettings: {
    qrCodePath: string | null;
    upiId: string | null;
    payeeName?: string | null;
    instructions: string | null;
  } | null;
};

function PaymentContent({ params }: { params: Promise<{ orderId: string }> }) {
  const [orderId, setOrderId] = useState<string | null>(null);
  const [data, setData] = useState<OrderData | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [utr, setUtr] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [showOrderItems, setShowOrderItems] = useState(false);
  const [showUtrHelper, setShowUtrHelper] = useState(false);
  const [paymentAttemptResult, setPaymentAttemptResult] = useState<"SUCCESS" | "FAILED" | "RETURNED_UNPAID" | null>(null);
  const [refreshingStatus, setRefreshingStatus] = useState(false);
  const [submittingRazorpay, setSubmittingRazorpay] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadFormRef = useRef<HTMLFormElement | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { success, error: toastError } = useToast();

  useEffect(() => {
    params.then(({ orderId }) => setOrderId(orderId));
  }, [params]);

  // Load Razorpay script dynamically
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (document.getElementById("razorpay-checkout-script")) return;
    const script = document.createElement("script");
    script.id = "razorpay-checkout-script";
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    document.body.appendChild(script);
  }, []);

  const [paymentLoadingStage, setPaymentLoadingStage] = useState<"CONNECTING" | "VERIFYING" | null>(null);

  /**
   * Safe asynchronous loader for Razorpay Checkout JS SDK
   */
  async function ensureRazorpaySDK(): Promise<boolean> {
    if (typeof window === "undefined") return false;
    if ((window as unknown as { Razorpay: unknown }).Razorpay) return true;

    return new Promise((resolve) => {
      const existing = document.getElementById("razorpay-checkout-script");
      if (existing) {
        existing.addEventListener("load", () => resolve(true), { once: true });
        existing.addEventListener("error", () => resolve(false), { once: true });
        setTimeout(() => resolve(Boolean((window as unknown as { Razorpay: unknown }).Razorpay)), 3000);
        return;
      }

      const script = document.createElement("script");
      script.id = "razorpay-checkout-script";
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);

      setTimeout(() => resolve(Boolean((window as unknown as { Razorpay: unknown }).Razorpay)), 5000);
    });
  }

  async function payWithRazorpay() {
    if (!orderId || !data) return;
    setSubmittingRazorpay(true);
    setPaymentLoadingStage("CONNECTING");
    setError(null);

    const activeStore = searchParams.get("store") === "jewellery" ? "jewellery" : "garments";

    try {
      const [sdkLoaded, res] = await Promise.all([
        ensureRazorpaySDK(),
        fetch("/api/payments/razorpay/create-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            existingOrderId: orderId,
            store: activeStore,
          }),
        }),
      ]);

      const rzpData = await res.json().catch(() => null);
      if (!res.ok || !rzpData?.success) {
        toastError(
          "Payment Unavailable",
          "Online payment is temporarily unavailable. Please try QR/UPI below or contact Concierge."
        );
        setSubmittingRazorpay(false);
        setPaymentLoadingStage(null);
        return;
      }

      const RazorpayWindow = (window as unknown as { Razorpay: any }).Razorpay;
      if (!sdkLoaded || !RazorpayWindow) {
        toastError("Please Retry", "Authorization took a moment. Please try again or pay via UPI QR below.");
        setSubmittingRazorpay(false);
        setPaymentLoadingStage(null);
        return;
      }

      const options = {
        key: rzpData.keyId,
        amount: rzpData.amount,
        currency: rzpData.currency || "INR",
        name: activeStore === "jewellery" ? "JYOMERA Jewellery" : "JYOMERA",
        description: `Order #${rzpData.orderNumber}`,
        image: "/jyomera-icon-512.png",
        order_id: rzpData.razorpayOrderId,
        prefill: {
          name: rzpData.customer?.name || "",
          email: rzpData.customer?.email || "",
          contact: rzpData.customer?.phone || "",
        },
        theme: {
          color: activeStore === "jewellery" ? "#C59B27" : "#111D32",
        },
        modal: {
          ondismiss: function () {
            setSubmittingRazorpay(false);
            setPaymentLoadingStage(null);
          },
        },
        handler: async function (response: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        }) {
          setPaymentLoadingStage("VERIFYING");
          try {
            const verifyRes = await fetch("/api/payments/razorpay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                orderId,
                store: rzpData.store,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpayOrderId: response.razorpay_order_id,
                razorpaySignature: response.razorpay_signature,
              }),
            });

            const verifyData = await verifyRes.json().catch(() => null);
            setSubmittingRazorpay(false);
            setPaymentLoadingStage(null);

            if (verifyRes.ok && verifyData?.success) {
              trackPurchase({
                orderId,
                numItems: data.order.items?.reduce((sum, i) => sum + i.quantity, 0),
                value: Number(data.order.total),
              });
              success("Order Confirmed! 🎉", "Your order has been officially confirmed.");
              const storeQs = activeStore === "jewellery" ? "?store=jewellery" : "";
              pushWithBrandLogo(router, `/account/orders/${orderId}${storeQs}`, activeStore);
            } else {
              toastError("Verification in Progress", "Your payment was received and is being confirmed shortly.");
            }
          } catch {
            setSubmittingRazorpay(false);
            setPaymentLoadingStage(null);
            toastError("Payment Recorded", "Payment completed. Confirming status...");
          }
        },
      };

      const razorpayInstance = new RazorpayWindow(options);
      razorpayInstance.on("payment.failed", function () {
        setSubmittingRazorpay(false);
        setPaymentLoadingStage(null);
        setError("Online payment could not be completed right now. Please try another method or pay via UPI QR below.");
      });

      setPaymentLoadingStage(null);
      razorpayInstance.open();
    } catch {
      setError("Network issue while connecting to checkout. Please try again.");
      setSubmittingRazorpay(false);
      setPaymentLoadingStage(null);
    }
  }

  // Initial load
  useEffect(() => {
    if (!orderId) return;
    fetch(`/api/orders/${orderId}`)
      .then((r) => r.json())
      .then(setData);
  }, [orderId]);

  // Track Purchase once a manual UPI order becomes verified by admin
  useEffect(() => {
    if (!orderId || !data?.order) return;
    const paid = data.order.payment?.status === "VERIFIED" || data.order.status === "CONFIRMED";
    if (!paid) return;
    trackPurchase({
      orderId,
      numItems: data.order.items?.reduce((sum, i) => sum + i.quantity, 0),
      value: Number(data.order.total),
    });
  }, [orderId, data]);

  // Real-time live polling for Admin Payment Approval (every 3 seconds)
  useEffect(() => {
    if (!orderId) return;
    const interval = setInterval(() => {
      fetch(`/api/orders/${orderId}`)
        .then((r) => r.json())
        .then((fresh) => {
          if (fresh?.order) {
            setData(fresh);
          }
        })
        .catch(() => {});
    }, 3000);

    return () => clearInterval(interval);
  }, [orderId]);

  // Automatically monitor and detect return from UPI app
  useEffect(() => {
    const isPaidParam = searchParams.get("paid") === "true";
    const appRef = searchParams.get("ApprovalRefNo") || searchParams.get("approvalRefNo") || searchParams.get("txnId") || searchParams.get("txnRef") || searchParams.get("refId");
    const statusParam = (searchParams.get("Status") || searchParams.get("status") || searchParams.get("responseCode") || "").toUpperCase();
    const hadAppLaunch = typeof window !== "undefined" && sessionStorage.getItem("fc_app_payment_initiated") === "true";

    if (appRef && !utr) {
      setUtr(appRef);
      success("Payment Reference Detected", `Auto-filled UTR: #${appRef}`);
    }

    if (statusParam === "SUCCESS" || statusParam === "00" || isPaidParam || appRef) {
      setPaymentAttemptResult("SUCCESS");
      setTimeout(() => {
        uploadFormRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 500);
    } else if (statusParam === "FAILURE" || statusParam === "FAILED" || statusParam === "CANCELLED" || statusParam === "DECLINED") {
      setPaymentAttemptResult("FAILED");
    } else if (hadAppLaunch) {
      setPaymentAttemptResult("RETURNED_UNPAID");
    }
  }, [searchParams, utr, success]);

  function manualCheckStatus() {
    if (!orderId) return;
    setRefreshingStatus(true);
    fetch(`/api/orders/${orderId}`)
      .then((r) => r.json())
      .then((fresh) => {
        setRefreshingStatus(false);
        if (fresh?.order) {
          setData(fresh);
          if (fresh.order.payment?.status === "VERIFIED" || fresh.order.status === "CONFIRMED") {
            success("Payment Verified! 🎉", "Your order has been officially confirmed.");
          } else {
            success("Status Updated", `Current status: ${fresh.order.payment?.status || fresh.order.status}`);
          }
        }
      })
      .catch(() => setRefreshingStatus(false));
  }

  function handleFileSelection(selected: File | null) {
    if (!selected) {
      setFile(null);
      setPreviewUrl(null);
      return;
    }

    if (!selected.type.startsWith("image/")) {
      setError("Please upload a valid image screenshot (JPEG, PNG, WebP).");
      return;
    }

    if (selected.size > 10 * 1024 * 1024) {
      setError("Image size exceeds 10MB limit.");
      return;
    }

    setError(null);
    setFile(selected);
    const url = URL.createObjectURL(selected);
    setPreviewUrl(url);
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(true);
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelection(e.dataTransfer.files[0]);
    }
  }

  async function submitPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!data?.order.payment?.id || !file) return;
    setSubmitting(true);
    setError(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch(`/api/payments/${data.order.payment.id}/screenshot`, {
        method: "POST",
        body: formData,
      });
      const result = await res.json().catch(() => null);
      setSubmitting(false);

      if (!res.ok) {
        setError(result?.error ?? "Could not upload payment screenshot. Please try again.");
        return;
      }
      setSubmitted(true);
      success("Payment Screenshot Submitted! 🎉", "Admin will verify your payment shortly.");
      
      // Refresh order data
      if (orderId) {
        fetch(`/api/orders/${orderId}`).then((r) => r.json()).then(setData);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Network error while submitting proof.";
      setError(msg);
      setSubmitting(false);
    }
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-28 text-center space-y-3">
        <div className="w-10 h-10 border-3 border-fc-accent border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs uppercase tracking-widest font-bold text-fc-text-dim">Loading Boutique Payment Desk…</p>
      </div>
    );
  }

  const isVerified = data.order.payment?.status === "VERIFIED" || data.order.status === "CONFIRMED";
  const isRejected = data.order.payment?.status === "REJECTED";
  const isUnderReview = (data.order.payment?.status === "UNDER_REVIEW" || submitted) && !isRejected;
  const address = data.order.shippingAddressSnapshot;
  const items = data.order.items || [];
  const upiId = data.paymentSettings?.upiId || "9771039201@upi";
  const amount = Number(data.order.total);
  const isUtrValid = utr.trim().length >= 10;

  // Render Rejected / Verification Unsuccessful View
  if (isRejected) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center animate-in fade-in zoom-in-95 duration-300">
        <div className="p-7 sm:p-8 rounded-[32px] border border-rose-200 bg-white dark:bg-neutral-900 shadow-xl space-y-5 text-left">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-rose-600 text-white flex items-center justify-center text-2xl shadow-md shrink-0">
              ✕
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-rose-600">
                Action Required
              </span>
              <h1 className="font-display text-xl font-bold text-fc-text dark:text-white">
                Payment Verification Issue
              </h1>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-1">
            <p className="font-bold">Reason:</p>
            <p className="text-[11px] leading-relaxed">
              {data.order.payment?.rejectionReason || "UTR number or screenshot mismatched."}
            </p>
          </div>

          <div className="pt-1 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                setFile(null);
                setPreviewUrl(null);
                setUtr("");
                setError(null);
                if (data.order.payment) {
                  data.order.payment.status = "PAYMENT_PENDING";
                }
              }}
              className="w-full py-3 px-5 rounded-full font-bold text-xs uppercase tracking-wider bg-fc-primary text-fc-accent hover:bg-fc-primary-hover hover:text-white transition-all shadow-md text-center cursor-pointer block"
            >
              🔁 Re-Submit Screenshot & UTR →
            </button>
            <Link
              href="/shop"
              className="text-xs font-semibold text-fc-text-dim hover:text-fc-text transition-colors py-1 text-center"
            >
              ← Back to Boutique
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Render Confirmation or Under Review View
  if (isVerified || isUnderReview) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center animate-in fade-in zoom-in-95 duration-300">
        <div className="p-7 sm:p-8 rounded-[32px] border border-fc-border bg-white dark:bg-neutral-900 shadow-xl space-y-5 text-left">
          
          <div className="flex items-center gap-3.5">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shadow-md shrink-0 ${
              isVerified ? "bg-emerald-600 text-white" : "bg-fc-primary text-fc-accent border border-fc-accent/40"
            }`}>
              {isVerified ? "✓" : "⏳"}
            </div>
            <div>
              <span className={`text-[10px] font-black uppercase tracking-wider ${isVerified ? "text-emerald-700" : "text-fc-accent"}`}>
                {isVerified ? "Confirmed & Invoiced" : "Payment Proof Received"}
              </span>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-fc-text dark:text-white">
                {isVerified ? "Payment Confirmed!" : "Verification in Progress"}
              </h1>
            </div>
          </div>

          <p className="text-xs text-fc-text-muted dark:text-neutral-300 leading-relaxed">
            {isVerified
              ? "Payment verified. Your order is confirmed and queued for priority dispatch."
              : "Your payment proof has been recorded. Our team will verify and confirm your order shortly."}
          </p>

          {/* Quick Summary Card */}
          <div className="p-4 rounded-2xl bg-fc-bg dark:bg-neutral-800 border border-fc-border space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-fc-text-dim">Order Reference:</span>
              <span className="font-mono font-bold text-fc-text dark:text-white">#{data.order.orderNumber}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-fc-text-dim">Amount Paid:</span>
              <span className="font-mono font-black text-emerald-600">{formatINR(data.order.total)}</span>
            </div>
            {data.order.payment?.utrNumber && (
              <div className="flex items-center justify-between">
                <span className="text-fc-text-dim">UTR Number:</span>
                <span className="font-mono font-bold text-fc-text dark:text-white">{data.order.payment.utrNumber}</span>
              </div>
            )}
            <div className="flex items-center justify-between pt-1 border-t border-fc-border">
              <span className="text-fc-text-dim">Status:</span>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                isVerified ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
              }`}>
                {isVerified ? "Verified ✓" : "Under Review ⏳"}
              </span>
            </div>
          </div>

          {!isVerified && (
            <div className="flex items-center justify-between p-3 rounded-2xl bg-[#FAF6EE] border border-[#E7D6A8] text-xs text-fc-text-muted">
              <span>Waiting for approval?</span>
              <button
                type="button"
                onClick={manualCheckStatus}
                disabled={refreshingStatus}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-fc-primary text-fc-accent hover:bg-fc-primary-hover transition-all cursor-pointer shadow-xs flex items-center gap-1.5"
              >
                {refreshingStatus && <span className="w-3 h-3 border-2 border-fc-accent border-t-transparent rounded-full animate-spin" />}
                <span>{refreshingStatus ? "Checking…" : "🔄 Refresh"}</span>
              </button>
            </div>
          )}

          <div className="pt-1 flex flex-col gap-2.5">
            <Link
              href={`/account/orders/${data.order.id}`}
              className="w-full py-3 px-5 rounded-full font-bold text-xs uppercase tracking-wider bg-fc-primary text-fc-accent hover:bg-fc-primary-hover hover:text-white transition-all shadow-md text-center block"
            >
              View Order Tracking & Invoice →
            </Link>
            <Link
              href="/shop"
              className="text-xs font-semibold text-fc-text-dim hover:text-fc-text transition-colors py-1 text-center"
            >
              ← Back to Boutique
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12 animate-in fade-in duration-300 space-y-6">
      
      {/* Header Banner */}
      <div className="text-center space-y-1.5">
        <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-fc-badge-bg border border-fc-accent/40 text-fc-badge-fg text-[10px] font-extrabold uppercase tracking-widest shadow-2xs">
          <span>⚜️ Secure Boutique Payment</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-fc-text dark:text-white">
          Complete Your Payment
        </h1>
        <p className="text-xs font-semibold text-fc-text-dim tracking-wider">
          Order Reference: <strong className="font-mono text-fc-text dark:text-white">#{data.order.orderNumber}</strong>
        </p>
      </div>

      {/* Main Luxury Container */}
      <div className="rounded-[32px] border border-fc-border bg-fc-bg dark:bg-neutral-900/90 shadow-xl p-5 sm:p-8 space-y-6 relative overflow-hidden backdrop-blur-xs">
        
        {/* Step Progression Bar */}
        <div className="flex items-center justify-between p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-neutral-800 border border-fc-border text-xs">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-fc-primary text-fc-accent flex items-center justify-center font-bold text-[10px]">1</span>
            <span className="font-bold text-fc-text dark:text-white text-[11px] sm:text-xs">Pay via UPI App / QR</span>
          </div>
          <span className="text-fc-accent font-black text-xs">➔</span>
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-fc-accent text-white flex items-center justify-center font-bold text-[10px]">2</span>
            <span className="font-bold text-fc-text dark:text-white text-[11px] sm:text-xs">Attach Screenshot to Confirm</span>
          </div>
        </div>

        {/* 1. BASIC ORDER DETAILS & AMOUNT SUMMARY CARD */}
        <div className="rounded-3xl bg-white dark:bg-neutral-800/90 border border-fc-border p-5 sm:p-6 shadow-sm space-y-4 text-left">
          
          {/* Header Row */}
          <div className="flex items-center justify-between border-b border-fc-border pb-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-fc-text-dim">
                  Order Summary
                </span>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-200">
                  ⏳ Payment Pending
                </span>
              </div>
              <p className="font-mono text-sm font-black text-fc-text dark:text-white mt-0.5">
                #{data.order.orderNumber}
              </p>
            </div>

            <div className="text-right">
              <span className="text-[10px] font-black uppercase tracking-wider text-fc-text-dim block">
                Total Payable
              </span>
              <p className="text-xl sm:text-2xl font-black text-fc-accent font-display">
                {formatINR(data.order.total)}
              </p>
            </div>
          </div>

          {/* Shipping Address Summary Snapshot */}
          {address && (
            <div className="p-3 rounded-2xl bg-fc-bg dark:bg-neutral-900 border border-fc-border text-xs text-fc-text-muted space-y-1">
              <p className="font-bold text-fc-text dark:text-white flex items-center gap-1.5">
                <span>📍</span> Deliver To: {address.fullName || "Customer"} ({address.mobileNumber})
              </p>
              <p className="text-[11px] text-fc-text-dim truncate">
                {[address.addressLine1, address.addressLine2, address.city, address.state, address.pinCode].filter(Boolean).join(", ")}
              </p>
            </div>
          )}

          {/* Collapsible Ordered Items List */}
          {items.length > 0 && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowOrderItems(!showOrderItems)}
                className="w-full flex items-center justify-between text-xs font-bold text-fc-text dark:text-white py-1 hover:text-fc-accent transition-colors cursor-pointer"
              >
                <span>📦 {items.length} Item{items.length > 1 ? "s" : ""} in Order</span>
                <span className="text-xs text-fc-text-dim">{showOrderItems ? "▲ Hide Items" : "▼ View Items"}</span>
              </button>

              {showOrderItems && (
                <div className="space-y-2 pt-1 divide-y divide-fc-border animate-in fade-in duration-200">
                  {items.map((item) => {
                    const imgUrl = item.product?.images?.[0]?.url;
                    return (
                      <div key={item.id} className="pt-2 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {imgUrl ? (
                            <div className="relative w-10 h-10 rounded-xl overflow-hidden bg-fc-bg shrink-0 border border-fc-border">
                              <Image src={imgUrl} alt={item.productNameSnapshot} fill className="object-cover" />
                            </div>
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-fc-bg shrink-0 flex items-center justify-center text-xs">
                              👗
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-fc-text dark:text-white truncate">{item.productNameSnapshot}</p>
                            <p className="text-[10px] text-fc-text-dim">
                              Size: {item.sizeSnapshot} · Qty: {item.quantity}
                            </p>
                          </div>
                        </div>
                        <p className="font-mono font-bold text-fc-text dark:text-white shrink-0">
                          {formatINR(item.total)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 2A. AUTOMATED SUCCESS BANNER */}
        {paymentAttemptResult === "SUCCESS" && !submitted && (
          <div className="p-4 sm:p-5 rounded-3xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-950 dark:text-emerald-100 space-y-2 text-left animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                <span>✅</span> Paid Successfully in App!
              </span>
              <span className="text-[10px] font-bold bg-emerald-200/80 dark:bg-emerald-800 text-emerald-950 dark:text-emerald-100 px-2.5 py-0.5 rounded-full">
                Step 2: Attach Screenshot
              </span>
            </div>
            <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
              Great! Please attach your transaction screenshot or enter your 12-digit UTR below so our team can verify and dispatch your order.
            </p>
          </div>
        )}

        {/* 2B. AUTOMATED INCOMPLETE / BACKED OUT BANNER */}
        {(paymentAttemptResult === "FAILED" || paymentAttemptResult === "RETURNED_UNPAID") && !submitted && (
          <div className="p-4 sm:p-5 rounded-3xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-100 space-y-2 text-left animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                <span>⏳</span> Payment Incomplete / Backed Out
              </span>
              <span className="text-[10px] font-bold bg-amber-200/80 dark:bg-amber-800 text-amber-950 dark:text-amber-100 px-2.5 py-0.5 rounded-full">
                Order Kept in Care
              </span>
            </div>
            <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
              Your order <strong>#{data.order.orderNumber}</strong> is safely kept in care. If you backed out without paying, you can retry with any UPI app below or scan the Amount-Locked QR code. If you did pay, attach your screenshot below.
            </p>
          </div>
        )}

        {/* 2C. INSTANT ONLINE PAYMENT AUTO-VERIFY ALTERNATIVE */}
        <div className="p-5 rounded-3xl bg-gradient-to-br from-[#0C3B2E] to-[#175443] text-white space-y-3.5 shadow-lg border border-fc-accent/40 text-left">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="text-xl">⚡</span>
              <div>
                <p className="font-bold text-sm text-fc-badge-bg">Instant Auto-Verification (UPI / Cards)</p>
                <p className="text-[11px] text-[#A8C7BC]">Skip screenshot upload! Instant approval via UPI, Cards & NetBanking.</p>
              </div>
            </div>
            <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#FFBA00] text-[#0C3B2E]">
              Zero Wait
            </span>
          </div>

          <button
            type="button"
            onClick={payWithRazorpay}
            disabled={submittingRazorpay}
            className="w-full py-3.5 px-6 rounded-full font-bold text-xs uppercase tracking-wider bg-white text-[#0C3B2E] hover:bg-fc-bg hover:scale-[1.01] active:scale-[0.99] transition-all shadow-md cursor-pointer flex items-center justify-center gap-2"
          >
            {submittingRazorpay ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-[#0C3B2E] border-t-transparent rounded-full animate-spin" />
                <span>Connecting Gateway…</span>
              </>
            ) : (
              <span>⚡ Pay {formatINR(amount)} Securely Online →</span>
            )}
          </button>
        </div>

        {/* 3. DYNAMIC PAYMENT METHOD DESK WITH CUSTOM DROPDOWN */}
        <DynamicUpiQr
          orderId={orderId || undefined}
          upiId={upiId}
          amount={amount}
          orderNumber={data.order.orderNumber}
          payeeName={data.paymentSettings?.payeeName || "Bablu Kumar"}
          staticQrPath={data.paymentSettings?.qrCodePath}
        />

        {/* 4. PAYMENT CONFIRMATION SUBMISSION FORM */}
        <form
          ref={uploadFormRef}
          onSubmit={submitPayment}
          className="space-y-5 text-left pt-3 border-t border-fc-border dark:border-neutral-800"
        >
          {/* Section Title */}
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-fc-text dark:text-white flex items-center gap-1.5">
              <span>📸</span> Confirm Your Payment Proof
            </span>
            <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
              Required for Dispatch
            </span>
          </div>

          {/* Screenshot Upload Dropzone */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-extrabold text-fc-text dark:text-white uppercase tracking-wider">
                1. Attach Payment Screenshot <span className="text-rose-500">*</span>
              </label>
              <span className="text-[10px] font-semibold text-fc-text-dim">PNG, JPG, WebP (Max 10MB)</span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              required={!file}
              accept="image/jpeg,image/jpg,image/png,image/webp"
              onChange={(e) => handleFileSelection(e.target.files?.[0] ?? null)}
              className="hidden"
            />

            {!previewUrl ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`p-6 sm:p-8 rounded-3xl border-2 border-dashed transition-all cursor-pointer text-center flex flex-col items-center justify-center space-y-2.5 ${
                  isDragging
                    ? "border-fc-accent bg-fc-badge-bg"
                    : "border-fc-border bg-white dark:bg-neutral-800/60 hover:border-fc-accent hover:bg-fc-bg"
                }`}
              >
                <div className="w-12 h-12 rounded-2xl bg-fc-bg dark:bg-neutral-900 border border-fc-border flex items-center justify-center text-xl shadow-2xs">
                  📸
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-extrabold text-fc-text dark:text-white">
                    Click to Upload or Drag & Drop Receipt
                  </p>
                  <p className="text-[11px] text-fc-text-dim mt-0.5">
                    Screenshot showing completed payment with UPI reference / UTR
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl border border-fc-border bg-white dark:bg-neutral-800/80 flex items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative w-14 h-14 rounded-xl overflow-hidden border border-fc-border shrink-0 bg-neutral-100">
                    <Image src={previewUrl} alt="Payment Receipt Preview" fill className="object-cover" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-fc-text dark:text-white truncate">
                      {file?.name ?? "payment-screenshot.png"}
                    </p>
                    <p className="text-[10px] text-emerald-600 font-bold flex items-center gap-1 mt-0.5">
                      <span>✓</span> Screenshot Attached
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold border border-fc-border text-fc-text hover:border-fc-accent transition-all cursor-pointer shrink-0"
                >
                  Change File
                </button>
              </div>
            )}
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={submitting || !file}
            className="w-full py-4 px-6 rounded-full font-black text-xs uppercase tracking-widest transition-all shadow-xl flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed bg-gradient-to-r from-fc-primary to-fc-primary-hover text-fc-accent hover:brightness-110 active:scale-[0.99]"
          >
            {submitting ? (
              <>
                <div className="w-4 h-4 border-2 border-fc-accent border-t-transparent rounded-full animate-spin" />
                <span>Uploading Screenshot…</span>
              </>
            ) : (
              <span>Submit Payment Screenshot for Verification →</span>
            )}
          </button>

          {/* VIP WhatsApp Concierge Alternative */}
          <div className="pt-2">
            <WhatsAppConciergeButton
              orderNumber={data.order.orderNumber}
              productPrice={amount}
              className="w-full justify-center"
            />
          </div>
        </form>
      </div>

      {/* JYOMERA Private Checkout Transition Overlay */}
      {paymentLoadingStage && (
        <div className="fixed inset-0 z-[99999] bg-[#FAF7F2]/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-8 max-w-sm w-full text-center space-y-4 shadow-2xl border border-fc-border animate-in zoom-in-95 duration-200">
            <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
              <div
                className="absolute inset-0 border-2 rounded-full animate-spin"
                style={{
                  borderColor: searchParams.get("store") === "jewellery" ? "#C5A059" : "#111D32",
                  borderTopColor: "transparent",
                }}
              />
              <div
                className={`h-12 w-12 rounded-full flex items-center justify-center p-2.5 shadow-md ${
                  searchParams.get("store") === "jewellery" ? "bg-[#171B24]" : "bg-[#111D32]"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/jyomera-monogram.svg" alt="" className="w-full h-full object-contain" />
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[10px] font-bold uppercase tracking-[0.28em] text-fc-accent">
                JYOMERA
              </span>
              <h3 className="font-display font-bold text-base text-fc-text">
                {paymentLoadingStage === "VERIFYING"
                  ? "Confirming Your Order…"
                  : "Preparing Private Checkout…"}
              </h3>
              <p className="text-xs text-fc-text-dim leading-relaxed">
                {paymentLoadingStage === "VERIFYING"
                  ? "Payment authorized! Preparing your order summary and tax invoice."
                  : "Please wait a brief moment while we secure your protected order session…"}
              </p>
            </div>

            <div className="pt-1 flex items-center justify-center gap-2 text-[10px] text-fc-badge-fg font-bold bg-fc-badge-bg py-2 px-4 rounded-full border border-fc-accent/30">
              <span>✦ JYOMERA Protected Checkout</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PaymentPage({ params }: { params: Promise<{ orderId: string }> }) {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <PaymentContent params={params} />
    </Suspense>
  );
}
