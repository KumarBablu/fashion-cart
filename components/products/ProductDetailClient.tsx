"use client";

import { useMemo, useState, useEffect } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { formatINR, discountPercent } from "@/lib/format";
import { useToast } from "@/components/providers/ToastProvider";
import WhatsAppConciergeButton from "@/components/ui/WhatsAppConciergeButton";
import { deduplicateProductImages } from "@/lib/utils/imageUrl";
import { trackViewContent, trackAddToCart } from "@/lib/pixel";
import { pushWithBrandLogo, triggerBrandLogoTransition } from "@/lib/utils/navigateWithLogo";
import JewelleryDetailsSection from "./JewelleryDetailsSection";
import ShareProductButton from "./ShareProductButton";
import type { JewelleryPricingBreakdown } from "@/lib/jewellery/pricing";

const SizeGuideModal = dynamic(() => import("./SizeGuideModal"), { ssr: false });
const ProductReviews = dynamic(() => import("./ProductReviews"), { ssr: true });
const RecentlyViewed = dynamic(() => import("./RecentlyViewed"), { ssr: false });
const ProductImageLightbox = dynamic(() => import("./ProductImageLightbox"), { ssr: false });
const BuyNowSizeModal = dynamic(() => import("./BuyNowSizeModal"), { ssr: false });
import type { BuyNowVariant } from "./BuyNowSizeModal";

type Variant = {
  id: string;
  sku?: string | null;
  colour: string;
  size: string;
  price: number;
  compareAtPrice: number | null;
  stockQuantity: number;
  pricingBreakdown?: JewelleryPricingBreakdown;
};

type Product = {
  id: string;
  productId?: string | null;
  name: string;
  slug: string;
  description: string | null;
  fabric: string | null;
  material?: string | null;
  pattern?: string | null;
  fit?: string | null;
  occasion?: string | null;
  department?: string | null;
  subcategory?: string | null;
  categoryPath?: string | null;
  productType?: string | null;
  brand: string | null;
  availability?: string | null;
  currency?: string | null;
  sellerName?: string | null;
  sellerEmail?: string | null;
  averageRating?: number | null;
  totalReviews?: number | null;
  specifications: unknown;
  sizeChart: unknown;
  images: { id: string; imageUrl: string; altText: string | null; variantId: string | null }[];
  variants: Variant[];
};

export default function ProductDetailClient({
  product,
  isJewellery = false,
}: {
  product: Product;
  isJewellery?: boolean;
}) {
  const router = useRouter();
  const { success, error } = useToast();

  const specs = (product.specifications as Record<string, any>) || {};
  const isJewelleryItem = isJewellery || Boolean(specs.gem_type || specs.plating || specs.closure_type || product.fabric?.toLowerCase().includes("alloy") || product.fabric?.toLowerCase().includes("brass"));
  const colours = useMemo(() => Array.from(new Set(product.variants.map((v) => v.colour))), [product]);
  const [colour, setColour] = useState(colours[0] || "");
  const sizesForColour = useMemo(
    () => product.variants.filter((v) => v.colour === colour),
    [product, colour]
  );
  const [size, setSize] = useState(sizesForColour[0]?.size || "");
  const selected = product.variants.find((v) => v.colour === colour && v.size === size);

  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [buyNowModalOpen, setBuyNowModalOpen] = useState(false);
  const [buyNowLoading, setBuyNowLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [cartVariantIds, setCartVariantIds] = useState<string[]>([]);
  const [isHoverZooming, setIsHoverZooming] = useState(false);
  const [zoomCoords, setZoomCoords] = useState({ x: 50, y: 50 });
  const [showStickyBar, setShowStickyBar] = useState(false);

  useEffect(() => {
    if (!isJewelleryItem) return;
    const onScroll = () => {
      setShowStickyBar(window.scrollY > 420);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, [isJewelleryItem]);

  useEffect(() => {
    const store = isJewelleryItem ? "jewellery" : "garments";
    sessionStorage.setItem("fc_active_store", store);
    document.cookie = `fc_store=${store}; path=/; max-age=31536000; SameSite=Lax`;
    window.dispatchEvent(new CustomEvent("store-switched", { detail: { store } }));
  }, [isJewelleryItem]);

  useEffect(() => {
    const firstPrice = Number(product.variants[0]?.price || 0);
    trackViewContent({
      contentId: product.id,
      contentName: product.name,
      contentCategory: product.categoryPath || product.subcategory || (isJewelleryItem ? "Jewellery" : "Garments"),
      value: firstPrice,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id]);

  function handleImageHoverMove(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomCoords({ x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)) });
  }

  function refreshCartState() {
    fetch("/api/cart")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.cart?.items) {
          setCartVariantIds(data.cart.items.map((item: { variantId: string }) => item.variantId));
        } else {
          setCartVariantIds([]);
        }
      })
      .catch(() => {});
  }

  useEffect(() => {
    refreshCartState();
    const handleCartUpdate = () => refreshCartState();
    window.addEventListener("cart-updated", handleCartUpdate);
    return () => window.removeEventListener("cart-updated", handleCartUpdate);
  }, []);

  // Pincode Delivery Estimator state
  const [pincode, setPincode] = useState("");
  const [pincodeStatus, setPincodeStatus] = useState<string | null>(null);

  // Accordion state
  const [openAccordion, setOpenAccordion] = useState<string | null>("specs");

  // Save product to recently viewed
  useEffect(() => {
    try {
      const stored = localStorage.getItem("jyomera_recent") || localStorage.getItem("fashion_cart_recent");
      const list = stored ? JSON.parse(stored) : [];
      const filtered = list.filter((i: { id: string }) => i.id !== product.id);
      filtered.unshift({
        id: product.id,
        name: product.name,
        slug: product.slug,
        imageUrl: product.images[0]?.imageUrl || "",
        price: selected ? selected.price : product.variants[0]?.price || 0,
      });
      localStorage.setItem("jyomera_recent", JSON.stringify(filtered.slice(0, 10)));
    } catch {
      // ignore
    }
  }, [product, selected]);

  const displayImages = useMemo(() => {
    const unique = deduplicateProductImages(product.images);
    if (unique.length > 0) {
      return unique;
    }
    return [
      {
        id: "0",
        imageUrl: "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&auto=format&fit=crop&q=80",
        altText: product.name,
        variantId: null,
      },
    ];
  }, [product.images, product.name]);

  const pct = selected ? discountPercent(selected.price, selected.compareAtPrice) : null;

  // Dynamic Image Switching when customer selects a colour variant
  function handleColourChange(newColour: string) {
    setColour(newColour);
    const newSizes = product.variants.filter((v) => v.colour === newColour);
    const firstAvailable = newSizes.find((s) => s.stockQuantity > 0)?.size || newSizes[0]?.size || "";
    setSize(firstAvailable);

    // Find image that corresponds to this colour variant
    const matchingVariant = product.variants.find((v) => v.colour === newColour);
    let matchedIndex = -1;

    if (matchingVariant) {
      matchedIndex = displayImages.findIndex((img) => img.variantId === matchingVariant.id);
    }

    if (matchedIndex === -1) {
      matchedIndex = displayImages.findIndex((img) =>
        img.altText?.toLowerCase().includes(newColour.toLowerCase())
      );
    }

    if (matchedIndex === -1 && colours.length > 1 && displayImages.length > 1) {
      const colourIdx = colours.indexOf(newColour);
      if (colourIdx >= 0 && colourIdx < displayImages.length) {
        matchedIndex = colourIdx;
      }
    }

    if (matchedIndex !== -1) {
      setActiveImage(matchedIndex);
    }
  }

  function resolveCurrentStore(): "garments" | "jewellery" {
    const prod = product as any;
    const isJewel =
      isJewelleryItem ||
      prod.productId?.startsWith("JYO-JW") ||
      prod.listingId?.startsWith("JYO-JW") ||
      prod.productId?.startsWith("FC-JW") ||
      prod.department === "Jewellery" ||
      (typeof window !== "undefined" &&
        (window.location.pathname.startsWith("/jewellery") ||
          window.location.search.includes("store=jewellery")));
    return isJewel ? "jewellery" : "garments";
  }

  useEffect(() => {
    router.prefetch("/cart");
    router.prefetch("/checkout");
  }, [router]);

  async function handleConfirmBuyNow(chosenVariant: BuyNowVariant, chosenQty: number) {
    const currentStore = resolveCurrentStore();
    setColour(chosenVariant.colour);
    setSize(chosenVariant.size);
    setQuantity(chosenQty);

    const checkoutUrl = `/checkout?direct=true&variantId=${chosenVariant.id}&quantity=${chosenQty}&store=${currentStore}`;
    setBuyNowModalOpen(false);
    setBuyNowLoading(true);
    triggerBrandLogoTransition({ targetStore: currentStore });

    try {
      const meRes = await fetch("/api/auth/me");
      const meData = meRes.ok ? await meRes.json().catch(() => null) : null;
      if (!meData?.user) {
        router.push(`/login?next=${encodeURIComponent(checkoutUrl)}`);
        return;
      }
      router.push(checkoutUrl);
    } catch {
      router.push(checkoutUrl);
    } finally {
      setBuyNowLoading(false);
    }
  }

  async function addToCart(redirectToCheckout = false) {
    if (!selected) {
      error("Selection required", "Please select a colour and size.");
      return;
    }

    const currentStore = resolveCurrentStore();

    setAdding(true);
    if (redirectToCheckout) {
      triggerBrandLogoTransition({ targetStore: currentStore });
    }
    try {
      const res = await fetch(`/api/cart?store=${currentStore}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId: selected.id, quantity, store: currentStore }),
      });

      if (res.status === 401) {
        const nextTarget = redirectToCheckout
          ? `/checkout?direct=true&variantId=${selected.id}&quantity=${quantity}&store=${currentStore}`
          : `/products/${product.slug}${currentStore === "jewellery" ? "?store=jewellery" : ""}`;
        pushWithBrandLogo(router, `/login?next=${encodeURIComponent(nextTarget)}`, currentStore);
        return;
      }

      if (res.ok) {
        trackAddToCart({
          contentId: product.id,
          contentName: product.name,
          value: Number(selected.price),
          quantity,
        });
        window.dispatchEvent(new CustomEvent("cart-updated"));
        if (redirectToCheckout) {
          pushWithBrandLogo(
            router,
            `/checkout?direct=true&variantId=${selected.id}&quantity=${quantity}&store=${currentStore}`,
            currentStore
          );
          return;
        }
        success("Added to Bag! 🛍️", `${product.name} (${colour}/${size})`);
      } else {
        const data = await res.json();
        if (redirectToCheckout) {
          pushWithBrandLogo(
            router,
            `/checkout?direct=true&variantId=${selected.id}&quantity=${quantity}&store=${currentStore}`,
            currentStore
          );
          return;
        }
        error("Error", data.error || "Could not add to cart.");
      }
    } catch {
      if (redirectToCheckout) {
        pushWithBrandLogo(
          router,
          `/checkout?direct=true&variantId=${selected.id}&quantity=${quantity}&store=${currentStore}`,
          currentStore
        );
        return;
      }
      error("Network error", "Unable to reach server.");
    } finally {
      setAdding(false);
    }
  }

  async function addToWishlist() {
    try {
      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, variantId: selected?.id }),
      });

      if (res.status === 401) {
        const curStore = resolveCurrentStore();
        pushWithBrandLogo(router, `/login?next=/products/${product.slug}`, curStore);
        return;
      }

      if (res.ok) {
        success("Saved to Wishlist! ❤️", product.name);
        window.dispatchEvent(new CustomEvent("wishlist-updated"));
      }
    } catch {
      error("Error", "Could not save to wishlist.");
    }
  }

  function handleCheckPincode(e: React.FormEvent) {
    e.preventDefault();
    if (/^\d{6}$/.test(pincode.trim())) {
      setPincodeStatus("✓ Express Delivery in 2-3 business days. Cash on Delivery eligible!");
    } else {
      setPincodeStatus("Please enter a valid 6-digit Indian PIN code.");
    }
  }

  return (
    <div
      className={`space-y-12 ${isJewelleryItem ? "theme-jewellery" : "theme-garments"}`}
      data-product-store={isJewelleryItem ? "jewellery" : "garments"}
    >
      {/* 2-Column Product Layout */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-start">
        
        {/* Left Column: Image Gallery + Trust Badges (5 Cols) */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-24">
          <div
            onClick={() => setLightboxOpen(true)}
            className="relative aspect-[3/4] w-full overflow-hidden rounded-3xl border border-fc-border bg-fc-bg-subtle group shadow-sm cursor-pointer transition-all duration-300 hover:shadow-xl"
            title="Click or tap to open Fullscreen HD Studio Lookbook"
          >
            {displayImages[activeImage] ? (
              <div
                key={activeImage}
                className="relative h-full w-full animate-in fade-in duration-200"
              >
                <Image
                  src={displayImages[activeImage].imageUrl}
                  alt={displayImages[activeImage].altText ?? product.name}
                  fill
                  sizes="(min-width: 1024px) 42vw, 100vw"
                  className="object-cover"
                  priority
                />
              </div>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No image available
              </div>
            )}

            {/* In-Gallery Left Navigation Paddle */}
            {displayImages.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveImage((prev) => (prev - 1 + displayImages.length) % displayImages.length);
                }}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 h-9 w-9 rounded-full bg-white/85 hover:bg-black hover:text-white text-slate-800 border border-slate-200 shadow-md flex items-center justify-center text-lg transition-all opacity-0 group-hover:opacity-100 hover:scale-110 cursor-pointer"
                title="Previous look"
              >
                ‹
              </button>
            )}

            {/* In-Gallery Right Navigation Paddle */}
            {displayImages.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveImage((prev) => (prev + 1) % displayImages.length);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 h-9 w-9 rounded-full bg-white/85 hover:bg-black hover:text-white text-slate-800 border border-slate-200 shadow-md flex items-center justify-center text-lg transition-all opacity-0 group-hover:opacity-100 hover:scale-110 cursor-pointer"
                title="Next look"
              >
                ›
              </button>
            )}

            {/* Floating High-Definition Zoom Indicator Badge */}
            <div className="absolute bottom-3 right-3 z-10 opacity-90 group-hover:opacity-100 transition-opacity pointer-events-none">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-fc-primary/85 backdrop-blur-md text-white border border-white/20 shadow-md">
                <span>✨</span> Fullscreen HD Lookbook
              </span>
            </div>

            {pct && (
              <div className="absolute top-3 left-3 z-10">
                <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wide bg-fc-accent text-white shadow-md">
                  {pct}% OFF
                </span>
              </div>
            )}

            <button
              onClick={(e) => {
                e.stopPropagation();
                addToWishlist();
              }}
              className="absolute top-3 right-3 z-10 h-9 w-9 rounded-full bg-white/90 border border-slate-200 shadow-sm flex items-center justify-center text-slate-700 hover:text-rose-600 hover:scale-110 transition-all cursor-pointer"
              title="Save to Wishlist"
            >
              ❤️
            </button>

            <ShareProductButton
              slug={product.slug}
              name={product.name}
              price={Number(selected?.price ?? product.variants[0]?.price ?? 0)}
              compareAtPrice={selected?.compareAtPrice ?? null}
              imageUrl={displayImages[0]?.imageUrl}
              store={isJewelleryItem ? "jewellery" : "garments"}
              variant="icon"
              className="absolute top-14 right-3 z-10 h-9 w-9 bg-white/90 border-slate-200"
            />
          </div>

          {/* Thumbnails row */}
          {displayImages.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar pt-1">
              {displayImages.map((img, i) => (
                <button
                  key={img.id || i}
                  onClick={() => setActiveImage(i)}
                  className={`relative h-20 w-16 shrink-0 overflow-hidden rounded-2xl border-2 transition-all duration-200 cursor-pointer ${
                    i === activeImage
                      ? "border-fc-accent ring-4 ring-fc-accent/30 scale-105 shadow-md opacity-100"
                      : "border-slate-200 opacity-60 hover:opacity-100 hover:border-slate-400 hover:scale-102"
                  }`}
                  aria-label={`View look ${i + 1}`}
                >
                  <Image src={img.imageUrl} alt="" fill sizes="64px" className="object-cover" />
                  {i === activeImage && (
                    <div className="absolute bottom-1 right-1 h-2 w-2 rounded-full bg-fc-accent ring-1 ring-white" />
                  )}
                </button>
              ))}
            </div>
          )}

          {/* Value Assurance Badges under image */}
          <div className="grid grid-cols-3 gap-2 pt-2 text-center text-xs">
            <div className="p-2.5 rounded-xl border border-slate-200 bg-white shadow-xs">
              <span className="text-base">🚚</span>
              <p className="font-bold text-[11px] text-slate-800 mt-0.5">Free Express</p>
              <p className="text-[9px] text-slate-500">Above ₹499</p>
            </div>
            <div className="p-2.5 rounded-xl border border-slate-200 bg-white shadow-xs">
              <span className="text-base">🔄</span>
              <p className="font-bold text-[11px] text-slate-800 mt-0.5">7-Day Return</p>
              <p className="text-[9px] text-slate-500">Doorstep pickup</p>
            </div>
            <div className="p-2.5 rounded-xl border border-slate-200 bg-white shadow-xs">
              <span className="text-base">🛡️</span>
              <p className="font-bold text-[11px] text-slate-800 mt-0.5">100% Genuine</p>
              <p className="text-[9px] text-slate-500">Quality certified</p>
            </div>
          </div>
        </div>

        {/* Right Column: Complete Specifications, Options & Actions (7 Cols) */}
        <div className="lg:col-span-7 flex flex-col space-y-6">
          
          {/* Header Info */}
          <div>
            {(() => {
              const bd = selected?.pricingBreakdown;
              const rawSegment = String(
                bd?.segment || specs.jewellery_segment || product.department || ""
              ).toUpperCase();
              const isPreciousMetal =
                isJewelleryItem &&
                (rawSegment === "GOLD" ||
                  rawSegment === "SILVER" ||
                  Boolean(bd?.huid || specs.huid || specs.bis_huid || bd?.isLiveRatePriced));

              const rawPurity = String(
                bd?.purityTier ||
                  bd?.purityLabel ||
                  specs.purity ||
                  specs.gold_purity ||
                  specs.karat ||
                  ""
              ).trim();

              const purityUpper = rawPurity.toUpperCase();
              const hallmarkCode = purityUpper.includes("24K") || purityUpper.includes("999")
                ? rawSegment === "SILVER"
                  ? "999 · Fine Silver"
                  : "24K · 999"
                : purityUpper.includes("22K") || purityUpper.includes("916")
                ? "22K · 916"
                : purityUpper.includes("21K") || purityUpper.includes("875")
                ? "21K · 875"
                : purityUpper.includes("20K") || purityUpper.includes("833")
                ? "20K · 833"
                : purityUpper.includes("18K") || purityUpper.includes("750")
                ? "18K · 750"
                : purityUpper.includes("14K") || purityUpper.includes("585")
                ? "14K · 585"
                : purityUpper.includes("925")
                ? "925 · Sterling"
                : rawPurity || (rawSegment === "SILVER" ? "925 · Sterling" : "22K · 916");

              const huidCode = String(bd?.huid || specs.huid || specs.bis_huid || "").trim();

              return (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-fc-accent">
                      {product.brand || "JYOMERA Studio"}
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-bold bg-fc-badge-bg text-fc-badge-fg border border-fc-accent/45 shadow-2xs">
                      <span>✦</span>
                      <span>
                        {isPreciousMetal
                          ? "Jyomera Certified & Hallmarked"
                          : "Jyomera Certified Quality"}
                      </span>
                    </span>
                  </div>

                  {isPreciousMetal && (
                    <div
                      className="mt-2 flex flex-wrap items-center justify-end gap-1.5 text-[10px]"
                      aria-label="Hallmark Certification Symbols and Purity"
                    >
                      {/* Symbol 1: Official Blue & Red BIS Hallmark Logo */}
                      <span
                        title="BIS Hallmarked Jewellery"
                        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-white border border-[#1E408A]/30 text-[#1E408A] font-extrabold tracking-wide shadow-2xs"
                      >
                        <svg
                          width="20"
                          height="16"
                          viewBox="0 0 100 78"
                          fill="none"
                          aria-hidden="true"
                          className="shrink-0"
                        >
                          {/* Split Navy-Blue Chevron Triangle Frame */}
                          <path
                            d="M47 7C48.7 5.2 51.3 5.2 53 7L92.5 50.5C95.3 53.6 93.1 58.5 88.9 58.5H62.5L51 46.8H71.2C73 46.8 73.9 44.6 72.6 43.3L51.8 22C50.8 21 49.2 21 48.2 22L27.4 43.3C26.1 44.6 27 46.8 28.8 46.8H49L37.5 58.5H11.1C6.9 58.5 4.7 53.6 7.5 50.5L47 7Z"
                            fill="#1E408A"
                          />
                          {/* Crimson Red Center Assay Dot */}
                          <circle cx="50" cy="36.5" r="7.2" fill="#E31E24" />
                          {/* Curved Navy-Blue Base Cradle */}
                          <path
                            d="M3 57.5L8.2 64.5C9.5 66.2 11.4 67.2 13.6 67.2H86.4C88.6 67.2 90.5 66.2 91.8 64.5L97 57.5L93.8 69.5C92.8 72.6 89.9 74.8 86.6 74.8H13.4C10.1 74.8 7.2 72.6 6.2 69.5L3 57.5Z"
                            fill="#1E408A"
                          />
                        </svg>
                        <span>BIS</span>
                      </span>

                      {/* Symbol 2: Fineness / Karatage Purity Mark */}
                      <span
                        title={`Hallmarked Purity: ${hallmarkCode}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FAF6EA] border border-[#D9BF78]/60 text-[#5E4312] font-mono font-extrabold shadow-2xs"
                      >
                        <svg
                          width="12"
                          height="12"
                          viewBox="0 0 24 24"
                          fill="none"
                          aria-hidden="true"
                          className="text-[#9E7522] shrink-0"
                        >
                          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.9" />
                          <path
                            d="M12 6.5L14.8 12L12 17.5L9.2 12L12 6.5Z"
                            fill="currentColor"
                          />
                        </svg>
                        <span>{hallmarkCode}</span>
                      </span>

                      {/* Symbol 3: HUID / Assaying & Quality Seal */}
                      <span
                        title={huidCode ? `Hallmark Unique ID: ${huidCode}` : "Jyomera Assay Tested"}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-fc-border text-fc-text font-semibold shadow-2xs"
                      >
                        <svg
                          width="12"
                          height="12"
                          viewBox="0 0 24 24"
                          fill="none"
                          aria-hidden="true"
                          className="text-fc-accent shrink-0"
                        >
                          <path
                            d="M12 2L19 5V11C19 16 15.8 20.1 12 22C8.2 20.1 5 16 5 11V5L12 2Z"
                            stroke="currentColor"
                            strokeWidth="1.9"
                            strokeLinejoin="round"
                          />
                          <path
                            d="M9 12L11 14L15 10"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <span className={huidCode ? "font-mono" : ""}>
                          {huidCode ? `HUID ${huidCode}` : "Assay Tested"}
                        </span>
                      </span>
                    </div>
                  )}
                </>
              );
            })()}

            <h1 className="font-display text-2xl sm:text-3xl font-bold leading-snug text-fc-text mt-1.5">
              {product.name}
            </h1>

            {/* Rating and Social Proof */}
            <div className="mt-2 flex items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                <span>{Number(product.averageRating || 4.8).toFixed(1)}</span>
                <span className="text-fc-accent">★</span>
              </span>
              <span className="text-fc-text-dim">· {product.totalReviews || 28} Verified Reviews</span>
              <span className="text-fc-border">|</span>
              <span className="text-emerald-800 font-semibold">96% Recommend this</span>
            </div>

            {/* Price & Discounts */}
            <div className="mt-4 flex items-baseline gap-3">
              <span className="font-mono text-3xl font-black text-fc-text">
                {formatINR(selected?.price ?? 0)}
              </span>
              {selected?.compareAtPrice && Number(selected.compareAtPrice) > Number(selected.price) && (
                <>
                  <span className="font-mono text-base text-fc-text-dim line-through">
                    {formatINR(selected.compareAtPrice)}
                  </span>
                  {pct && (
                    <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-fc-badge-bg text-fc-badge-fg border border-fc-accent/40">
                      {pct}% OFF
                    </span>
                  )}
                </>
              )}
            </div>
            <p className="text-[11px] text-fc-text-dim mt-1">
              Inclusive of all taxes{isJewelleryItem ? " (3% GST)" : ""} · Free express shipping above ₹999
            </p>

            {/* Optional Jewellery Specs Summary Strip (Strictly hidden if blank in admin) */}
            {isJewelleryItem &&
              selected?.pricingBreakdown &&
              (selected.pricingBreakdown.purityLabel ||
                selected.pricingBreakdown.grossWeightGm != null ||
                selected.pricingBreakdown.netWeightGm != null ||
                selected.pricingBreakdown.stoneWeightGm != null ||
                selected.pricingBreakdown.huid ||
                selected.pricingBreakdown.isLiveRatePriced) && (
                <div className="mt-3 p-3 rounded-2xl border border-fc-border bg-fc-bg/70 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {selected.pricingBreakdown.purityLabel && (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 font-bold text-amber-900">
                        Purity: {selected.pricingBreakdown.purityLabel}
                      </span>
                    )}
                    {selected.pricingBreakdown.grossWeightGm != null &&
                      selected.pricingBreakdown.grossWeightGm > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-white border border-fc-border font-semibold text-fc-text">
                          Gross Wt: {selected.pricingBreakdown.grossWeightGm.toFixed(2)}g
                        </span>
                      )}
                    {selected.pricingBreakdown.stoneWeightGm != null &&
                      selected.pricingBreakdown.stoneWeightGm > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-white border border-fc-border font-semibold text-fc-text">
                          Stone Wt: {selected.pricingBreakdown.stoneWeightGm.toFixed(2)}g
                        </span>
                      )}
                    {selected.pricingBreakdown.netWeightGm != null &&
                      selected.pricingBreakdown.netWeightGm > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-white border border-fc-border font-bold text-fc-text">
                          Net Metal: {selected.pricingBreakdown.netWeightGm.toFixed(2)}g
                        </span>
                      )}
                    {selected.pricingBreakdown.huid && (
                      <span className="px-2.5 py-0.5 rounded-full bg-white border border-fc-border font-mono font-semibold text-fc-text">
                        BIS HUID: {selected.pricingBreakdown.huid}
                      </span>
                    )}
                  </div>
                  {selected.pricingBreakdown.isLiveRatePriced &&
                    selected.pricingBreakdown.metalRatePerGram != null && (
                      <p className="text-[11px] text-fc-text-dim">
                        Live {selected.pricingBreakdown.purityTier} Rate:{" "}
                        <strong className="text-fc-text">
                          {formatINR(selected.pricingBreakdown.metalRatePerGram)}/g
                        </strong>
                        {selected.pricingBreakdown.makingChargePercent != null &&
                        selected.pricingBreakdown.makingChargePercent > 0
                          ? ` · Making ${selected.pricingBreakdown.makingChargePercent}%`
                          : ""}
                        {selected.pricingBreakdown.stoneChargeAmount > 0
                          ? ` · Stone ${formatINR(selected.pricingBreakdown.stoneChargeAmount)}`
                          : ""}
                        {` · Incl. ${selected.pricingBreakdown.gstRate}% GST`}
                      </p>
                    )}
                </div>
              )}
          </div>

          {/* Social Proof Live Viewers */}
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-fc-bg border border-fc-border text-xs text-fc-text font-medium">
            <span className="text-sm pulse-dot">✨</span>
            <span>
              <strong>Popular Choice:</strong> 14 shoppers are viewing this piece right now
            </span>
          </div>

          {/* Colour Selection */}
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-fc-text-dim">
              Colour / Finish: <span className="font-bold text-fc-text">{colour}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {colours.map((c) => (
                <button
                  key={c}
                  onClick={() => handleColourChange(c)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                    c === colour
                      ? "border-fc-primary bg-fc-primary text-white shadow-xs scale-102"
                      : "border-fc-border bg-white text-fc-text hover:border-fc-accent"
                  }`}
                >
                  <span className={`w-2.5 h-2.5 rounded-full ${c === colour ? "bg-fc-accent" : "bg-fc-accent/60"}`} />
                  <span>{c}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Size Selection & Size Guide */}
          <div>
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-fc-text-dim">
              <span>Size: <span className="font-bold text-fc-text">{size}</span></span>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(true)}
                className="text-fc-accent hover:underline font-bold flex items-center gap-1 normal-case text-xs cursor-pointer"
              >
                {isJewelleryItem ? "💍 Jewellery Size Guide (Bangles, Rings)" : "📏 Size Chart & Fit Guide"}
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {sizesForColour.map((v) => (
                <button
                  key={v.id}
                  disabled={v.stockQuantity === 0}
                  onClick={() => setSize(v.size)}
                  className={`rounded-xl border min-w-10 px-3.5 py-2 text-xs font-semibold disabled:opacity-30 disabled:line-through transition-all cursor-pointer ${
                    v.size === size
                      ? "border-fc-primary bg-fc-primary text-white font-bold shadow-xs scale-102"
                      : "border-fc-border bg-white text-fc-text hover:border-fc-accent"
                  }`}
                >
                  {v.size}
                </button>
              ))}
            </div>
          </div>

          {/* Stock Availability */}
          <div className="text-xs font-medium">
            {selected ? (
              selected.stockQuantity > 0 ? (
                <span className="text-emerald-800 flex items-center gap-1.5 font-bold">
                  <span>✓</span> In Stock (Ready to dispatch)
                </span>
              ) : (
                <span className="text-rose-600 font-bold">✕ Sold Out in this combination</span>
              )
            ) : (
              <span className="text-fc-text-dim">Please select colour and size</span>
            )}
          </div>

          {/* Quantity & CTA Buttons */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold uppercase text-fc-text-dim">Quantity</span>
              <div className="flex items-center border border-fc-border rounded-xl overflow-hidden text-sm bg-white">
                <button
                  className="px-3.5 py-1.5 font-bold hover:bg-fc-bg text-fc-text cursor-pointer"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                >
                  −
                </button>
                <span className="w-8 text-center font-bold text-fc-text">{quantity}</span>
                <button
                  className="px-3.5 py-1.5 font-bold hover:bg-fc-bg text-fc-text cursor-pointer"
                  onClick={() => setQuantity((q) => Math.min(selected?.stockQuantity ?? 1, q + 1))}
                >
                  +
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              {selected && cartVariantIds.includes(selected.id) ? (
                <button
                  type="button"
                  onClick={() => pushWithBrandLogo(router, `/cart${isJewelleryItem ? "?store=jewellery" : ""}`, isJewelleryItem ? "jewellery" : "garments")}
                  className="flex-1 rounded-full border border-fc-primary bg-fc-primary hover:bg-fc-primary-hover text-white py-3.5 text-xs font-black uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer group animate-in fade-in"
                >
                  <span className="text-sm">🛍️</span>
                  <span>Go to Bag →</span>
                </button>
              ) : (
                <button
                  disabled={!selected || selected.stockQuantity === 0 || adding}
                  onClick={() => addToCart(false)}
                  className="flex-1 rounded-full border-2 border-fc-primary bg-white text-fc-text hover:bg-fc-primary hover:text-white py-3.5 text-xs font-black uppercase tracking-wider transition-all disabled:opacity-40 shadow-xs cursor-pointer"
                >
                  {adding ? "Adding to Bag…" : "Add to Bag"}
                </button>
              )}

              <button
                type="button"
                disabled={!product.variants.some((v) => v.stockQuantity > 0) || adding}
                onClick={() => setBuyNowModalOpen(true)}
                className="flex-1 rounded-full py-3.5 text-xs font-black uppercase tracking-wider shadow-md bg-fc-primary hover:bg-fc-accent text-white transition-all duration-200 disabled:opacity-40 cursor-pointer"
              >
                Buy Now →
              </button>
            </div>

            {/* Direct WhatsApp Concierge & Custom Sizing Inquiry */}
            <div className="pt-1">
              <WhatsAppConciergeButton
                productName={product.name}
                productPrice={Number(selected?.price || product.variants[0]?.price)}
                productSku={product.slug}
                customMessage={`Hi JYOMERA Stylist, I am looking at "${product.name}" (${colour}/${size}) and would like assistance with sizing, fabric details, or custom order styling.`}
                className="w-full py-3 rounded-full border border-[#25D366]/40 bg-[#25D366]/10 hover:bg-[#25D366] text-fc-text hover:text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
              >
                <span>💬</span>
                <span>Inquire &amp; Order on WhatsApp</span>
              </WhatsAppConciergeButton>
            </div>
          </div>

          {/* Social Share Bar with Dedicated Icons */}
          <ShareProductButton
            slug={product.slug}
            name={product.name}
            price={Number(selected?.price ?? product.variants[0]?.price ?? 0)}
            compareAtPrice={selected?.compareAtPrice ?? null}
            imageUrl={displayImages[0]?.imageUrl}
            store={isJewelleryItem ? "jewellery" : "garments"}
            variant="bar"
          />

          {/* Delivery & Pincode Checker */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-2 shadow-xs">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-700">🚚 Check Delivery Speed &amp; COD</p>
            <form onSubmit={handleCheckPincode} className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="Enter 6-digit PIN code"
                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs outline-none focus:border-slate-900 text-slate-900"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 transition-colors"
              >
                Check
              </button>
            </form>
            {pincodeStatus && (
              <p className="text-xs font-medium text-emerald-700">
                {pincodeStatus}
              </p>
            )}
          </div>

          {/* Rich Product Specifications & Details Table (Garments keep compact card; Jewellery gets signature Jewellery Details section below) */}
          {!isJewelleryItem && (
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <span>{specs.gem_type || specs.plating || specs.metal_type ? "💎" : "📋"}</span>
                <span>{specs.gem_type || specs.plating || specs.metal_type ? "Jewellery Specifications & Quality" : "Product Specifications & Details"}</span>
              </h3>
              <span className="text-[10px] text-slate-500 font-medium">100% Quality Inspected</span>
            </div>

            <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3.5 text-xs">
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Brand / Line</span>
                <span className="font-semibold text-slate-800">{product.brand || "JYOMERA Atelier"}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Product Type</span>
                <span className="font-semibold text-slate-800">{specs.product_type || product.productType || product.subcategory || "Jewellery Piece"}</span>
              </div>

              {/* Jewellery Specific Properties */}
              {specs.gem_type && (
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Gem &amp; Stones</span>
                  <span className="font-semibold text-slate-800">{specs.gem_type}</span>
                </div>
              )}
              {specs.plating && (
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Plating / Finish</span>
                  <span className="font-semibold text-slate-800">{specs.plating}</span>
                </div>
              )}
              {(specs.metal_type || specs.material_type || product.material || product.fabric) && (
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">
                    {isJewelleryItem ? "Base Metal & Material" : "Material / Fabric"}
                  </span>
                  <span className="font-semibold text-slate-800">{specs.material_type || specs.metal_type || product.material || product.fabric}</span>
                </div>
              )}
              {specs.closure_type && (
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Closure Type</span>
                  <span className="font-semibold text-slate-800">{specs.closure_type}</span>
                </div>
              )}
              {specs.shape && (
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Shape / Motif</span>
                  <span className="font-semibold text-slate-800">{specs.shape}</span>
                </div>
              )}
              {specs.net_qty && (
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Net Quantity</span>
                  <span className="font-semibold text-slate-800">{specs.net_qty}</span>
                </div>
              )}
              {specs.design_type && (
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Design Style</span>
                  <span className="font-semibold text-slate-800">{specs.design_type}</span>
                </div>
              )}
              {specs.gift && (
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Gift Ready</span>
                  <span className="font-semibold text-emerald-700">🎁 {specs.gift}</span>
                </div>
              )}

              {/* Garment Specific Properties */}
              {!isJewelleryItem && product.fabric && (
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Fabric</span>
                  <span className="font-semibold text-slate-800">{product.fabric}</span>
                </div>
              )}
              {!isJewelleryItem && product.fit && (
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Fit Type</span>
                  <span className="font-semibold text-slate-800">{product.fit}</span>
                </div>
              )}

              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Occasion</span>
                <span className="font-semibold text-slate-800">{specs.occasion || product.occasion || "Party & Festive"}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Colour Shade</span>
                <span className="font-semibold text-slate-800">{specs.colour_name || colour || "Classic"}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">
                  {isJewelleryItem ? "Jewellery Care" : "Wash & Care"}
                </span>
                <span className="font-semibold text-slate-800">
                  {isJewelleryItem ? "Keep away from water & perfumes" : "Gentle Wash / Dry Clean"}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Stock Status</span>
                <span className="font-semibold text-emerald-700">
                  {selected && selected.stockQuantity > 0 ? `In Stock (${selected.stockQuantity} Left)` : "Available in Stock"}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Country of Origin</span>
                <span className="font-semibold text-slate-800">{specs.country_of_origin || "India 🇮🇳"}</span>
              </div>
            </div>

            {/* Key Features Bullet Highlight if present */}
            {specs.key_features && (
              <div className="px-4 py-3 border-t border-slate-100 bg-[#FDFBF7] text-xs space-y-1">
                <span className="font-bold text-[#8C6B08] uppercase text-[10px] tracking-wider block">✨ Key Highlights:</span>
                <p className="text-slate-700 leading-relaxed">{specs.key_features}</p>
              </div>
            )}

            {/* Description Text */}
            {product.description && (
              <div className="p-4 border-t border-slate-100 bg-slate-50/40 text-xs text-slate-600 leading-relaxed space-y-1">
                <p className="font-bold text-slate-800">
                  {isJewelleryItem ? "About this Jewellery Masterpiece:" : "About the Garment:"}
                </p>
                <p className="whitespace-pre-line text-slate-700 leading-relaxed">{product.description}</p>
              </div>
            )}
          </div>
          )}

          {/* Collapsible Accordions for Policies */}
          <div className="border border-slate-200 rounded-2xl bg-white divide-y divide-slate-100 overflow-hidden shadow-xs">
            <button
              onClick={() => setOpenAccordion(openAccordion === "shipping" ? null : "shipping")}
              className="w-full p-4 flex items-center justify-between text-xs font-bold text-slate-800 hover:bg-slate-50 transition-colors text-left"
            >
              <span>🚚 Free Express Shipping &amp; Doorstep Delivery</span>
              <span>{openAccordion === "shipping" ? "−" : "+"}</span>
            </button>
            {openAccordion === "shipping" && (
              <div className="p-4 bg-slate-50/50 text-xs text-slate-600 space-y-1 leading-relaxed">
                <p>• Dispatched within 24 hours from our centralized fulfillment center.</p>
                <p>• Standard delivery timeframe: 2 to 4 business days across India.</p>
                <p>• Realtime SMS and WhatsApp tracking links provided upon courier dispatch.</p>
              </div>
            )}

            <button
              onClick={() => setOpenAccordion(openAccordion === "returns" ? null : "returns")}
              className="w-full p-4 flex items-center justify-between text-xs font-bold text-slate-800 hover:bg-slate-50 transition-colors text-left"
            >
              <span>🔄 7-Day Hassle-Free Exchange &amp; Returns</span>
              <span>{openAccordion === "returns" ? "−" : "+"}</span>
            </button>
            {openAccordion === "returns" && (
              <div className="p-4 bg-slate-50/50 text-xs text-slate-600 space-y-1 leading-relaxed">
                <p>• Unopened or undamaged {isJewelleryItem ? "jewellery pieces in original box" : "garments with tags"} are eligible for a 1-click doorstep exchange.</p>
                <p>• No questions asked refund to your original payment method or instant UPI.</p>
              </div>
            )}
          </div>

        </div>
      </div>

      {/* Signature Jewellery Details Section (Product Details Accordions | Price Breakup + SKU Image) */}
      {isJewelleryItem && (
        <JewelleryDetailsSection
          productName={product.name}
          brand={product.brand}
          productType={product.productType || product.subcategory}
          occasion={product.occasion}
          material={product.material}
          fabric={product.fabric}
          description={product.description}
          specs={specs}
          selectedColour={colour}
          selectedSize={size}
          selectedSku={selected?.sku || product.productId || product.slug.toUpperCase()}
          price={Number(selected?.price ?? product.variants[0]?.price ?? 0)}
          compareAtPrice={selected?.compareAtPrice ? Number(selected.compareAtPrice) : null}
          pricingBreakdown={selected?.pricingBreakdown ?? null}
          previewImageUrl={displayImages[activeImage]?.imageUrl || displayImages[0]?.imageUrl}
          stockQuantity={selected?.stockQuantity}
          onOpenSizeGuide={() => setSizeGuideOpen(true)}
        />
      )}

      {/* Customer Reviews Section */}
      <ProductReviews
        productId={product.id}
        productName={product.name}
        initialAverage={product.averageRating || 4.8}
        initialCount={product.totalReviews || 24}
      />

      {/* Small Compact Mini Recently Viewed Rail */}
      <RecentlyViewed currentSlug={product.slug} />

      {/* Size Guide Modal - only mounted on demand */}
      {sizeGuideOpen && (
        <SizeGuideModal
          isOpen={sizeGuideOpen}
          onClose={() => setSizeGuideOpen(false)}
          category={product.brand || (isJewelleryItem ? "Fine Jewellery" : "Apparel")}
          isJewellery={isJewelleryItem}
        />
      )}

      {/* High-Definition Image Lightbox Preview Modal - only mounted on demand */}
      {lightboxOpen && (
        <ProductImageLightbox
          isOpen={lightboxOpen}
          images={displayImages}
          initialIndex={activeImage}
          productName={product.name}
          onClose={() => setLightboxOpen(false)}
        />
      )}

      {/* Buy Now Size & Quantity Picker Dialog */}
      {buyNowModalOpen && (
        <BuyNowSizeModal
          isOpen={buyNowModalOpen}
          product={{
            id: product.id,
            name: product.name,
            slug: product.slug,
            brand: product.brand,
            images: displayImages,
            variants: product.variants,
          }}
          initialColour={colour}
          initialSize={size}
          initialQuantity={quantity}
          loading={buyNowLoading}
          onClose={() => setBuyNowModalOpen(false)}
          onConfirm={handleConfirmBuyNow}
          onOpenSizeGuide={() => setSizeGuideOpen(true)}
        />
      )}

      {/* Floating Bottom Sticky Quick-Action Bar (Jewellery Product Page) */}
      {isJewelleryItem && showStickyBar && selected && (
        <div className="fixed bottom-4 inset-x-0 z-40 px-3 sm:px-6 flex justify-center pointer-events-none animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div className="pointer-events-auto w-full max-w-2xl rounded-full bg-white/95 backdrop-blur-xl border border-[#D4D8E3] shadow-[0_14px_40px_-8px_rgba(27,30,38,0.22),0_0_0_1px_rgba(197,160,89,0.25)] px-3 sm:px-5 py-2 flex items-center justify-between gap-2 sm:gap-4">
            {/* Live Price */}
            <div className="shrink-0 pl-1">
              <span className="font-mono text-sm sm:text-lg font-black text-[#1B1E26] block leading-none">
                {formatINR(selected.price)}
              </span>
              {selected.compareAtPrice && Number(selected.compareAtPrice) > Number(selected.price) && (
                <span className="hidden sm:inline font-mono text-[10px] text-[#7B8294] line-through">
                  {formatINR(selected.compareAtPrice)}
                </span>
              )}
            </div>

            {/* Compact Size Selector Dropdown */}
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F5F6FA] border border-[#E0E3EB] text-xs text-[#1B1E26] min-w-0">
              <span className="text-[#8D94A5]">📏</span>
              <span className="text-[#7B8294] text-[11px] shrink-0">Size:</span>
              <select
                aria-label="Select size"
                value={size}
                onChange={(e) => setSize(e.target.value)}
                className="bg-transparent font-bold text-[#1B1E26] text-xs outline-none cursor-pointer pr-1"
              >
                {sizesForColour.map((v) => (
                  <option key={v.id} value={v.size} disabled={v.stockQuantity === 0}>
                    {v.size}
                  </option>
                ))}
              </select>
            </div>

            {/* Weight / Finish Info Pill */}
            <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF6EC] border border-[#E3D8BE] text-xs text-[#1B1E26] shrink-0">
              <span className="text-[#B89348]">⚖️</span>
              <span className="font-semibold text-[11px] truncate max-w-[120px]">
                {specs.weight_grams || colour || "Standard"}
              </span>
            </div>

            {/* Primary Add to Cart / Go to Bag Action */}
            {cartVariantIds.includes(selected.id) ? (
              <button
                type="button"
                onClick={() => pushWithBrandLogo(router, `/cart${isJewelleryItem ? "?store=jewellery" : ""}`, isJewelleryItem ? "jewellery" : "garments")}
                className="shrink-0 px-5 sm:px-7 py-2.5 rounded-full bg-gradient-to-r from-[#1E232E] to-[#2F3748] text-[#F5E7C4] border border-[#C5A059]/45 text-xs font-extrabold uppercase tracking-wider shadow-md hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
              >
                🛍️ Go to Bag
              </button>
            ) : (
              <button
                type="button"
                disabled={selected.stockQuantity === 0 || adding}
                onClick={() => addToCart(false)}
                className="shrink-0 px-5 sm:px-7 py-2.5 rounded-full bg-gradient-to-r from-[#D4B46A] via-[#B89348] to-[#9E7B33] text-[#171921] border border-[#E6D4A2] text-xs font-extrabold uppercase tracking-wider shadow-md hover:brightness-105 disabled:opacity-40 transition-all cursor-pointer whitespace-nowrap"
              >
                {adding ? "Adding…" : "Add to Cart"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
