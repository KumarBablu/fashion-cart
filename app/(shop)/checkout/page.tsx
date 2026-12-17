"use client";

import { useEffect, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { formatINR, discountPercent } from "@/lib/format";
import { normalizeImageUrl } from "@/lib/utils/imageUrl";
import { useToast } from "@/components/providers/ToastProvider";
import type { BuyNowProductInfo, BuyNowVariant } from "@/components/products/BuyNowSizeModal";

const BuyNowSizeModal = dynamic(() => import("@/components/products/BuyNowSizeModal"), { ssr: false });

type Address = {
  id: string;
  fullName: string;
  mobileNumber: string;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  state: string;
  pinCode: string;
  landmark?: string | null;
  isDefault: boolean;
};

type CartItem = {
  id: string;
  quantity: number;
  product: {
    id?: string;
    name: string;
    slug: string;
    brand?: string | null;
    images?: { imageUrl: string; altText?: string | null }[];
  };
  variant: {
    id?: string;
    colour: string;
    size: string;
    price: string | number;
    compareAtPrice?: string | number | null;
  };
};

type PaymentSettings = {
  qrCodePath?: string | null;
  upiId?: string | null;
  payeeName?: string | null;
  manualUpiEnabled?: boolean;
  codEnabled?: boolean;
  codFee?: number;
};

const emptyForm = {
  fullName: "",
  mobileNumber: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  pinCode: "",
  landmark: "",
};

export default function CheckoutPage() {
  const router = useRouter();
  const { success, error: toastError } = useToast();

  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [items, setItems] = useState<CartItem[]>([]);
  const [selectedAddress, setSelectedAddress] = useState<string>("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [savingAddress, setSavingAddress] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [store, setStore] = useState<"garments" | "jewellery">("garments");
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings | null>(null);

  // 2-Step Guided Checkout: Step 1 = Review (Size + Address), Step 2 = Payment
  const [checkoutStep, setCheckoutStep] = useState<"review" | "payment">("review");

  // Direct Buy Now state (when user clicks "Buy Now" on single product)
  const [isDirectBuy, setIsDirectBuy] = useState(false);
  const [directVariantId, setDirectVariantId] = useState<string | null>(null);
  const [directQuantity, setDirectQuantity] = useState<number>(1);

  // Direct Buy Size/Quantity Edit Modal state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editProductData, setEditProductData] = useState<BuyNowProductInfo | null>(null);
  const [loadingEditProduct, setLoadingEditProduct] = useState(false);

  // Coupon state
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    id: string;
    code: string;
    description?: string | null;
    discountAmount: number;
  } | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  // Payment method state — default to ONLINE_GATEWAY (Razorpay) for instant automated checkout
  const [paymentMethod, setPaymentMethod] = useState<"ONLINE_GATEWAY" | "MANUAL_UPI" | "COD">("ONLINE_GATEWAY");
  const [customerNotes, setCustomerNotes] = useState("");

  function getActiveStore(): "garments" | "jewellery" {
    if (typeof window === "undefined") return "garments";
    const urlParams = new URLSearchParams(window.location.search);
    const storeParam = urlParams.get("store");
    if (storeParam === "jewellery") return "jewellery";
    if (storeParam === "garments") return "garments";
    const match = document.cookie.match(/(?:^|;\s*)fc_store=([^;]+)/);
    if (match && match[1] === "jewellery") return "jewellery";
    if (match && match[1] === "garments") return "garments";
    const saved = sessionStorage.getItem("fc_active_store");
    if (saved === "jewellery") return "jewellery";
    return "garments";
  }

  const loadAll = useCallback(async (overrideVariantId?: string | null, overrideQty?: number) => {
    const activeStore = getActiveStore();
    setStore(activeStore);

    let direct = false;
    let varId: string | null = overrideVariantId ?? null;
    let qty = overrideQty ?? 1;

    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      direct = urlParams.get("direct") === "true";
      if (!varId) varId = urlParams.get("variantId");
      if (!overrideQty) qty = Math.max(1, parseInt(urlParams.get("quantity") || "1", 10));
      setIsDirectBuy(direct);
      setDirectVariantId(varId);
      setDirectQuantity(qty);
    }

    try {
      const cartUrl = direct && varId
        ? `/api/cart?direct=true&variantId=${varId}&quantity=${qty}&store=${activeStore}`
        : `/api/cart?store=${activeStore}`;

      const [addrRes, cartRes, payRes] = await Promise.all([
        fetch("/api/addresses"),
        fetch(cartUrl),
        fetch("/api/admin/settings/payment").catch(() => null),
      ]);
      if (addrRes.status === 401) {
        const nextUrl = window.location.pathname + window.location.search;
        router.push(`/login?next=${encodeURIComponent(nextUrl)}`);
        return;
      }
      const addrData = await addrRes.json();
      const cartData = await cartRes.json();
      const loadedAddresses: Address[] = addrData.addresses || [];
      setAddresses(loadedAddresses);
      setItems(cartData.cart?.items || []);

      if (payRes && payRes.ok) {
        const payData = await payRes.json().catch(() => null);
        if (payData?.settings) {
          setPaymentSettings(payData.settings);
          if (payData.settings.manualUpiEnabled === false) {
            setPaymentMethod((prev) => (prev === "MANUAL_UPI" ? "ONLINE_GATEWAY" : prev));
          }
          if (payData.settings.codEnabled === false) {
            setPaymentMethod((prev) => (prev === "COD" ? "ONLINE_GATEWAY" : prev));
          }
        }
      }

      setSelectedAddress((prev) => {
        if (prev && loadedAddresses.some((a) => a.id === prev)) return prev;
        const def = loadedAddresses.find((a) => a.isDefault) ?? loadedAddresses[0];
        if (!def) setShowForm(true);
        return def?.id || "";
      });
    } catch {
      setError("Unable to load checkout details.");
    }
  }, [router]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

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

  async function saveAddress(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavingAddress(true);
    try {
      const res = await fetch("/api/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save address.");
        return;
      }
      setForm(emptyForm);
      setShowForm(false);
      setSelectedAddress(data.address.id);
      success("Address Saved ✓", `${data.address.fullName} added to your delivery addresses.`);
      await loadAll();
    } catch {
      setError("Network error while saving address.");
    } finally {
      setSavingAddress(false);
    }
  }

  async function handleOpenEditSize(item: CartItem) {
    if (!item.product.slug) return;
    setLoadingEditProduct(true);
    setError(null);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(item.product.slug)}`);
      const data = await res.json();
      if (res.ok && data.product) {
        setEditProductData({
          id: data.product.id,
          name: data.product.name,
          slug: data.product.slug,
          brand: data.product.brand,
          images: data.product.images || item.product.images || [],
          variants: (data.product.variants || []).map((v: BuyNowVariant) => ({
            id: v.id,
            colour: v.colour,
            size: v.size,
            price: Number(v.price),
            compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice) : null,
            stockQuantity: Number(v.stockQuantity || 0),
          })),
        });
        setEditModalOpen(true);
      } else {
        toastError("Could not load sizes", "Unable to fetch size options for this product.");
      }
    } catch {
      toastError("Network Error", "Unable to load product sizes.");
    } finally {
      setLoadingEditProduct(false);
    }
  }

  async function handleConfirmEditVariant(chosenVariant: BuyNowVariant, chosenQty: number) {
    setEditModalOpen(false);
    setDirectVariantId(chosenVariant.id);
    setDirectQuantity(chosenQty);
    setAppliedCoupon(null);

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("direct", "true");
      url.searchParams.set("variantId", chosenVariant.id);
      url.searchParams.set("quantity", String(chosenQty));
      url.searchParams.set("store", store);
      window.history.replaceState({}, "", url.toString());
    }

    await loadAll(chosenVariant.id, chosenQty);
    success("Updated Selection ✓", `Size ${chosenVariant.size} (${chosenVariant.colour}) · Qty ${chosenQty}`);
  }

  const subtotal = items.reduce((sum, i) => sum + Number(i.variant.price) * i.quantity, 0);
  const mrpTotal = items.reduce(
    (sum, i) => sum + Number(i.variant.compareAtPrice || i.variant.price) * i.quantity,
    0
  );
  const productDiscount = Math.max(0, mrpTotal - subtotal);
  const baseDeliveryCharge = subtotal >= 999 || subtotal === 0 ? 0 : 49;
  const codFee =
    checkoutStep === "payment" && paymentMethod === "COD" && paymentSettings?.codFee
      ? Number(paymentSettings.codFee)
      : 0;
  const deliveryCharge = baseDeliveryCharge + codFee;
  const discount = appliedCoupon ? appliedCoupon.discountAmount : 0;
  const total = Math.max(0, subtotal - discount + deliveryCharge);
  const totalSavings = productDiscount + discount;

  const activeAddressObj = addresses?.find((a) => a.id === selectedAddress) || null;

  async function handleApplyCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!couponInput.trim()) return;

    setValidatingCoupon(true);
    setError(null);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponInput.trim(), subtotal, store }),
      });

      const data = await res.json();
      if (res.ok && data.valid) {
        setAppliedCoupon(data.coupon);
        success("Coupon Applied! 🎉", `Saved ${formatINR(data.coupon.discountAmount)} with code ${data.coupon.code}`);
      } else {
        toastError("Invalid Coupon", data.error || "Coupon could not be applied.");
      }
    } catch {
      toastError("Error", "Could not validate coupon.");
    } finally {
      setValidatingCoupon(false);
    }
  }

  function handleRemoveCoupon() {
    setAppliedCoupon(null);
    setCouponInput("");
  }

  function handleContinueToPayment() {
    if (!selectedAddress) {
      setError("Please select or add a delivery address before proceeding to payment.");
      setShowForm(true);
      return;
    }
    setError(null);
    setCheckoutStep("payment");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  // Dynamic loading states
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

  /**
   * Razorpay Online Payment Flow with Real-Time Cryptographic Verification
   */
  async function handleRazorpayPayment() {
    if (!selectedAddress) {
      setError("Please select a delivery address.");
      setCheckoutStep("review");
      return;
    }

    setSubmitting(true);
    setPaymentLoadingStage("CONNECTING");
    setError(null);

    try {
      // 1. Ensure Razorpay SDK is ready and initiate order creation concurrently
      const [sdkLoaded, res] = await Promise.all([
        ensureRazorpaySDK(),
        fetch("/api/payments/razorpay/create-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            addressId: selectedAddress,
            couponCode: appliedCoupon?.code || undefined,
            customerNotes: customerNotes.trim() || undefined,
            store,
            variantId: isDirectBuy && directVariantId ? directVariantId : undefined,
            quantity: isDirectBuy ? directQuantity : undefined,
          }),
        }),
      ]);

      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Could not initialize payment gateway.");
        setSubmitting(false);
        setPaymentLoadingStage(null);
        return;
      }

      const RazorpayWindow = (window as unknown as { Razorpay: any }).Razorpay;
      if (!sdkLoaded || !RazorpayWindow) {
        setError("Payment gateway library took longer than expected to load. Please try again.");
        setSubmitting(false);
        setPaymentLoadingStage(null);
        return;
      }

      // 2. Open official Razorpay modal
      const options = {
        key: data.keyId,
        amount: data.amount,
        currency: data.currency || "INR",
        name: store === "jewellery" ? "Fashion Cart Jewellery" : "Fashion Cart",
        description: `Order #${data.orderNumber}`,
        image: "/fashion-cart-logo-transparent.svg",
        order_id: data.razorpayOrderId,
        prefill: {
          name: data.customer?.name || "",
          email: data.customer?.email || "",
          contact: data.customer?.phone || "",
        },
        notes: {
          orderId: data.orderId,
          orderNumber: data.orderNumber,
          store,
        },
        theme: {
          color: store === "jewellery" ? "#C59B27" : "#0C3B2E",
        },
        modal: {
          ondismiss: function () {
            setSubmitting(false);
            setPaymentLoadingStage(null);
          },
        },
        handler: async function (response: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        }) {
          // 3. Auto-verify HMAC signature on backend
          setPaymentLoadingStage("VERIFYING");
          try {
            const verifyRes = await fetch("/api/payments/razorpay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                orderId: data.orderId,
                store,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpayOrderId: response.razorpay_order_id,
                razorpaySignature: response.razorpay_signature,
              }),
            });

            const verifyData = await verifyRes.json();

            if (verifyRes.ok && verifyData.success) {
              window.dispatchEvent(new CustomEvent("cart-updated"));
              success(
                "Payment Verified! 🎉",
                `Order #${data.orderNumber} placed & confirmed successfully.`
              );
              router.push(`/account/orders/${data.orderId}${store === "jewellery" ? "?store=jewellery" : ""}`);
            } else {
              toastError(
                "Verification Notice",
                verifyData.error || "Payment received. Verification in progress."
              );
              router.push(`/checkout/${data.orderId}/payment${store === "jewellery" ? "?store=jewellery" : ""}`);
            }
          } catch {
            toastError("Payment Recorded", "Payment completed. Verifying order...");
            router.push(`/checkout/${data.orderId}/payment${store === "jewellery" ? "?store=jewellery" : ""}`);
          }
        },
      };

      const razorpayInstance = new RazorpayWindow(options);
      razorpayInstance.on("payment.failed", function (failResponse: any) {
        setSubmitting(false);
        setPaymentLoadingStage(null);
        const reason = failResponse?.error?.description || "Payment was not completed.";
        setError(`Payment failed: ${reason}`);
      });

      setPaymentLoadingStage(null);
      razorpayInstance.open();
    } catch {
      setError("Network error while connecting to payment gateway. Please check your connection.");
      setSubmitting(false);
      setPaymentLoadingStage(null);
    }
  }

  /**
   * Manual UPI / COD Order Flow
   */
  async function placeStandardOrder() {
    if (!selectedAddress) {
      setError("Please select a delivery address.");
      setCheckoutStep("review");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders?store=${store}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          addressId: selectedAddress,
          couponCode: appliedCoupon?.code || undefined,
          paymentMethod,
          customerNotes: customerNotes.trim() || undefined,
          store,
          variantId: isDirectBuy && directVariantId ? directVariantId : undefined,
          quantity: isDirectBuy ? directQuantity : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not place order.");
        setSubmitting(false);
        return;
      }

      window.dispatchEvent(new CustomEvent("cart-updated"));

      if (paymentMethod === "MANUAL_UPI") {
        router.push(`/checkout/${data.order.id}/payment${store === "jewellery" ? "?store=jewellery" : ""}`);
      } else {
        success(
          "Order Confirmed! 🚚",
          `Order #${data.order.orderNumber} placed successfully.`
        );
        router.push(`/account/orders/${data.order.id}${store === "jewellery" ? "?store=jewellery" : ""}`);
      }
    } catch {
      setError("Network error while placing order.");
      setSubmitting(false);
    }
  }

  function handleOrderSubmit() {
    if (paymentMethod === "ONLINE_GATEWAY") {
      handleRazorpayPayment();
    } else {
      placeStandardOrder();
    }
  }

  if (!addresses) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-24 text-center text-sm text-dim">
        Preparing secure checkout…
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <h1 className="font-display text-2xl font-bold">Your {store === "jewellery" ? "Jewellery" : "Garments"} cart is empty</h1>
        <p className="text-xs text-dim mt-2">Add items to your boutique cart before proceeding to checkout.</p>
        <button
          onClick={() => router.push(store === "jewellery" ? "/jewellery" : "/garments")}
          className="mt-6 px-6 py-3 rounded-full text-xs font-bold uppercase tracking-wider text-white cursor-pointer"
          style={{ backgroundColor: store === "jewellery" ? "#C59B27" : "var(--fc-primary)" }}
        >
          Explore {store === "jewellery" ? "Jewellery Boutique" : "Garments Boutique"} →
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Header + 2-Step Guided Stepper */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E8E3D8]">
        <div className="flex items-center gap-3">
          <div className="relative h-9 w-9 overflow-hidden">
            <Image
              src="/fashion-cart-logo-transparent.svg"
              alt="Fashion Cart Logo"
              fill
              sizes="36px"
              className="object-contain"
            />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141416]">Secure Checkout</h1>
            <p className="text-[11px] text-[#C59B27] font-semibold">Official Fashion CART Storefront</p>
          </div>
        </div>

        {/* 2-Step Stepper: 1 Review & Address -> 2 Payment */}
        <nav aria-label="Checkout Steps" className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setCheckoutStep("review")}
            className="flex items-center gap-2 cursor-pointer group"
          >
            <span
              className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-extrabold border transition-all ${
                checkoutStep === "review"
                  ? "bg-[#141416] text-white border-[#141416] shadow-sm"
                  : "bg-emerald-600 text-white border-emerald-600"
              }`}
            >
              {checkoutStep === "payment" ? "✓" : "1"}
            </span>
            <span
              className={`text-xs font-bold ${
                checkoutStep === "review" ? "text-[#141416]" : "text-emerald-700"
              }`}
            >
              Review &amp; Address
            </span>
          </button>

          <div
            className={`w-10 sm:w-14 h-0.5 rounded-full transition-colors ${
              checkoutStep === "payment" ? "bg-emerald-600" : "bg-[#E7DFD5]"
            }`}
          />

          <button
            type="button"
            disabled={!selectedAddress}
            onClick={handleContinueToPayment}
            className="flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span
              className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-extrabold border transition-all ${
                checkoutStep === "payment"
                  ? "bg-[#141416] text-white border-[#141416] shadow-sm"
                  : "bg-white text-[#787C87] border-[#E7DFD5]"
              }`}
            >
              2
            </span>
            <span
              className={`text-xs font-bold ${
                checkoutStep === "payment" ? "text-[#141416]" : "text-[#787C87]"
              }`}
            >
              Payment
            </span>
          </button>
        </nav>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_380px]">
        {/* LEFT COLUMN */}
        <div className="space-y-6 animate-luxury-up">
          {checkoutStep === "review" ? (
            <>
              {/* STEP 1A: Product Details Card (with Size/Qty EDIT for Direct Buy) */}
              <section
                className="p-5 sm:p-6 rounded-2xl border space-y-4 shadow-sm"
                style={{
                  backgroundColor: "var(--fc-surface)",
                  borderColor: "var(--fc-border)",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: "var(--fc-border)" }}>
                  <div>
                    <h2 className="font-display text-lg font-bold">Product Details</h2>
                    <p className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1 mt-0.5">
                      <span>🚚</span> Estimated Delivery in 2–4 Business Days
                    </p>
                  </div>
                  <span
                    className={`text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full border ${
                      isDirectBuy
                        ? "bg-[#FBF4E2] text-[#8E6C0C] border-[#C59B27]/40"
                        : "bg-[#0C3B2E]/10 text-[#0C3B2E] border-[#0C3B2E]/20"
                    }`}
                  >
                    {isDirectBuy ? "⚡ Direct Buy Now" : `🛍️ ${items.length} ${items.length === 1 ? "Item" : "Items"}`}
                  </span>
                </div>

                <div className="divide-y space-y-4" style={{ borderColor: "var(--fc-border)" }}>
                  {items.map((item) => {
                    const img = item.product.images?.[0]?.imageUrl
                      ? normalizeImageUrl(item.product.images[0].imageUrl)
                      : "/fashion-cart-logo-transparent.svg";
                    const unitPrice = Number(item.variant.price);
                    const compareAt = item.variant.compareAtPrice
                      ? Number(item.variant.compareAtPrice)
                      : null;
                    const pct = discountPercent(unitPrice, compareAt);

                    return (
                      <div key={item.id} className="pt-4 first:pt-0 flex items-start gap-4">
                        <div className="relative h-24 w-20 rounded-xl overflow-hidden bg-[#F4EFEA] border border-[#E7DFD5] shrink-0">
                          <Image
                            src={img}
                            alt={item.product.name}
                            fill
                            sizes="80px"
                            className="object-cover"
                          />
                        </div>

                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="font-bold text-sm text-[#141416] truncate">
                                {item.product.name}
                              </h3>
                              {item.product.brand && (
                                <p className="text-[11px] text-dim">
                                  Sold by: <span className="font-semibold text-[#141416]">{item.product.brand}</span>
                                </p>
                              )}
                            </div>

                            {isDirectBuy && (
                              <button
                                type="button"
                                disabled={loadingEditProduct}
                                onClick={() => handleOpenEditSize(item)}
                                className="shrink-0 text-xs font-extrabold uppercase tracking-wider text-[#C59B27] hover:text-[#8E6C0C] hover:underline cursor-pointer"
                              >
                                {loadingEditProduct ? "Loading…" : "EDIT"}
                              </button>
                            )}
                          </div>

                          <div className="flex items-baseline gap-2">
                            <span className="font-mono text-base font-black text-[#141416]">
                              {formatINR(unitPrice * item.quantity)}
                            </span>
                            {compareAt && compareAt > unitPrice && (
                              <>
                                <span className="font-mono text-xs text-dim line-through">
                                  {formatINR(compareAt * item.quantity)}
                                </span>
                                {pct && (
                                  <span className="text-[10px] font-extrabold text-emerald-700">
                                    {pct}% Off
                                  </span>
                                )}
                              </>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                            <span className="px-2.5 py-0.5 rounded-lg bg-[#FAF8F5] border border-[#E7DFD5] font-semibold">
                              Colour: <strong>{item.variant.colour}</strong>
                            </span>
                            <span className="px-2.5 py-0.5 rounded-lg bg-[#FAF8F5] border border-[#E7DFD5] font-semibold">
                              Size: <strong>{item.variant.size}</strong>
                            </span>
                            <span className="px-2.5 py-0.5 rounded-lg bg-[#FAF8F5] border border-[#E7DFD5] font-semibold">
                              Qty: <strong>{item.quantity}</strong>
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* STEP 1B: Delivery Address List & Add New Address Form */}
              <section
                className="p-5 sm:p-6 rounded-2xl border space-y-4 shadow-sm"
                style={{
                  backgroundColor: "var(--fc-surface)",
                  borderColor: "var(--fc-border)",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold flex items-center gap-2">
                      <span>📍</span> Delivery Address
                    </h2>
                    <p className="text-xs text-dim">
                      {addresses.length > 0
                        ? "Choose from your saved addresses below or add a new one"
                        : "Enter your delivery address to continue"}
                    </p>
                  </div>
                  {!showForm && (
                    <button
                      type="button"
                      onClick={() => setShowForm(true)}
                      className="px-3.5 py-1.5 rounded-full border border-[#C59B27] text-xs font-bold text-[#8E6C0C] bg-[#FBF4E2] hover:bg-[#C59B27] hover:text-white transition-colors cursor-pointer"
                    >
                      + Add New Address
                    </button>
                  )}
                </div>

                {/* List of Saved Addresses */}
                {addresses.length > 0 && (
                  <div className="space-y-3">
                    {addresses.map((a) => {
                      const isSel = selectedAddress === a.id;
                      return (
                        <label
                          key={a.id}
                          className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-all ${
                            isSel
                              ? "border-[#141416] bg-[#FAF8F5] shadow-xs ring-2 ring-[#C59B27]/30"
                              : "border-[#E7DFD5] bg-white opacity-85 hover:opacity-100 hover:border-[#C59B27]"
                          }`}
                        >
                          <input
                            type="radio"
                            name="address"
                            checked={isSel}
                            onChange={() => {
                              setSelectedAddress(a.id);
                              setError(null);
                            }}
                            className="mt-1 accent-[#141416]"
                          />
                          <div className="flex-1 text-xs space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-sm text-[#141416]">{a.fullName}</span>
                              {a.isDefault && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-[#FBF4E2] text-[#8E6C0C] border border-[#C59B27]/30">
                                  Default
                                </span>
                              )}
                              {isSel && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  ✓ Delivering Here
                                </span>
                              )}
                            </div>
                            <p className="text-[#4B4E56] leading-relaxed">
                              {a.addressLine1}
                              {a.addressLine2 ? `, ${a.addressLine2}` : ""}, {a.city}, {a.state} -{" "}
                              <strong>{a.pinCode}</strong>
                            </p>
                            {a.landmark && (
                              <p className="text-[11px] text-dim">Landmark: {a.landmark}</p>
                            )}
                            <p className="text-xs font-semibold text-[#141416]">
                              Phone: {a.mobileNumber}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}

                {/* Enter New Address Form */}
                {showForm && (
                  <form
                    onSubmit={saveAddress}
                    className="mt-3 p-4 sm:p-5 rounded-2xl border border-[#E7DFD5] bg-[#FAF8F5] grid grid-cols-1 sm:grid-cols-2 gap-3"
                  >
                    <div className="sm:col-span-2 flex items-center justify-between pb-1">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#141416]">
                        Enter New Delivery Address
                      </h3>
                      {addresses.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowForm(false)}
                          className="text-xs text-dim hover:text-[#141416] cursor-pointer"
                        >
                          ✕ Close
                        </button>
                      )}
                    </div>

                    <Input label="Full name *" value={form.fullName} onChange={(v) => setForm({ ...form, fullName: v })} required />
                    <Input label="Mobile number *" value={form.mobileNumber} onChange={(v) => setForm({ ...form, mobileNumber: v })} required />
                    <Input label="Address line 1 (House / Flat / Street) *" value={form.addressLine1} onChange={(v) => setForm({ ...form, addressLine1: v })} required className="sm:col-span-2" />
                    <Input label="Address line 2 (Area / Locality)" value={form.addressLine2} onChange={(v) => setForm({ ...form, addressLine2: v })} className="sm:col-span-2" />
                    <Input label="City *" value={form.city} onChange={(v) => setForm({ ...form, city: v })} required />
                    <Input label="State *" value={form.state} onChange={(v) => setForm({ ...form, state: v })} required />
                    <Input label="PIN code *" value={form.pinCode} onChange={(v) => setForm({ ...form, pinCode: v })} required />
                    <Input label="Landmark (Optional)" value={form.landmark} onChange={(v) => setForm({ ...form, landmark: v })} />

                    <div className="sm:col-span-2 flex gap-3 pt-2">
                      <button
                        type="submit"
                        disabled={savingAddress}
                        className="px-5 py-2.5 rounded-full text-xs font-bold uppercase text-white bg-[#141416] hover:bg-[#C59B27] transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {savingAddress ? "Saving Address…" : "Save & Use This Address"}
                      </button>
                      {addresses.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowForm(false)}
                          className="px-4 py-2.5 rounded-full border border-[#E7DFD5] text-xs font-semibold text-dim hover:text-[#141416] cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                )}
              </section>
            </>
          ) : (
            /* STEP 2: Payment Page */
            <>
              {/* Selected Address & Item Quick Review Banner */}
              <section
                className="p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
                style={{
                  backgroundColor: "var(--fc-surface)",
                  borderColor: "var(--fc-border)",
                }}
              >
                <div className="text-xs space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-700 font-bold">✓ Delivering to:</span>
                    <strong className="text-[#141416]">
                      {activeAddressObj?.fullName} ({activeAddressObj?.mobileNumber})
                    </strong>
                  </div>
                  <p className="text-dim truncate">
                    {activeAddressObj?.addressLine1}
                    {activeAddressObj?.addressLine2 ? `, ${activeAddressObj.addressLine2}` : ""},{" "}
                    {activeAddressObj?.city}, {activeAddressObj?.state} - {activeAddressObj?.pinCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCheckoutStep("review")}
                  className="shrink-0 px-3.5 py-1.5 rounded-full border border-[#E7DFD5] text-xs font-bold text-[#C59B27] hover:border-[#C59B27] cursor-pointer"
                >
                  Change Address / Size
                </button>
              </section>

              {/* Payment Method Selector */}
              <section
                className="p-6 rounded-2xl border space-y-4 shadow-sm"
                style={{
                  backgroundColor: "var(--fc-surface)",
                  borderColor: "var(--fc-border)",
                }}
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold">Select Payment Method</h2>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full border border-emerald-200">
                    🔒 256-Bit SSL Encrypted
                  </span>
                </div>

                <div className="space-y-3">
                  {/* Option 1: Instant Online Payment (Razorpay) */}
                  <label
                    className={`flex flex-col gap-3 p-4 sm:p-5 rounded-2xl border cursor-pointer transition-all ${
                      paymentMethod === "ONLINE_GATEWAY"
                        ? "border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/20 shadow-md ring-2 ring-emerald-600/30"
                        : "opacity-80 hover:opacity-100 hover:border-[#D9D0C5]"
                    }`}
                    style={{
                      backgroundColor: paymentMethod === "ONLINE_GATEWAY" ? undefined : "var(--fc-bg)",
                      borderColor: paymentMethod === "ONLINE_GATEWAY" ? undefined : "var(--fc-border)",
                    }}
                  >
                    <div className="flex items-start gap-3.5">
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === "ONLINE_GATEWAY"}
                        onChange={() => setPaymentMethod("ONLINE_GATEWAY")}
                        className="mt-1"
                      />
                      <div className="flex-1 text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <p className="font-bold text-sm text-[#0C3B2E] dark:text-emerald-300 flex items-center gap-1.5">
                            <span>⚡ Instant Online Payment</span>
                            <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 px-2 py-0.5 rounded-md">
                              Auto-Confirmed
                            </span>
                          </p>
                        </div>
                        <p className="text-dim leading-relaxed">
                          Pay securely via UPI (GPay, PhonePe, Paytm), Cards, NetBanking &amp; Wallets with instant auto-verification.
                        </p>
                      </div>
                    </div>

                    {paymentMethod === "ONLINE_GATEWAY" && (
                      <div className="pt-3 border-t border-emerald-200/80 dark:border-emerald-800/60 space-y-2.5 animate-in fade-in duration-200">
                        <p className="text-[11px] font-bold text-[#0C3B2E] dark:text-emerald-300">
                          Available Payment Channels:
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                          <div className="p-2 rounded-xl bg-white dark:bg-neutral-800 border border-emerald-200 dark:border-emerald-800/80 text-center">
                            <span className="text-base block mb-0.5">⚡</span>
                            <span className="font-bold text-[#141416] dark:text-white block">UPI Apps</span>
                            <span className="text-[10px] text-dim">GPay, PhonePe, Paytm</span>
                          </div>
                          <div className="p-2 rounded-xl bg-white dark:bg-neutral-800 border border-emerald-200 dark:border-emerald-800/80 text-center">
                            <span className="text-base block mb-0.5">💳</span>
                            <span className="font-bold text-[#141416] dark:text-white block">Cards</span>
                            <span className="text-[10px] text-dim">Debit &amp; Credit</span>
                          </div>
                          <div className="p-2 rounded-xl bg-white dark:bg-neutral-800 border border-emerald-200 dark:border-emerald-800/80 text-center">
                            <span className="text-base block mb-0.5">🏛️</span>
                            <span className="font-bold text-[#141416] dark:text-white block">NetBanking</span>
                            <span className="text-[10px] text-dim">50+ Top Banks</span>
                          </div>
                          <div className="p-2 rounded-xl bg-white dark:bg-neutral-800 border border-emerald-200 dark:border-emerald-800/80 text-center">
                            <span className="text-base block mb-0.5">👛</span>
                            <span className="font-bold text-[#141416] dark:text-white block">Wallets</span>
                            <span className="text-[10px] text-dim">Paytm, Mobikwik</span>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-1 text-[10px] font-semibold text-emerald-800 dark:text-emerald-300">
                          <span>✓ Zero Wait Verification</span>
                          <span>•</span>
                          <span>✓ Instant Downloadable Tax Invoice</span>
                          <span>•</span>
                          <span>✓ 256-Bit SSL Handshake</span>
                        </div>
                      </div>
                    )}
                  </label>

                  {/* Option 2: Manual UPI QR & Screenshot */}
                  {paymentSettings?.manualUpiEnabled !== false && (
                    <label
                      className={`flex flex-col gap-3 p-4 sm:p-5 rounded-2xl border cursor-pointer transition-all ${
                        paymentMethod === "MANUAL_UPI"
                          ? "border-primary bg-[#F2EFE8] dark:bg-neutral-800 shadow-md ring-2 ring-primary/30"
                          : "opacity-80 hover:opacity-100 hover:border-[#D9D0C5]"
                      }`}
                      style={{
                        backgroundColor: paymentMethod === "MANUAL_UPI" ? undefined : "var(--fc-bg)",
                        borderColor: paymentMethod === "MANUAL_UPI" ? undefined : "var(--fc-border)",
                      }}
                    >
                      <div className="flex items-start gap-3.5">
                        <input
                          type="radio"
                          name="paymentMethod"
                          checked={paymentMethod === "MANUAL_UPI"}
                          onChange={() => setPaymentMethod("MANUAL_UPI")}
                          className="mt-1"
                        />
                        <div className="flex-1 text-xs space-y-1">
                          <p className="font-bold text-sm text-[#0C3B2E] dark:text-white flex items-center gap-1.5">
                            <span>📲 Manual UPI QR Scan &amp; Pay</span>
                            <span className="text-[10px] font-bold bg-[#FFBA00]/30 text-[#0C3B2E] px-2 py-0.5 rounded-md">
                              0% Fee
                            </span>
                          </p>
                          <p className="text-dim leading-relaxed">
                            Scan our boutique QR on the next screen, pay with any UPI app, and attach your screenshot or UTR number.
                          </p>
                        </div>
                      </div>

                      {paymentMethod === "MANUAL_UPI" && (
                        <div className="pt-3 border-t border-[#D9D0C5] dark:border-neutral-700 space-y-2 animate-in fade-in duration-200">
                          <p className="text-[11px] font-bold text-[#141416] dark:text-white">
                            How Manual Verification Works:
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                            <div className="p-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-[#E7DFD5] dark:border-neutral-700">
                              <span className="font-bold text-primary block">1. Scan &amp; Pay</span>
                              <span className="text-[10px] text-dim">Scan dynamic QR code with any UPI app</span>
                            </div>
                            <div className="p-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-[#E7DFD5] dark:border-neutral-700">
                              <span className="font-bold text-primary block">2. Attach Proof</span>
                              <span className="text-[10px] text-dim">Upload payment screenshot or 12-digit UTR</span>
                            </div>
                            <div className="p-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-[#E7DFD5] dark:border-neutral-700">
                              <span className="font-bold text-primary block">3. Staff Approval</span>
                              <span className="text-[10px] text-dim">Verified by boutique staff for dispatch</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </label>
                  )}

                  {/* Option 3: Cash on Delivery (COD) */}
                  {paymentSettings?.codEnabled !== false && (
                    <label
                      className={`flex flex-col gap-3 p-4 sm:p-5 rounded-2xl border cursor-pointer transition-all ${
                        paymentMethod === "COD"
                          ? "border-primary bg-[#F2EFE8] dark:bg-neutral-800 shadow-md ring-2 ring-primary/30"
                          : "opacity-80 hover:opacity-100 hover:border-[#D9D0C5]"
                      }`}
                      style={{
                        backgroundColor: paymentMethod === "COD" ? undefined : "var(--fc-bg)",
                        borderColor: paymentMethod === "COD" ? undefined : "var(--fc-border)",
                      }}
                    >
                      <div className="flex items-start gap-3.5">
                        <input
                          type="radio"
                          name="paymentMethod"
                          checked={paymentMethod === "COD"}
                          onChange={() => setPaymentMethod("COD")}
                          className="mt-1"
                        />
                        <div className="flex-1 text-xs space-y-1">
                          <p className="font-bold text-sm text-[#0C3B2E] dark:text-white">
                            🚚 Cash on Delivery (COD)
                          </p>
                          <p className="text-dim leading-relaxed">
                            Pay in cash or UPI directly to the delivery partner when your parcel arrives at your doorstep.
                          </p>
                        </div>
                      </div>

                      {paymentMethod === "COD" && (
                        <div className="pt-3 border-t border-[#D9D0C5] dark:border-neutral-700 space-y-1.5 text-[11px] animate-in fade-in duration-200">
                          <p className="font-bold text-[#141416] dark:text-white flex items-center gap-1.5">
                            <span>🛡️ Doorstep Verification:</span>
                            <span className="font-normal text-dim">Open parcel check enabled before accepting.</span>
                          </p>
                        </div>
                      )}
                    </label>
                  )}
                </div>

                {/* Customer Notes */}
                <div className="pt-2">
                  <label className="block text-xs font-bold text-dim uppercase mb-1">
                    Order Notes / Delivery Instructions (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={customerNotes}
                    onChange={(e) => setCustomerNotes(e.target.value)}
                    placeholder="e.g. Please call before delivery or leave with building security."
                    className="w-full px-3.5 py-2 rounded-xl border text-xs outline-none focus:border-primary"
                    style={{
                      backgroundColor: "var(--fc-bg)",
                      borderColor: "var(--fc-border)",
                    }}
                  />
                </div>
              </section>
            </>
          )}
        </div>

        {/* RIGHT COLUMN: Coupon & Price Details */}
        <div className="space-y-6 animate-luxury-up" style={{ animationDelay: "120ms" }}>
          {/* Coupon Box */}
          <div
            className="p-5 rounded-2xl border space-y-3 shadow-xs"
            style={{
              backgroundColor: "var(--fc-surface)",
              borderColor: "var(--fc-border)",
            }}
          >
            <p className="text-xs font-bold uppercase tracking-wider text-dim">🏷️ Apply Promo Coupon</p>

            {appliedCoupon ? (
              <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs animate-fade-in">
                <div>
                  <p className="font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                    ✓ {appliedCoupon.code}
                  </p>
                  <p className="text-[11px] text-dim">{appliedCoupon.description || "Promo code active"}</p>
                </div>
                <button
                  type="button"
                  onClick={handleRemoveCoupon}
                  className="text-xs text-rose-500 font-bold hover:underline cursor-pointer"
                >
                  Remove
                </button>
              </div>
            ) : (
              <form onSubmit={handleApplyCoupon} className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Code e.g. FIRST10"
                  className="flex-1 px-3 py-2 rounded-xl border text-xs font-mono font-bold uppercase outline-none focus:border-primary"
                  style={{
                    backgroundColor: "var(--fc-bg)",
                    borderColor: "var(--fc-border)",
                  }}
                />
                <button
                  type="submit"
                  disabled={validatingCoupon}
                  className="px-4 py-2 rounded-xl text-xs font-bold uppercase border hover:bg-black/5 dark:hover:bg-white/5 transition-all disabled:opacity-50 active:scale-95 cursor-pointer"
                  style={{ borderColor: "var(--fc-border)" }}
                >
                  {validatingCoupon ? "…" : "Apply"}
                </button>
              </form>
            )}
          </div>

          {/* Price Details & Action Card */}
          <div
            className="p-6 rounded-2xl border space-y-4 shadow-sm lg:sticky lg:top-24"
            style={{
              backgroundColor: "var(--fc-surface)",
              borderColor: "var(--fc-border)",
            }}
          >
            <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: "var(--fc-border)" }}>
              <h3 className="font-display text-base font-bold text-[#141416] dark:text-white">
                Price Details ({items.reduce((acc, i) => acc + i.quantity, 0)}{" "}
                {items.reduce((acc, i) => acc + i.quantity, 0) === 1 ? "Item" : "Items"})
              </h3>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-dim">
                <span>Total Product Price</span>
                <span>{formatINR(mrpTotal)}</span>
              </div>
              {productDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Total Discounts</span>
                  <span>- {formatINR(productDiscount)}</span>
                </div>
              )}
              {discount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-bold">
                  <span>Coupon Discount ({appliedCoupon?.code})</span>
                  <span>- {formatINR(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-dim">
                <span>Shipping &amp; Delivery</span>
                <span>{baseDeliveryCharge === 0 ? "FREE" : formatINR(baseDeliveryCharge)}</span>
              </div>
              {codFee > 0 && (
                <div className="flex justify-between text-dim">
                  <span>COD Handling Fee</span>
                  <span>{formatINR(codFee)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold pt-3 border-t" style={{ borderColor: "var(--fc-border)" }}>
                <span>Order Total</span>
                <span className="text-primary text-lg">{formatINR(total)}</span>
              </div>
            </div>

            {totalSavings > 0 && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-center text-xs font-bold text-emerald-800">
                🎉 Yay! Your total discount is {formatINR(totalSavings)}
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">
                ⚠️ {error}
              </div>
            )}

            {checkoutStep === "review" ? (
              <div className="space-y-2 pt-1">
                <p className="text-[10px] text-center text-dim">
                  Clicking on &apos;Continue to Payment&apos; will not deduct any money
                </p>
                <button
                  type="button"
                  disabled={!selectedAddress || items.length === 0}
                  onClick={handleContinueToPayment}
                  className={`w-full py-4 rounded-full font-bold text-xs uppercase tracking-wider text-white shadow-xl transition-all hover:brightness-105 active:scale-95 disabled:opacity-50 cursor-pointer luxury-card-hover ${
                    store === "jewellery" ? "gold-jewellery-btn" : "gold-btn"
                  }`}
                  style={{
                    background: "linear-gradient(135deg, #141416 0%, #25262B 100%)",
                    border: "1px solid rgba(197, 155, 39, 0.4)",
                  }}
                >
                  Continue to Payment →
                </button>
              </div>
            ) : (
              <div className="space-y-2.5 pt-1">
                <button
                  disabled={!selectedAddress || items.length === 0 || submitting}
                  onClick={handleOrderSubmit}
                  className={`w-full py-4 rounded-full font-bold text-xs uppercase tracking-wider text-white shadow-xl transition-all hover:brightness-105 active:scale-95 disabled:opacity-50 cursor-pointer luxury-card-hover ${
                    store === "jewellery" ? "gold-jewellery-btn" : "gold-btn"
                  }`}
                  style={{
                    background:
                      paymentMethod === "ONLINE_GATEWAY"
                        ? "linear-gradient(135deg, #0C3B2E 0%, #175443 100%)"
                        : "linear-gradient(135deg, #141416 0%, #25262B 100%)",
                    border: "1px solid rgba(197, 155, 39, 0.4)",
                  }}
                >
                  {submitting ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Connecting Payment Gateway…
                    </span>
                  ) : paymentMethod === "ONLINE_GATEWAY" ? (
                    `⚡ Pay ${formatINR(total)} Securely Online →`
                  ) : paymentMethod === "MANUAL_UPI" ? (
                    "Proceed to UPI QR Scan →"
                  ) : (
                    "Place Order (Cash on Delivery) →"
                  )}
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setCheckoutStep("review")}
                  className="w-full py-2.5 rounded-full border border-[#E7DFD5] text-xs font-bold text-dim hover:text-[#141416] transition-colors cursor-pointer"
                >
                  ← Back to Review &amp; Address
                </button>
              </div>
            )}

            <div className="flex items-center justify-center gap-4 text-[10px] text-dim pt-1 font-semibold">
              <span>🛡️ 100% Buyer Protection</span>
              <span>•</span>
              <span>⚡ Instant Auto-Verification</span>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Size & Quantity Modal for Direct Buy Now */}
      {editModalOpen && editProductData && (
        <BuyNowSizeModal
          isOpen={editModalOpen}
          product={editProductData}
          initialColour={items[0]?.variant.colour}
          initialSize={items[0]?.variant.size}
          initialQuantity={directQuantity}
          confirmLabel="Update Size & Quantity →"
          onClose={() => setEditModalOpen(false)}
          onConfirm={handleConfirmEditVariant}
        />
      )}

      {/* Luxury Secure Gateway Loading Overlay */}
      {paymentLoadingStage && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-neutral-900 rounded-3xl p-8 max-w-sm w-full text-center space-y-4 shadow-2xl border border-[#E7DFD5] animate-in zoom-in-95 duration-200">
            <div className="relative w-14 h-14 mx-auto flex items-center justify-center">
              <div
                className="w-14 h-14 border-3 rounded-full animate-spin"
                style={{
                  borderColor: store === "jewellery" ? "#C59B27" : "#0C3B2E",
                  borderTopColor: "transparent",
                }}
              />
              <span className="absolute text-lg">🔒</span>
            </div>

            <div className="space-y-1.5">
              <h3 className="font-display font-bold text-base text-[#141416] dark:text-white">
                {paymentLoadingStage === "VERIFYING"
                  ? "Verifying Payment & Invoicing…"
                  : "Connecting Secure Gateway…"}
              </h3>
              <p className="text-xs text-[#787C87] leading-relaxed">
                {paymentLoadingStage === "VERIFYING"
                  ? "Payment received! Auto-confirming your order and preparing your tax invoice. Please do not refresh."
                  : "Please wait a moment while we initialize your encrypted Razorpay checkout session…"}
              </p>
            </div>

            <div className="pt-2 flex items-center justify-center gap-2 text-[10px] text-emerald-800 dark:text-emerald-300 font-semibold bg-emerald-50 dark:bg-emerald-950/40 py-2 px-4 rounded-full border border-emerald-200 dark:border-emerald-800">
              <span>🛡️ 256-Bit SSL Encrypted Handshake</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Input({
  label,
  value,
  onChange,
  required,
  className,
}: {
  label: string;
  value?: string;
  onChange: (v: string) => void;
  required?: boolean;
  className?: string;
}) {
  return (
    <label className={`block text-xs ${className ?? ""}`}>
      <span className="font-bold text-dim uppercase">{label}</span>
      <input
        required={required}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full px-3.5 py-2 rounded-xl border text-xs outline-none focus:border-primary bg-white border-[#E7DFD5]"
      />
    </label>
  );
}
