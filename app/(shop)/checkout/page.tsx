"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { formatINR, discountPercent } from "@/lib/format";
import { normalizeImageUrl } from "@/lib/utils/imageUrl";
import { useToast } from "@/components/providers/ToastProvider";
import { trackInitiateCheckout, trackPurchase } from "@/lib/pixel";
import {
  pushWithBrandLogo,
  replaceWithBrandLogo,
  triggerBrandLogoTransition,
} from "@/lib/utils/navigateWithLogo";
import type { BuyNowProductInfo, BuyNowVariant } from "@/components/products/BuyNowSizeModal";
import type { JewelleryPricingBreakdown } from "@/lib/jewellery/pricing";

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
    pricingBreakdown?: JewelleryPricingBreakdown;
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

type ActiveCouponOffer = {
  id: string;
  code: string;
  description?: string | null;
  discountType: string;
  discountValue: number;
  minOrderAmount: number;
};

type PaymentTileOption = "UPI_INSTANT" | "CARDS" | "NETBANKING_WALLET" | "MANUAL_UPI" | "COD";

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
  const [activeCoupons, setActiveCoupons] = useState<ActiveCouponOffer[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<{
    id: string;
    code: string;
    description?: string | null;
    discountAmount: number;
  } | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  // Payment method state — Flipkart/Meesho style options mapped to existing backend methods
  const [paymentTile, setPaymentTile] = useState<PaymentTileOption>("UPI_INSTANT");
  const [paymentMethod, setPaymentMethod] = useState<"ONLINE_GATEWAY" | "MANUAL_UPI" | "COD">("ONLINE_GATEWAY");
  const [customerNotes, setCustomerNotes] = useState("");

  function selectPaymentTile(tile: PaymentTileOption) {
    setPaymentTile(tile);
    if (tile === "MANUAL_UPI") {
      setPaymentMethod("MANUAL_UPI");
    } else if (tile === "COD") {
      setPaymentMethod("COD");
    } else {
      setPaymentMethod("ONLINE_GATEWAY");
    }
  }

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

  const loadAll = useCallback(async (overrideVariantId?: string | null, overrideQty?: number, storeOverride?: "garments" | "jewellery") => {
    const activeStore = storeOverride ?? getActiveStore();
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

      const [addrRes, cartRes, payRes, couponsRes] = await Promise.all([
        fetch("/api/addresses"),
        fetch(cartUrl),
        fetch("/api/admin/settings/payment").catch(() => null),
        fetch("/api/coupons/active").catch(() => null),
      ]);
      if (addrRes.status === 401) {
        const nextUrl = window.location.pathname + window.location.search;
        replaceWithBrandLogo(router, `/login?next=${encodeURIComponent(nextUrl)}`, activeStore);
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
            setPaymentTile((prev) => (prev === "MANUAL_UPI" ? "UPI_INSTANT" : prev));
          }
          if (payData.settings.codEnabled === false) {
            setPaymentMethod((prev) => (prev === "COD" ? "ONLINE_GATEWAY" : prev));
            setPaymentTile((prev) => (prev === "COD" ? "UPI_INSTANT" : prev));
          }
        }
      }

      if (couponsRes && couponsRes.ok) {
        const cData = await couponsRes.json().catch(() => null);
        if (Array.isArray(cData?.coupons)) {
          setActiveCoupons(cData.coupons.slice(0, 3));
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

  useEffect(() => {
    const handleStoreSwitched = (e: Event) => {
      const customEvent = e as CustomEvent<{ store?: "garments" | "jewellery" }>;
      const nextStore = customEvent.detail?.store;
      if ((nextStore === "jewellery" || nextStore === "garments") && !isDirectBuy) {
        setAppliedCoupon(null);
        setCouponInput("");
        loadAll(undefined, undefined, nextStore);
      }
    };
    window.addEventListener("store-switched", handleStoreSwitched);
    return () => window.removeEventListener("store-switched", handleStoreSwitched);
  }, [loadAll, isDirectBuy]);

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
  const totalUnits = items.reduce((acc, i) => acc + i.quantity, 0);

  const jewelleryTotals = items.reduce(
    (acc, i) => {
      const b = i.variant.pricingBreakdown;
      if (!b) return acc;
      acc.hasAnyBreakup = true;
      acc.metalValue += (b.metalValue || 0) * i.quantity;
      acc.makingCharges += (b.makingChargeAmount || 0) * i.quantity;
      acc.stoneCharges += (b.stoneChargeAmount || 0) * i.quantity;
      acc.gstAmount += (b.gstAmount || 0) * i.quantity;
      if (b.isLiveRatePriced) acc.hasLiveMetal = true;
      return acc;
    },
    { metalValue: 0, makingCharges: 0, stoneCharges: 0, gstAmount: 0, hasAnyBreakup: false, hasLiveMetal: false }
  );

  const hasTrackedCheckout = useRef(false);
  useEffect(() => {
    if (hasTrackedCheckout.current || items.length === 0) return;
    hasTrackedCheckout.current = true;
    trackInitiateCheckout({
      contentIds: items.map((i) => i.product.id || i.variant.id || i.id),
      numItems: totalUnits,
      value: subtotal,
    });
  }, [items, totalUnits, subtotal]);

  const activeAddressObj = addresses?.find((a) => a.id === selectedAddress) || null;

  async function applyCouponCode(codeToApply: string) {
    if (!codeToApply.trim()) return;
    setValidatingCoupon(true);
    setError(null);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: codeToApply.trim(), subtotal, store }),
      });

      const data = await res.json();
      if (res.ok && data.valid) {
        setAppliedCoupon(data.coupon);
        setCouponInput(data.coupon.code);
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

  async function handleApplyCoupon(e: React.FormEvent) {
    e.preventDefault();
    await applyCouponCode(couponInput);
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
    triggerBrandLogoTransition({ targetStore: store, autoComplete: true });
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

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setError(
          res.status === 400 && data?.code === "OUT_OF_STOCK"
            ? data.error
            : "Online payment is temporarily unavailable right now. Please try another method or switch to Cash on Delivery."
        );
        setSubmitting(false);
        setPaymentLoadingStage(null);
        return;
      }

      const RazorpayWindow = (window as unknown as { Razorpay: any }).Razorpay;
      if (!sdkLoaded || !RazorpayWindow) {
        setError("Checkout authorization took slightly longer than usual. Please retry or choose Cash on Delivery.");
        setSubmitting(false);
        setPaymentLoadingStage(null);
        return;
      }

      // 2. Open official Razorpay modal
      const options = {
        key: data.keyId,
        amount: data.amount,
        currency: data.currency || "INR",
        name: store === "jewellery" ? "JYOMERA Jewellery" : "JYOMERA",
        description: `Order #${data.orderNumber}`,
        image: "/jyomera-icon-512.png",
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
          preferredChannel: paymentTile,
        },
        theme: {
          color: store === "jewellery" ? "#C59B27" : "#111D32",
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

            const verifyData = await verifyRes.json().catch(() => null);
            const storeQs = store === "jewellery" ? "?store=jewellery" : "";

            if (verifyRes.ok && verifyData?.success) {
              trackPurchase({
                orderId: data.orderId,
                contentIds: items.map((i) => i.product.id || i.variant.id || i.id),
                numItems: totalUnits,
                value: total,
              });
              window.dispatchEvent(new CustomEvent("cart-updated"));
              setPaymentLoadingStage(null);
              success(
                "Order Confirmed! 🎉",
                `Order #${data.orderNumber} placed & confirmed successfully.`
              );
              pushWithBrandLogo(router, `/account/orders/${data.orderId}${storeQs}`, store);
            } else {
              setPaymentLoadingStage(null);
              toastError(
                "Verification in Progress",
                "Your payment was received and is being confirmed shortly."
              );
              pushWithBrandLogo(router, `/checkout/${data.orderId}/payment${storeQs}`, store);
            }
          } catch {
            const storeQs = store === "jewellery" ? "?store=jewellery" : "";
            setPaymentLoadingStage(null);
            toastError("Payment Recorded", "Payment completed. Confirming order status...");
            pushWithBrandLogo(router, `/checkout/${data.orderId}/payment${storeQs}`, store);
          }
        },
      };

      const razorpayInstance = new RazorpayWindow(options);
      razorpayInstance.on("payment.failed", function () {
        setSubmitting(false);
        setPaymentLoadingStage(null);
        setError(
          "Online payment could not be completed right now. Please try another UPI app/card or select Cash on Delivery."
        );
      });

      setPaymentLoadingStage(null);
      razorpayInstance.open();
    } catch {
      setError("Network issue while connecting to checkout. Please try again or use Cash on Delivery.");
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

      const storeQs = store === "jewellery" ? "?store=jewellery" : "";
      if (paymentMethod === "MANUAL_UPI") {
        pushWithBrandLogo(router, `/checkout/${data.order.id}/payment${storeQs}`, store);
      } else {
        trackPurchase({
          orderId: data.order.id,
          contentIds: items.map((i) => i.product.id || i.variant.id || i.id),
          numItems: totalUnits,
          value: Number(data.order.total ?? total),
        });
        success(
          "Order Confirmed! 🚚",
          `Order #${data.order.orderNumber} placed successfully.`
        );
        pushWithBrandLogo(router, `/account/orders/${data.order.id}${storeQs}`, store);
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

  function getPrimaryPayCtaLabel() {
    if (paymentTile === "UPI_INSTANT") return `⚡ Pay ${formatINR(total)} via UPI Apps →`;
    if (paymentTile === "CARDS") return `💳 Pay ${formatINR(total)} via Card →`;
    if (paymentTile === "NETBANKING_WALLET") return `🏛️ Pay ${formatINR(total)} via NetBanking →`;
    if (paymentTile === "MANUAL_UPI") return `📲 Continue to UPI QR (${formatINR(total)}) →`;
    return `🚚 Confirm Order · Pay ${formatINR(total)} on Delivery →`;
  }

  if (!addresses) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-24 text-center space-y-3">
        <div className="w-8 h-8 border-2 border-fc-accent border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs font-bold uppercase tracking-widest text-dim">Preparing Secure Checkout…</p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <h1 className="font-display text-2xl font-bold">Your {store === "jewellery" ? "Jewellery" : "Garments"} cart is empty</h1>
        <p className="text-xs text-dim mt-2">Add items to your boutique cart before proceeding to checkout.</p>
        <button
          onClick={() => pushWithBrandLogo(router, store === "jewellery" ? "/jewellery" : "/garments", store)}
          className="mt-6 px-6 py-3 rounded-full text-xs font-bold uppercase tracking-wider text-white cursor-pointer"
          style={{ backgroundColor: store === "jewellery" ? "#C59B27" : "var(--fc-primary)" }}
        >
          Explore {store === "jewellery" ? "Jewellery Boutique" : "Garments Boutique"} →
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-28 lg:pb-12">
      {/* Header + 2-Step Guided Stepper */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-fc-border">
        <div className="flex items-center gap-3">
          <div className="relative h-9 w-9 rounded-xl bg-[#0F3D3E] p-1.5 overflow-hidden">
            <Image
              src="/jyomera-monogram.svg"
              alt="JYOMERA Logo"
              fill
              sizes="36px"
              className="object-contain p-1.5"
            />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-fc-text">Secure Checkout</h1>
            <p className="text-[11px] text-fc-accent font-semibold">Official JYOMERA Storefront</p>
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
                  ? "bg-fc-primary text-white border-fc-primary shadow-sm"
                  : "bg-emerald-600 text-white border-emerald-600"
              }`}
            >
              {checkoutStep === "payment" ? "✓" : "1"}
            </span>
            <span
              className={`text-xs font-bold ${
                checkoutStep === "review" ? "text-fc-text" : "text-emerald-700"
              }`}
            >
              Review &amp; Address
            </span>
          </button>

          <div
            className={`w-10 sm:w-14 h-0.5 rounded-full transition-colors ${
              checkoutStep === "payment" ? "bg-emerald-600" : "bg-fc-border"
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
                  ? "bg-fc-primary text-white border-fc-primary shadow-sm"
                  : "bg-white text-fc-text-dim border-fc-border"
              }`}
            >
              2
            </span>
            <span
              className={`text-xs font-bold ${
                checkoutStep === "payment" ? "text-fc-text" : "text-fc-text-dim"
              }`}
            >
              Payment
            </span>
          </button>
        </nav>
      </div>

      <div className="mt-7 grid grid-cols-1 gap-7 lg:grid-cols-[1fr_380px]">
        {/* LEFT COLUMN */}
        <div className="space-y-5 animate-luxury-up">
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
                        ? "bg-fc-badge-bg text-fc-badge-fg border-fc-accent/40"
                        : "bg-fc-accent/10 text-[#0C3B2E] border-[#0C3B2E]/20"
                    }`}
                  >
                    {isDirectBuy ? "⚡ Direct Buy Now" : `🛍️ ${items.length} ${items.length === 1 ? "Item" : "Items"}`}
                  </span>
                </div>

                <div className="divide-y space-y-4" style={{ borderColor: "var(--fc-border)" }}>
                  {items.map((item) => {
                    const img = item.product.images?.[0]?.imageUrl
                      ? normalizeImageUrl(item.product.images[0].imageUrl)
                      : "/jyomera-monogram.svg";
                    const unitPrice = Number(item.variant.price);
                    const compareAt = item.variant.compareAtPrice
                      ? Number(item.variant.compareAtPrice)
                      : null;
                    const pct = discountPercent(unitPrice, compareAt);

                    return (
                      <div key={item.id} className="pt-4 first:pt-0 flex items-start gap-4">
                        <div className="relative h-24 w-20 rounded-xl overflow-hidden bg-fc-bg-subtle border border-fc-border shrink-0">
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
                              <h3 className="font-bold text-sm text-fc-text truncate">
                                {item.product.name}
                              </h3>
                              {item.product.brand && (
                                <p className="text-[11px] text-dim">
                                  Sold by: <span className="font-semibold text-fc-text">{item.product.brand}</span>
                                </p>
                              )}
                            </div>

                            {isDirectBuy && (
                              <button
                                type="button"
                                disabled={loadingEditProduct}
                                onClick={() => handleOpenEditSize(item)}
                                className="shrink-0 text-xs font-extrabold uppercase tracking-wider text-fc-accent hover:text-fc-badge-fg hover:underline cursor-pointer"
                              >
                                {loadingEditProduct ? "Loading…" : "EDIT"}
                              </button>
                            )}
                          </div>

                          <div className="flex items-baseline gap-2">
                            <span className="font-mono text-base font-black text-fc-text">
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
                            <span className="px-2.5 py-0.5 rounded-lg bg-fc-bg border border-fc-border font-semibold">
                              Colour: <strong>{item.variant.colour}</strong>
                            </span>
                            <span className="px-2.5 py-0.5 rounded-lg bg-fc-bg border border-fc-border font-semibold">
                              Size: <strong>{item.variant.size}</strong>
                            </span>
                            <span className="px-2.5 py-0.5 rounded-lg bg-fc-bg border border-fc-border font-semibold">
                              Qty: <strong>{item.quantity}</strong>
                            </span>
                            {item.variant.pricingBreakdown?.purityLabel && (
                              <span className="px-2.5 py-0.5 rounded-lg bg-amber-50 border border-amber-200 font-bold text-amber-900">
                                Purity: {item.variant.pricingBreakdown.purityLabel}
                              </span>
                            )}
                            {item.variant.pricingBreakdown?.huid && (
                              <span className="px-2.5 py-0.5 rounded-lg bg-fc-bg border border-fc-border font-mono font-semibold text-fc-text">
                                HUID: {item.variant.pricingBreakdown.huid}
                              </span>
                            )}
                          </div>

                          {store === "jewellery" &&
                            item.variant.pricingBreakdown &&
                            (item.variant.pricingBreakdown.isLiveRatePriced ||
                              item.variant.pricingBreakdown.netWeightGm != null ||
                              item.variant.pricingBreakdown.makingChargePercent != null ||
                              item.variant.pricingBreakdown.stoneChargeAmount > 0) && (
                              <div className="mt-2 rounded-xl border border-fc-border/80 bg-fc-bg/70 px-3 py-2 text-[11px] space-y-1">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-fc-text-dim">
                                  <span className="font-bold uppercase tracking-wider text-[9.5px] text-fc-badge-fg">
                                    Price &amp; Weight Breakup
                                  </span>
                                  <span>
                                    {[
                                      item.variant.pricingBreakdown.grossWeightGm != null
                                        ? `Gross: ${item.variant.pricingBreakdown.grossWeightGm.toFixed(2)}g`
                                        : null,
                                      item.variant.pricingBreakdown.stoneWeightGm != null &&
                                      item.variant.pricingBreakdown.stoneWeightGm > 0
                                        ? `Stone: ${item.variant.pricingBreakdown.stoneWeightGm.toFixed(2)}g`
                                        : null,
                                      item.variant.pricingBreakdown.netWeightGm != null
                                        ? `Net Metal: ${item.variant.pricingBreakdown.netWeightGm.toFixed(2)}g`
                                        : null,
                                    ]
                                      .filter(Boolean)
                                      .join(" · ")}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-fc-text-muted font-medium">
                                  {item.variant.pricingBreakdown.isLiveRatePriced &&
                                    item.variant.pricingBreakdown.metalRatePerGram != null && (
                                      <span>
                                        Rate: {formatINR(item.variant.pricingBreakdown.metalRatePerGram)}/g · Metal:{" "}
                                        <strong className="text-fc-text">
                                          {formatINR(item.variant.pricingBreakdown.metalValue * item.quantity)}
                                        </strong>
                                      </span>
                                    )}
                                  {item.variant.pricingBreakdown.makingChargeAmount > 0 && (
                                    <span>
                                      Making{" "}
                                      {item.variant.pricingBreakdown.makingChargePercent != null
                                        ? `(${item.variant.pricingBreakdown.makingChargePercent}%)`
                                        : ""}
                                      :{" "}
                                      <strong className="text-fc-text">
                                        {formatINR(item.variant.pricingBreakdown.makingChargeAmount * item.quantity)}
                                      </strong>
                                    </span>
                                  )}
                                  {item.variant.pricingBreakdown.stoneChargeAmount > 0 && (
                                    <span>
                                      Stone Charges:{" "}
                                      <strong className="text-fc-text">
                                        {formatINR(item.variant.pricingBreakdown.stoneChargeAmount * item.quantity)}
                                      </strong>
                                    </span>
                                  )}
                                  <span>
                                    GST ({item.variant.pricingBreakdown.gstRate}%):{" "}
                                    <strong className="text-fc-text">
                                      {formatINR(item.variant.pricingBreakdown.gstAmount * item.quantity)}
                                    </strong>
                                  </span>
                                </div>
                              </div>
                            )}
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
                      className="px-3.5 py-1.5 rounded-full border border-fc-accent text-xs font-bold text-fc-badge-fg bg-fc-badge-bg hover:bg-fc-accent hover:text-white transition-colors cursor-pointer"
                    >
                      + Add New Address
                    </button>
                  )}
                </div>

                {/* List of Saved Addresses */}
                {addresses.length > 0 && (
                  <div className="space-y-3" style={{ accentColor: "var(--fc-primary)" }}>
                    {addresses.map((a) => {
                      const isSel = selectedAddress === a.id;
                      return (
                        <label
                          key={a.id}
                          className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-all ${
                            isSel
                              ? "border-fc-primary bg-fc-bg shadow-xs ring-2 ring-fc-accent/30"
                              : "border-fc-border bg-white opacity-85 hover:opacity-100 hover:border-fc-accent"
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
                            className="mt-1"
                          />
                          <div className="flex-1 text-xs space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-sm text-fc-text">{a.fullName}</span>
                              {a.isDefault && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-fc-badge-bg text-fc-badge-fg border border-fc-accent/30">
                                  Default
                                </span>
                              )}
                              {isSel && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  ✓ Delivering Here
                                </span>
                              )}
                            </div>
                            <p className="text-fc-text-muted leading-relaxed">
                              {a.addressLine1}
                              {a.addressLine2 ? `, ${a.addressLine2}` : ""}, {a.city}, {a.state} -{" "}
                              <strong>{a.pinCode}</strong>
                            </p>
                            {a.landmark && (
                              <p className="text-[11px] text-dim">Landmark: {a.landmark}</p>
                            )}
                            <p className="text-xs font-semibold text-fc-text">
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
                    className="mt-3 p-4 sm:p-5 rounded-2xl border border-fc-border bg-fc-bg grid grid-cols-1 sm:grid-cols-2 gap-3"
                  >
                    <div className="sm:col-span-2 flex items-center justify-between pb-1">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-fc-text">
                        Enter New Delivery Address
                      </h3>
                      {addresses.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowForm(false)}
                          className="text-xs text-dim hover:text-fc-text cursor-pointer"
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
                        className="px-5 py-2.5 rounded-full text-xs font-bold uppercase text-white bg-fc-primary hover:bg-fc-accent transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {savingAddress ? "Saving Address…" : "Save & Use This Address"}
                      </button>
                      {addresses.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowForm(false)}
                          className="px-4 py-2.5 rounded-full border border-fc-border text-xs font-semibold text-dim hover:text-fc-text cursor-pointer"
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
            /* STEP 2: FLIPKART / MEESHO-STYLE PREMIUM PAYMENT INTERFACE */
            <>
              {/* Compact Address & Item Summary Bar */}
              <div className="rounded-2xl border border-fc-border bg-white p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="h-9 w-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center text-sm shrink-0">
                    📍
                  </div>
                  <div className="text-xs space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-fc-text">{activeAddressObj?.fullName}</span>
                      <span className="text-fc-text-dim">· {activeAddressObj?.mobileNumber}</span>
                    </div>
                    <p className="text-fc-text-muted truncate">
                      {activeAddressObj?.addressLine1}
                      {activeAddressObj?.addressLine2 ? `, ${activeAddressObj.addressLine2}` : ""},{" "}
                      {activeAddressObj?.city}, {activeAddressObj?.state} - {activeAddressObj?.pinCode}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCheckoutStep("review")}
                  className="shrink-0 px-3.5 py-1.5 rounded-full border border-fc-border text-[11px] font-extrabold uppercase tracking-wider text-fc-badge-fg bg-fc-bg hover:border-fc-accent transition-colors cursor-pointer"
                >
                  Change Address / Size
                </button>
              </div>

              {/* Trust & Instant Savings Offer Strip */}
              <div className="rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-[#F4FBF7] to-fc-badge-bg px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 font-bold text-emerald-900">
                  <span className="text-base">🛡️</span>
                  <span>100% Safe Payments · Instant Order Confirmation</span>
                </div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white text-emerald-800 border border-emerald-200">
                  0% Extra Fee on UPI
                </span>
              </div>

              {/* Unified Payment Options List (Flipkart / Meesho Style) */}
              <section
                aria-label="Payment Methods"
                className="rounded-2xl border border-fc-border bg-white shadow-sm overflow-hidden"
                style={{ accentColor: "var(--fc-accent)" }}
              >
                <div className="px-5 py-4 border-b border-fc-border bg-fc-bg/70 flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-lg font-bold text-fc-text">Choose Payment Mode</h2>
                    <p className="text-[11px] text-fc-text-dim">Select how you&apos;d like to pay for your {totalUnits} {totalUnits === 1 ? "item" : "items"}</p>
                  </div>
                  <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                    🔒 SSL Secured
                  </span>
                </div>

                <div className="divide-y divide-fc-border">
                  {/* 1. UPI Apps (Fastest / Recommended — Razorpay) */}
                  <div
                    className={`transition-colors ${
                      paymentTile === "UPI_INSTANT" ? "bg-[#F4FBF7]/60" : "hover:bg-fc-bg/50"
                    }`}
                  >
                    <label className="flex items-start gap-3.5 p-4 sm:p-5 cursor-pointer">
                      <input
                        type="radio"
                        name="paymentTile"
                        checked={paymentTile === "UPI_INSTANT"}
                        onChange={() => selectPaymentTile("UPI_INSTANT")}
                        className="mt-1 h-4 w-4"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="h-8 w-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center text-base font-bold">
                              ⚡
                            </span>
                            <div>
                              <span className="font-bold text-sm text-fc-text flex items-center gap-2">
                                UPI (Google Pay, PhonePe, Paytm)
                              </span>
                              <span className="text-[11px] text-fc-text-dim block">
                                Pay directly from any UPI app · Instant verification
                              </span>
                            </div>
                          </div>
                          <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-emerald-600 text-white">
                            Fastest
                          </span>
                        </div>

                        {paymentTile === "UPI_INSTANT" && (
                          <div className="mt-4 pt-3.5 border-t border-emerald-200/70 space-y-3 animate-in fade-in duration-200">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              {[
                                { label: "Google Pay", badge: "GPay", color: "text-blue-700 bg-blue-50 border-blue-200" },
                                { label: "PhonePe", badge: "Pe", color: "text-purple-700 bg-purple-50 border-purple-200" },
                                { label: "Paytm UPI", badge: "Paytm", color: "text-sky-700 bg-sky-50 border-sky-200" },
                                { label: "BHIM / Any UPI", badge: "UPI", color: "text-emerald-700 bg-emerald-50 border-emerald-200" },
                              ].map((app) => (
                                <div
                                  key={app.label}
                                  className="flex items-center gap-2 p-2 rounded-xl bg-white border border-fc-border shadow-2xs"
                                >
                                  <span
                                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-black border ${app.color}`}
                                  >
                                    {app.badge}
                                  </span>
                                  <span className="text-[11px] font-bold text-fc-text truncate">
                                    {app.label}
                                  </span>
                                </div>
                              ))}
                            </div>

                            <button
                              type="button"
                              disabled={submitting}
                              onClick={(e) => {
                                e.preventDefault();
                                handleRazorpayPayment();
                              }}
                              className="w-full sm:w-auto px-6 py-3 rounded-full text-xs font-extrabold uppercase tracking-wider text-white bg-fc-accent hover:bg-fc-accent-hover shadow-md transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                            >
                              {submitting ? "Connecting UPI…" : `Pay ${formatINR(total)} via UPI Now →`}
                            </button>
                          </div>
                        )}
                      </div>
                    </label>
                  </div>

                  {/* 2. Credit / Debit / ATM Cards (Razorpay) */}
                  <div
                    className={`transition-colors ${
                      paymentTile === "CARDS" ? "bg-fc-bg" : "hover:bg-fc-bg/50"
                    }`}
                  >
                    <label className="flex items-start gap-3.5 p-4 sm:p-5 cursor-pointer">
                      <input
                        type="radio"
                        name="paymentTile"
                        checked={paymentTile === "CARDS"}
                        onChange={() => selectPaymentTile("CARDS")}
                        className="mt-1 h-4 w-4"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="h-8 w-8 rounded-xl bg-fc-badge-bg text-fc-badge-fg flex items-center justify-center text-base">
                              💳
                            </span>
                            <div>
                              <span className="font-bold text-sm text-fc-text">
                                Credit / Debit / ATM Card
                              </span>
                              <span className="text-[11px] text-fc-text-dim block">
                                Visa, Mastercard, RuPay &amp; Amex supported
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 text-[9px] font-black uppercase text-fc-text-muted">
                            <span className="px-1.5 py-0.5 rounded border border-fc-border bg-white">VISA</span>
                            <span className="px-1.5 py-0.5 rounded border border-fc-border bg-white">MC</span>
                            <span className="px-1.5 py-0.5 rounded border border-fc-border bg-white">RuPay</span>
                          </div>
                        </div>

                        {paymentTile === "CARDS" && (
                          <div className="mt-4 pt-3.5 border-t border-fc-border space-y-3 animate-in fade-in duration-200">
                            <p className="text-xs text-fc-text-muted">
                              Enter card details securely in the encrypted Razorpay checkout window with instant OTP verification.
                            </p>
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={(e) => {
                                e.preventDefault();
                                handleRazorpayPayment();
                              }}
                              className="w-full sm:w-auto px-6 py-3 rounded-full text-xs font-extrabold uppercase tracking-wider text-white bg-fc-primary hover:bg-fc-accent shadow-md transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                            >
                              {submitting ? "Opening Card Gateway…" : `Pay ${formatINR(total)} with Card →`}
                            </button>
                          </div>
                        )}
                      </div>
                    </label>
                  </div>

                  {/* 3. Net Banking & Digital Wallets (Razorpay) */}
                  <div
                    className={`transition-colors ${
                      paymentTile === "NETBANKING_WALLET" ? "bg-fc-bg" : "hover:bg-fc-bg/50"
                    }`}
                  >
                    <label className="flex items-start gap-3.5 p-4 sm:p-5 cursor-pointer">
                      <input
                        type="radio"
                        name="paymentTile"
                        checked={paymentTile === "NETBANKING_WALLET"}
                        onChange={() => selectPaymentTile("NETBANKING_WALLET")}
                        className="mt-1 h-4 w-4"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="h-8 w-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center text-base">
                            🏛️
                          </span>
                          <div>
                            <span className="font-bold text-sm text-fc-text">
                              Net Banking &amp; Wallets
                            </span>
                            <span className="text-[11px] text-fc-text-dim block">
                              50+ Major Indian Banks (SBI, HDFC, ICICI, Axis) &amp; Wallets
                            </span>
                          </div>
                        </div>

                        {paymentTile === "NETBANKING_WALLET" && (
                          <div className="mt-4 pt-3.5 border-t border-fc-border space-y-3 animate-in fade-in duration-200">
                            <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                              {["SBI", "HDFC Bank", "ICICI", "Axis Bank", "Kotak", "Mobikwik / Wallets"].map((bank) => (
                                <span
                                  key={bank}
                                  className="px-2.5 py-1 rounded-lg bg-white border border-fc-border text-fc-text"
                                >
                                  {bank}
                                </span>
                              ))}
                            </div>
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={(e) => {
                                e.preventDefault();
                                handleRazorpayPayment();
                              }}
                              className="w-full sm:w-auto px-6 py-3 rounded-full text-xs font-extrabold uppercase tracking-wider text-white bg-fc-primary hover:bg-fc-accent shadow-md transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                            >
                              {submitting ? "Connecting Bank…" : `Continue to NetBanking (${formatINR(total)}) →`}
                            </button>
                          </div>
                        )}
                      </div>
                    </label>
                  </div>

                  {/* 4. Manual UPI QR Scan & Pay */}
                  {paymentSettings?.manualUpiEnabled !== false && (
                    <div
                      className={`transition-colors ${
                        paymentTile === "MANUAL_UPI" ? "bg-fc-badge-bg/40" : "hover:bg-fc-bg/50"
                      }`}
                    >
                      <label className="flex items-start gap-3.5 p-4 sm:p-5 cursor-pointer">
                        <input
                          type="radio"
                          name="paymentTile"
                          checked={paymentTile === "MANUAL_UPI"}
                          onChange={() => selectPaymentTile("MANUAL_UPI")}
                          className="mt-1 h-4 w-4"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="h-8 w-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center text-base">
                                📲
                              </span>
                              <div>
                                <span className="font-bold text-sm text-fc-text">
                                  Scan Store UPI QR &amp; Upload Receipt
                                </span>
                                <span className="text-[11px] text-fc-text-dim block">
                                  Direct transfer to JYOMERA UPI · Zero convenience fee
                                </span>
                              </div>
                            </div>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-fc-badge-bg text-fc-badge-fg border border-fc-accent/30">
                              0% Fee
                            </span>
                          </div>

                          {paymentTile === "MANUAL_UPI" && (
                            <div className="mt-4 pt-3.5 border-t border-fc-border space-y-3 animate-in fade-in duration-200">
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                                <div className="p-2.5 rounded-xl bg-white border border-fc-border">
                                  <strong className="text-fc-badge-fg block">1. Scan &amp; Pay</strong>
                                  <span className="text-fc-text-dim">Pay exact amount on next screen</span>
                                </div>
                                <div className="p-2.5 rounded-xl bg-white border border-fc-border">
                                  <strong className="text-fc-badge-fg block">2. Upload Screenshot</strong>
                                  <span className="text-fc-text-dim">Attach receipt or UTR ref</span>
                                </div>
                                <div className="p-2.5 rounded-xl bg-white border border-fc-border">
                                  <strong className="text-fc-badge-fg block">3. Priority Dispatch</strong>
                                  <span className="text-fc-text-dim">Confirmed by boutique staff</span>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={(e) => {
                                  e.preventDefault();
                                  placeStandardOrder();
                                }}
                                className="w-full sm:w-auto px-6 py-3 rounded-full text-xs font-extrabold uppercase tracking-wider text-white bg-fc-primary hover:bg-fc-accent shadow-md transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                              >
                                {submitting ? "Generating QR…" : `Proceed to Store QR (${formatINR(total)}) →`}
                              </button>
                            </div>
                          )}
                        </div>
                      </label>
                    </div>
                  )}

                  {/* 5. Cash on Delivery (COD) */}
                  {paymentSettings?.codEnabled !== false && (
                    <div
                      className={`transition-colors ${
                        paymentTile === "COD" ? "bg-fc-bg" : "hover:bg-fc-bg/50"
                      }`}
                    >
                      <label className="flex items-start gap-3.5 p-4 sm:p-5 cursor-pointer">
                        <input
                          type="radio"
                          name="paymentTile"
                          checked={paymentTile === "COD"}
                          onChange={() => selectPaymentTile("COD")}
                          className="mt-1 h-4 w-4"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="h-8 w-8 rounded-xl bg-fc-bg border border-fc-border text-fc-text flex items-center justify-center text-base">
                                🚚
                              </span>
                              <div>
                                <span className="font-bold text-sm text-fc-text">
                                  Cash on Delivery (Cash / UPI)
                                </span>
                                <span className="text-[11px] text-fc-text-dim block">
                                  Pay when your parcel arrives at your doorstep
                                </span>
                              </div>
                            </div>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                              {paymentSettings?.codFee && Number(paymentSettings.codFee) > 0
                                ? `+${formatINR(paymentSettings.codFee)} Fee`
                                : "No Extra Fee"}
                            </span>
                          </div>

                          {paymentTile === "COD" && (
                            <div className="mt-4 pt-3.5 border-t border-fc-border space-y-3 animate-in fade-in duration-200">
                              <p className="text-xs text-fc-text-muted">
                                🛡️ <strong>Doorstep Convenience:</strong> Pay in cash or scan the delivery executive&apos;s UPI QR on arrival.
                              </p>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={(e) => {
                                  e.preventDefault();
                                  placeStandardOrder();
                                }}
                                className="w-full sm:w-auto px-6 py-3 rounded-full text-xs font-extrabold uppercase tracking-wider text-white bg-fc-primary hover:bg-fc-accent shadow-md transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                              >
                                {submitting ? "Placing Order…" : `Place COD Order (${formatINR(total)}) →`}
                              </button>
                            </div>
                          )}
                        </div>
                      </label>
                    </div>
                  )}
                </div>

                {/* Collapsible Delivery Instructions */}
                <details className="border-t border-fc-border bg-fc-bg/40">
                  <summary className="px-5 py-3.5 text-xs font-bold text-fc-text-muted hover:text-fc-text cursor-pointer list-none flex items-center justify-between">
                    <span>📝 Add Delivery Instructions / Gift Note (Optional)</span>
                    <span className="text-[11px] text-fc-accent">+ Expand</span>
                  </summary>
                  <div className="px-5 pb-4">
                    <textarea
                      rows={2}
                      value={customerNotes}
                      onChange={(e) => setCustomerNotes(e.target.value)}
                      placeholder="e.g. Please call before delivery, leave with security, or include gift wrap note."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-fc-border bg-white text-xs outline-none focus:border-fc-primary"
                    />
                  </div>
                </details>
              </section>
            </>
          )}
        </div>

        {/* RIGHT COLUMN: Coupon & Price Details */}
        <div className="space-y-5 animate-luxury-up" style={{ animationDelay: "120ms" }}>
          {/* Compact Item Peek on Step 2 so shopper sees what they're paying for */}
          {checkoutStep === "payment" && items.length > 0 && (
            <div className="p-4 rounded-2xl border border-fc-border bg-white shadow-2xs flex items-center gap-3">
              <div className="relative h-14 w-12 rounded-xl overflow-hidden bg-fc-bg-subtle border border-fc-border shrink-0">
                <Image
                  src={
                    items[0].product.images?.[0]?.imageUrl
                      ? normalizeImageUrl(items[0].product.images[0].imageUrl)
                      : "/jyomera-monogram.svg"
                  }
                  alt={items[0].product.name}
                  fill
                  sizes="48px"
                  className="object-cover"
                />
              </div>
              <div className="flex-1 min-w-0 text-xs">
                <p className="font-bold text-fc-text truncate">{items[0].product.name}</p>
                <p className="text-[11px] text-fc-text-dim">
                  {items.length > 1
                    ? `+ ${items.length - 1} more item(s)`
                    : `Size: ${items[0].variant.size} · Qty: ${items[0].quantity}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutStep("review")}
                className="text-[11px] font-extrabold text-fc-accent hover:underline shrink-0 cursor-pointer"
              >
                Review
              </button>
            </div>
          )}

          {/* Coupon Box with 1-Click Available Offers */}
          <div
            className="p-5 rounded-2xl border space-y-3 shadow-xs"
            style={{
              backgroundColor: "var(--fc-surface)",
              borderColor: "var(--fc-border)",
            }}
          >
            <p className="text-xs font-bold uppercase tracking-wider text-dim">🏷️ Coupons &amp; Offers</p>

            {appliedCoupon ? (
              <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs animate-fade-in">
                <div>
                  <p className="font-bold text-emerald-700 font-mono">
                    ✓ {appliedCoupon.code} Applied
                  </p>
                  <p className="text-[11px] text-dim">
                    Saved {formatINR(appliedCoupon.discountAmount)}! {appliedCoupon.description || ""}
                  </p>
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
              <>
                <form onSubmit={handleApplyCoupon} className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Enter coupon code"
                    className="flex-1 px-3 py-2 rounded-xl border text-xs font-mono font-bold uppercase outline-none focus:border-primary"
                    style={{
                      backgroundColor: "var(--fc-bg)",
                      borderColor: "var(--fc-border)",
                    }}
                  />
                  <button
                    type="submit"
                    disabled={validatingCoupon || !couponInput.trim()}
                    className="px-4 py-2 rounded-xl text-xs font-bold uppercase border hover:bg-black/5 transition-all disabled:opacity-50 active:scale-95 cursor-pointer"
                    style={{ borderColor: "var(--fc-border)" }}
                  >
                    {validatingCoupon ? "…" : "Apply"}
                  </button>
                </form>

                {activeCoupons.length > 0 && (
                  <div className="pt-1 space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-dim">
                      Tap an available offer:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {activeCoupons.map((c) => {
                        const eligible = subtotal >= c.minOrderAmount;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            disabled={!eligible || validatingCoupon}
                            onClick={() => applyCouponCode(c.code)}
                            title={
                              eligible
                                ? c.description || `Apply ${c.code}`
                                : `Min order ₹${c.minOrderAmount} required`
                            }
                            className={`px-2.5 py-1 rounded-lg border border-dashed text-[11px] font-mono font-bold transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                              eligible
                                ? "border-fc-accent bg-fc-badge-bg text-fc-badge-fg hover:bg-fc-accent hover:text-white"
                                : "border-fc-border bg-fc-bg text-dim"
                            }`}
                          >
                            {c.code} ·{" "}
                            {c.discountType === "PERCENTAGE"
                              ? `${c.discountValue}% OFF`
                              : `₹${c.discountValue} OFF`}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Price Details & Primary CTA Card */}
          <div
            className="p-6 rounded-2xl border space-y-4 shadow-sm lg:sticky lg:top-24"
            style={{
              backgroundColor: "var(--fc-surface)",
              borderColor: "var(--fc-border)",
            }}
          >
            <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: "var(--fc-border)" }}>
              <h3 className="font-display text-base font-bold text-fc-text dark:text-white">
                Price Details ({totalUnits} {totalUnits === 1 ? "Item" : "Items"})
              </h3>
            </div>

            <div className="space-y-2 text-xs">
              {store === "jewellery" && jewelleryTotals.hasLiveMetal ? (
                <>
                  <div className="flex justify-between text-dim">
                    <span>Precious Metal Value</span>
                    <span>{formatINR(jewelleryTotals.metalValue)}</span>
                  </div>
                  {jewelleryTotals.makingCharges > 0 && (
                    <div className="flex justify-between text-dim">
                      <span>Making Charges</span>
                      <span>{formatINR(jewelleryTotals.makingCharges)}</span>
                    </div>
                  )}
                  {jewelleryTotals.stoneCharges > 0 && (
                    <div className="flex justify-between text-dim">
                      <span>Stone / Setting Charges</span>
                      <span>{formatINR(jewelleryTotals.stoneCharges)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-dim">
                    <span>Jewellery GST (3%)</span>
                    <span>{formatINR(jewelleryTotals.gstAmount)}</span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between text-dim">
                  <span>Total Product Price</span>
                  <span>{formatINR(mrpTotal)}</span>
                </div>
              )}
              {productDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Total Discounts</span>
                  <span>- {formatINR(productDiscount)}</span>
                </div>
              )}
              {store === "jewellery" && !jewelleryTotals.hasLiveMetal && jewelleryTotals.gstAmount > 0 && (
                <div className="flex justify-between text-[11px] text-dim">
                  <span>Included Jewellery GST (3%)</span>
                  <span>{formatINR(jewelleryTotals.gstAmount)}</span>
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
                <span className={baseDeliveryCharge === 0 ? "text-emerald-700 font-bold" : ""}>
                  {baseDeliveryCharge === 0 ? "FREE" : formatINR(baseDeliveryCharge)}
                </span>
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
                🎉 Yay! Your total savings on this order: {formatINR(totalSavings)}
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
                    background: "linear-gradient(135deg, var(--fc-primary) 0%, var(--fc-primary-hover) 100%)",
                    border: "1px solid color-mix(in oklab, var(--fc-accent) 45%, transparent)",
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
                        ? "linear-gradient(135deg, var(--fc-accent) 0%, var(--fc-accent-hover) 100%)"
                        : "linear-gradient(135deg, var(--fc-primary) 0%, var(--fc-primary-hover) 100%)",
                    border: "1px solid color-mix(in oklab, var(--fc-accent) 45%, transparent)",
                  }}
                >
                  {submitting ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Connecting Payment Gateway…
                    </span>
                  ) : (
                    getPrimaryPayCtaLabel()
                  )}
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setCheckoutStep("review")}
                  className="w-full py-2.5 rounded-full border border-fc-border text-xs font-bold text-dim hover:text-fc-text transition-colors cursor-pointer"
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

      {/* Mobile Sticky Bottom Action Bar (Flipkart / Meesho Style) */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-fc-border px-4 py-3 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] flex items-center justify-between gap-3">
        <div>
          <p className="font-mono text-lg font-black text-fc-text leading-none">{formatINR(total)}</p>
          {totalSavings > 0 ? (
            <p className="text-[10px] font-bold text-emerald-700 mt-0.5">
              Saved {formatINR(totalSavings)}
            </p>
          ) : (
            <p className="text-[10px] text-dim mt-0.5">Inclusive of all taxes</p>
          )}
        </div>
        {checkoutStep === "review" ? (
          <button
            type="button"
            disabled={!selectedAddress || items.length === 0}
            onClick={handleContinueToPayment}
            className="px-6 py-3 rounded-full text-xs font-extrabold uppercase tracking-wider text-white bg-fc-primary shadow-md disabled:opacity-50 cursor-pointer"
          >
            Continue →
          </button>
        ) : (
          <button
            type="button"
            disabled={!selectedAddress || items.length === 0 || submitting}
            onClick={handleOrderSubmit}
            className="px-6 py-3 rounded-full text-xs font-extrabold uppercase tracking-wider text-white bg-fc-accent shadow-md disabled:opacity-50 cursor-pointer"
          >
            {submitting ? "Processing…" : `Pay ${formatINR(total)} →`}
          </button>
        )}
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

      {/* JYOMERA Private Checkout Transition Overlay */}
      {paymentLoadingStage && (
        <div className="fixed inset-0 z-[99999] bg-[#FAF7F2]/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-8 max-w-sm w-full text-center space-y-4 shadow-2xl border border-fc-border animate-in zoom-in-95 duration-200">
            <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
              <div
                className="absolute inset-0 border-2 rounded-full animate-spin"
                style={{
                  borderColor: store === "jewellery" ? "#C5A059" : "#111D32",
                  borderTopColor: "transparent",
                }}
              />
              <div
                className={`h-12 w-12 rounded-full flex items-center justify-center p-2.5 shadow-md ${
                  store === "jewellery" ? "bg-[#171B24]" : "bg-[#111D32]"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/jyomera-monogram.svg" alt="" className="w-full h-full object-contain" />
              </div>
            </div>

            <div className="space-y-1.5">
              <span
                className="block text-[10px] font-bold uppercase tracking-[0.28em] text-fc-accent"
              >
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
        className="mt-1 w-full px-3.5 py-2 rounded-xl border text-xs outline-none focus:border-primary bg-white border-fc-border"
      />
    </label>
  );
}
