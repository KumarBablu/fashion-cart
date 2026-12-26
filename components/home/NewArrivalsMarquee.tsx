"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import ScrollReveal from "@/components/ui/ScrollReveal";
import ShareProductButton from "@/components/products/ShareProductButton";
import { normalizeImageUrl } from "@/lib/utils/imageUrl";

export type NewArrivalCardItem = {
  id: string;
  name: string;
  slug: string;
  categoryName: string;
  price: number;
  compareAtPrice: number | null;
  imageUrl: string;
};

interface NewArrivalsMarqueeProps {
  store: "garments" | "jewellery";
  items: NewArrivalCardItem[];
  badgeLabel?: string;
  heading?: string;
  subtitle?: string;
  viewAllHref?: string;
  viewAllLabel?: string;
}

const GARMENT_FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=600&auto=format&fit=crop&q=80";
const JEWELLERY_FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=600&auto=format&fit=crop&q=80";

export default function NewArrivalsMarquee({
  store,
  items,
  badgeLabel = "✦ New Season Edit",
  heading,
  subtitle,
  viewAllHref,
  viewAllLabel = "Explore Collection",
}: NewArrivalsMarqueeProps) {
  const isJewellery = store === "jewellery";
  const headingId = useId();
  const trackId = useId();
  const scrollerRef = useRef<HTMLDivElement>(null);

  const [manualPaused, setManualPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [isFocusWithin, setIsFocusWithin] = useState(false);
  const [isTouchInteracting, setIsTouchInteracting] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const touchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const floatScrollRef = useRef<number>(0);

  const pauseBriefly = (ms: number = 1400) => {
    if (touchTimeoutRef.current) clearTimeout(touchTimeoutRef.current);
    setIsTouchInteracting(true);
    touchTimeoutRef.current = setTimeout(() => {
      setIsTouchInteracting(false);
    }, ms);
  };

  const resolvedHeading =
    heading || (isJewellery ? "New Jewellery Arrivals" : "New Garment Arrivals");
  const resolvedSubtitle =
    subtitle ||
    (isJewellery
      ? "Freshly handcrafted chokers, kundan earrings, and dual-tone pieces arriving weekly."
      : "Freshly tailored Mulberry silks, breathable French linens, and evening silhouettes.");
  const resolvedViewAllHref =
    viewAllHref ||
    (isJewellery ? "/shop?store=jewellery&sort=newest" : "/shop?sort=newest");
  const fallbackImage = isJewellery
    ? JEWELLERY_FALLBACK_IMAGE
    : GARMENT_FALLBACK_IMAGE;

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPreference = () => setPrefersReducedMotion(mq.matches);
    syncPreference();
    mq.addEventListener("change", syncPreference);
    return () => mq.removeEventListener("change", syncPreference);
  }, []);

  useEffect(() => {
    return () => {
      if (touchTimeoutRef.current) clearTimeout(touchTimeoutRef.current);
    };
  }, []);

  const isRunning =
    items.length > 1 &&
    !manualPaused &&
    !prefersReducedMotion &&
    !isHovering &&
    !isFocusWithin &&
    !isTouchInteracting;

  const shouldDuplicate = items.length >= 2;

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || !isRunning) return;

    floatScrollRef.current = el.scrollLeft;
    let rafId = 0;
    let lastTime = performance.now();
    // Smooth luxury speed: ~44px/sec (slightly gentler on small screens)
    const speedPxPerSec = window.innerWidth < 640 ? 36 : 46;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll > 4) {
        // Detect if external scrolling moved scrollLeft noticeably
        if (Math.abs(el.scrollLeft - floatScrollRef.current) > 3) {
          floatScrollRef.current = el.scrollLeft;
        }

        floatScrollRef.current += speedPxPerSec * dt;

        if (shouldDuplicate) {
          const loopPoint = el.scrollWidth / 2;
          if (loopPoint > 0 && floatScrollRef.current >= loopPoint) {
            floatScrollRef.current -= loopPoint;
          }
        } else if (floatScrollRef.current >= maxScroll) {
          floatScrollRef.current = 0;
        }

        el.scrollLeft = floatScrollRef.current;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isRunning, shouldDuplicate, items.length]);

  if (!items || items.length === 0) return null;

  const stepScroll = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    pauseBriefly(900);
    const step = Math.max(200, Math.round(el.clientWidth * 0.65));
    const loopPoint = shouldDuplicate ? el.scrollWidth / 2 : el.scrollWidth;

    if (direction === -1 && shouldDuplicate && el.scrollLeft < 10 && loopPoint > 0) {
      el.scrollLeft = loopPoint;
      floatScrollRef.current = loopPoint;
    }

    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  const handleTouchStart = () => {
    if (touchTimeoutRef.current) clearTimeout(touchTimeoutRef.current);
    setIsTouchInteracting(true);
  };

  const handleTouchEnd = () => {
    pauseBriefly(1800);
  };

  const handleTogglePlay = () => {
    if (prefersReducedMotion && manualPaused === false) {
      // Allow explicit opt-in from reduced motion default
      setPrefersReducedMotion(false);
      setManualPaused(false);
      return;
    }
    setManualPaused((prev) => !prev);
  };

  const isPausedByUser = manualPaused || prefersReducedMotion;

  const renderCard = (prod: NewArrivalCardItem, idx: number, isClone: boolean) => {
    const hasDiscount =
      prod.compareAtPrice !== null && prod.compareAtPrice > prod.price && prod.price > 0;
    const discountPct = hasDiscount
      ? Math.round(((prod.compareAtPrice! - prod.price) / prod.compareAtPrice!) * 100)
      : 0;

    const normalized = normalizeImageUrl(prod.imageUrl);
    const imgSrc =
      failedImages[prod.id] || !normalized ? fallbackImage : normalized;
    const href = isJewellery
      ? `/products/${prod.slug}?store=jewellery`
      : `/products/${prod.slug}`;

    return (
      <Link
        key={isClone ? `${prod.id}-clone-${idx}` : prod.id}
        href={href}
        prefetch={!isClone}
        tabIndex={isClone ? -1 : undefined}
        aria-hidden={isClone ? true : undefined}
        className={`luxury-3d-card luxury-card-hover group shrink-0 w-[166px] sm:w-[224px] lg:w-[248px] rounded-2xl sm:rounded-3xl overflow-hidden flex flex-col cursor-pointer ${
          isJewellery
            ? "bg-white border border-[#E0E3EB] hover:border-[#C5A059] shadow-2xs"
            : "bg-white border border-[#E5DFD5] hover:border-[#A45D3D] shadow-2xs"
        }`}
      >
        <div
          className={`relative h-44 sm:h-60 w-full overflow-hidden ${
            isJewellery ? "bg-[#F3F4F8]" : "bg-[#F8F5F0]"
          }`}
        >
          <Image
            src={imgSrc}
            alt={isClone ? "" : prod.name}
            fill
            sizes="(max-width: 640px) 166px, (max-width: 1024px) 224px, 248px"
            className="object-cover transform-gpu group-hover:scale-105 transition-transform duration-500 ease-out"
            onError={() =>
              setFailedImages((prev) =>
                prev[prod.id] ? prev : { ...prev, [prod.id]: true }
              )
            }
          />
          <div
            className={`absolute top-2 left-2 sm:top-3 sm:left-3 px-2 sm:px-2.5 py-0.5 rounded-full text-[8px] sm:text-[9px] font-extrabold uppercase tracking-wider border backdrop-blur-xs ${
              hasDiscount
                ? "bg-[#9E2A2B]/90 text-white border-white/25"
                : isJewellery
                ? "bg-[#1E232E]/88 text-[#F2E3BF] border-[#D4B46A]/35"
                : "bg-[#111D32]/88 text-[#F5E4D8] border-[#E6C4AD]/35"
            }`}
          >
            {hasDiscount ? `${discountPct}% Off` : isJewellery ? "New Drop" : "New Season"}
          </div>
          {!isClone && (
            <ShareProductButton
              slug={prod.slug}
              name={prod.name}
              price={prod.price}
              compareAtPrice={prod.compareAtPrice}
              imageUrl={imgSrc}
              store={store}
              variant="icon"
              className="absolute top-2 right-2 sm:top-3 sm:right-3 z-10 h-7 w-7 sm:h-8 sm:w-8"
            />
          )}
        </div>

        <div className="p-2.5 sm:p-4 flex-1 flex flex-col justify-between space-y-2">
          <div className="space-y-1">
            <span
              className={`text-[9px] sm:text-[10px] uppercase font-bold tracking-wider block truncate ${
                isJewellery ? "text-[#9A7732]" : "text-[#A45D3D]"
              }`}
            >
              {prod.categoryName}
            </span>
            <h3
              className={`text-xs sm:text-sm font-bold transition-colors line-clamp-2 leading-snug ${
                isJewellery
                  ? "text-[#1B1E26] group-hover:text-[#9A7732]"
                  : "text-[#161B26] group-hover:text-[#A45D3D]"
              }`}
            >
              {prod.name}
            </h3>
          </div>

          <div
            className={`flex items-center justify-between pt-1.5 border-t ${
              isJewellery ? "border-[#E6E8EF]" : "border-[#EFEAE2]"
            }`}
          >
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span
                className={`font-mono text-xs sm:text-sm font-black ${
                  isJewellery ? "text-[#1B1E26]" : "text-[#161B26]"
                }`}
              >
                ₹{prod.price.toLocaleString("en-IN")}
              </span>
              {hasDiscount && (
                <span className="font-mono text-[10px] sm:text-xs text-[#7B8294] line-through truncate">
                  ₹{prod.compareAtPrice!.toLocaleString("en-IN")}
                </span>
              )}
            </div>
            <span
              className={`text-[10px] sm:text-xs font-bold shrink-0 group-hover:translate-x-0.5 transition-transform ${
                isJewellery ? "text-[#9A7732]" : "text-[#A45D3D]"
              }`}
            >
              View →
            </span>
          </div>
        </div>
      </Link>
    );
  };

  return (
    <section
      aria-labelledby={headingId}
      className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-5 sm:space-y-7"
    >
      <ScrollReveal direction="up" distance={20}>
        <div
          className={`flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b pb-4 ${
            isJewellery ? "border-[#E0E3EB]" : "border-[#E5DFD5]"
          }`}
        >
          <div className="space-y-1">
            <span
              className={`text-[10px] sm:text-xs font-extrabold uppercase tracking-[0.2em] block ${
                isJewellery ? "text-[#9A7732]" : "text-[#A45D3D]"
              }`}
            >
              {badgeLabel}
            </span>
            <h2
              id={headingId}
              className={`font-display text-2xl sm:text-3xl font-bold tracking-tight ${
                isJewellery ? "text-[#1B1E26]" : "text-[#161B26]"
              }`}
            >
              {resolvedHeading}
            </h2>
            <p
              className={`text-xs max-w-xl ${
                isJewellery ? "text-[#525866]" : "text-[#5F687B]"
              }`}
            >
              {resolvedSubtitle}
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0 self-start sm:self-end">
            <div className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-white p-1 shadow-2xs">
              <button
                type="button"
                onClick={() => stepScroll(-1)}
                aria-label="Scroll new arrivals backward"
                aria-controls={trackId}
                className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-[#1B1E26] hover:bg-black/5 active:scale-95 transition-all cursor-pointer"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-controls={trackId}
                aria-label={
                  isPausedByUser
                    ? "Play continuous new arrivals scroll"
                    : "Pause continuous new arrivals scroll"
                }
                className={`px-2.5 h-7 rounded-full flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer active:scale-95 ${
                  isJewellery
                    ? "bg-[#F5F6FA] text-[#1B1E26] hover:bg-[#EFE2BF]"
                    : "bg-[#F8F5F0] text-[#161B26] hover:bg-[#F3E2D6]"
                }`}
              >
                <span aria-hidden="true">{isPausedByUser ? "▶" : "❚❚"}</span>
                <span>{isPausedByUser ? "Play" : "Pause"}</span>
              </button>
              <button
                type="button"
                onClick={() => stepScroll(1)}
                aria-label="Scroll new arrivals forward"
                aria-controls={trackId}
                className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-[#1B1E26] hover:bg-black/5 active:scale-95 transition-all cursor-pointer"
              >
                ›
              </button>
            </div>

            <Link
              href={resolvedViewAllHref}
              prefetch={true}
              className={`text-[11px] sm:text-xs font-bold uppercase tracking-wider hover:underline flex items-center gap-1 transition-colors whitespace-nowrap ${
                isJewellery
                  ? "text-[#9A7732] hover:text-[#1B1E26]"
                  : "text-[#161B26] hover:text-[#A45D3D]"
              }`}
            >
              <span>{viewAllLabel}</span>
              <span>→</span>
            </Link>
          </div>
        </div>
      </ScrollReveal>

      <div
        className="luxury-3d-stage relative"
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
        onFocus={() => setIsFocusWithin(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setIsFocusWithin(false);
          }
        }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
      >
        <div
          id={trackId}
          ref={scrollerRef}
          role="region"
          aria-label={resolvedHeading}
          className="luxury-marquee-strip luxury-marquee-fade flex flex-nowrap items-stretch gap-3 sm:gap-5 py-3 px-4 sm:px-6 overflow-x-auto"
        >
          {items.map((prod, idx) => renderCard(prod, idx, false))}
          {shouldDuplicate &&
            items.map((prod, idx) => renderCard(prod, idx, true))}
        </div>
      </div>
    </section>
  );
}
