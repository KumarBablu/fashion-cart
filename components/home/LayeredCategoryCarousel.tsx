"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { normalizeImageUrl } from "@/lib/utils/imageUrl";
import { formatINR } from "@/lib/format";

export type CategorySlideItem = {
  id: string;
  name: string;
  slug: string;
  imageUrl?: string | null;
  tagline?: string | null;
  badge?: string | null;
  children?: { id: string; name: string; slug: string }[];
};

export type CategoryProductPreview = {
  id: string;
  name: string;
  slug: string;
  category?: { id: string; name: string; slug: string } | null;
  images?: { imageUrl: string; altText?: string | null }[];
  variants?: { price: number | string }[];
};

type VariantTheme = {
  pillClass: string;
  dotClass: string;
  headingClass: string;
  subtitleClass: string;
  arrowHoverBorder: string;
  activeRing: string;
  headlineColor: string;
  frameBorderGradient: string;
  occasionLinkColor: string;
  productHoverBorder: string;
  priceColor: string;
  progressFillGradient: string;
  dotAccent: string;
  focusOutline: string;
  toneGradients: string[];
  fallbackCovers: string[];
};

const VARIANT_THEMES: Record<"jewellery" | "garments", VariantTheme> = {
  jewellery: {
    pillClass: "bg-gradient-to-r from-[#F6EFE0] to-[#ECEEF4] text-[#7D5E20] border-[#DDD5C1]",
    dotClass: "bg-[#B89348]",
    headingClass: "text-[#1B1E26]",
    subtitleClass: "text-[#7B8294]",
    arrowHoverBorder: "hover:border-[#B89348]",
    activeRing: "ring-2 ring-[#C5A059]/60",
    headlineColor: "text-[#F7EED7]",
    frameBorderGradient: "from-[#D9BE80] via-[#E5E8F0] to-[#B89348]",
    occasionLinkColor: "text-[#E7EAF1] hover:text-[#F7EED7]",
    productHoverBorder: "hover:border-[#D9BE80]",
    priceColor: "text-[#F2E3BF]",
    progressFillGradient: "from-[#D9BE80] to-[#F0F2F7]",
    dotAccent: "bg-[#E8D4A2]",
    focusOutline: "focus-visible:outline-[#1B1E26]",
    toneGradients: [
      "from-[#1A2133]/85 via-[#212A42]/55 to-[#121622]/92",
      "from-[#1F242D]/85 via-[#3B4252]/50 to-[#14171F]/92",
      "from-[#2A2218]/85 via-[#4A3B23]/48 to-[#19150E]/92",
      "from-[#23262E]/85 via-[#4B4436]/52 to-[#171921]/92",
      "from-[#1D222B]/85 via-[#303645]/52 to-[#14171E]/92",
    ],
    fallbackCovers: [
      "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1630019852942-f89202989a59?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1602173574767-37ac01994b2a?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=800&auto=format&fit=crop&q=85",
    ],
  },
  garments: {
    pillClass: "bg-gradient-to-r from-[#F8EFE8] to-[#F3ECE4] text-[#7C3F23] border-[#DFCBBF]",
    dotClass: "bg-[#A45D3D]",
    headingClass: "text-[#161B26]",
    subtitleClass: "text-[#5F6674]",
    arrowHoverBorder: "hover:border-[#A45D3D]",
    activeRing: "ring-2 ring-[#C78D6D]/65",
    headlineColor: "text-[#FAF4EE]",
    frameBorderGradient: "from-[#E6C4AD] via-[#FAF6F1] to-[#A45D3D]",
    occasionLinkColor: "text-[#EFE7DF] hover:text-[#FAF4EE]",
    productHoverBorder: "hover:border-[#E6C4AD]",
    priceColor: "text-[#F5D9C6]",
    progressFillGradient: "from-[#E6C4AD] to-[#FAF4EE]",
    dotAccent: "bg-[#E6C4AD]",
    focusOutline: "focus-visible:outline-[#111D32]",
    toneGradients: [
      "from-[#111D32]/86 via-[#1E2E4A]/56 to-[#0B1220]/94",
      "from-[#271915]/86 via-[#4B2D22]/54 to-[#140C0A]/94",
      "from-[#19202B]/86 via-[#2F3B4D]/52 to-[#0F131A]/94",
      "from-[#231D1A]/86 via-[#483A33]/52 to-[#14100E]/94",
      "from-[#161E29]/86 via-[#273447]/54 to-[#0D1219]/94",
    ],
    fallbackCovers: [
      "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=800&auto=format&fit=crop&q=85",
    ],
  },
};

export default function LayeredCategoryCarousel({
  store = "garments",
  badgeLabel,
  heading,
  subtitle,
  headingId,
  categories = [],
  products = [],
}: {
  store?: "garments" | "jewellery";
  badgeLabel: string;
  heading: string;
  subtitle: string;
  headingId: string;
  categories: CategorySlideItem[];
  products?: CategoryProductPreview[];
}) {
  const theme = VARIANT_THEMES[store];
  const count = categories.length;
  const initialIndex = count >= 5 ? Math.floor(count / 2) : count >= 3 ? 1 : 0;
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [isPaused, setIsPaused] = useState(false);
  const [liveStatus, setLiveStatus] = useState("");
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const hasInteractedRef = useRef(false);
  const touchStartXRef = useRef<number | null>(null);

  function safeImageSrc(src: string | undefined | null, fallback: string): string {
    const normalized = normalizeImageUrl(src);
    if (!normalized || failedUrls[normalized]) return fallback;
    return normalized;
  }

  function markImageFailed(src: string) {
    setFailedUrls((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  }

  useEffect(() => {
    if (count <= 1 || isPaused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 5500);
    return () => clearInterval(timer);
  }, [isPaused, count]);

  useEffect(() => {
    if (!hasInteractedRef.current || count === 0) return;
    const activeCat = categories[activeIndex];
    if (activeCat) {
      setLiveStatus(`Category ${activeIndex + 1} of ${count}: ${activeCat.name}`);
    }
  }, [activeIndex, categories, count]);

  if (count === 0) return null;

  function goTo(index: number) {
    hasInteractedRef.current = true;
    setActiveIndex(((index % count) + count) % count);
  }

  function prev() {
    goTo(activeIndex - 1);
  }

  function next() {
    goTo(activeIndex + 1);
  }

  function getOffset(index: number) {
    let diff = index - activeIndex;
    if (count > 2) {
      if (diff > Math.floor(count / 2)) diff -= count;
      if (diff < -Math.floor(count / 2)) diff += count;
    }
    return diff;
  }

  function getProductsForCategory(cat: CategorySlideItem): CategoryProductPreview[] {
    if (!products.length) return [];
    const childIds = new Set((cat.children || []).map((c) => c.id));
    const childSlugs = new Set((cat.children || []).map((c) => c.slug));
    const directMatches = products.filter(
      (p) =>
        p.category?.id === cat.id ||
        p.category?.slug === cat.slug ||
        (p.category?.id && childIds.has(p.category.id)) ||
        (p.category?.slug && childSlugs.has(p.category.slug))
    );

    return directMatches.slice(0, 2);
  }

  function getOffsetTransform(offset: number) {
    const abs = Math.abs(offset);
    const translateX =
      offset === 0
        ? "0%"
        : offset === -1
        ? "-54%"
        : offset === 1
        ? "54%"
        : offset === -2
        ? "-100%"
        : "100%";
    const rotateY =
      offset === 0
        ? "0deg"
        : offset === -1
        ? "11deg"
        : offset === 1
        ? "-11deg"
        : offset === -2
        ? "18deg"
        : "-18deg";
    const scale = offset === 0 ? 1 : abs === 1 ? 0.82 : 0.68;
    const opacity = offset === 0 ? 1 : abs === 1 ? 0.86 : 0.45;
    const zIndex = 30 - abs * 10;
    return { translateX, rotateY, scale, opacity, zIndex };
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    const target = e.target as HTMLElement;
    if (target.closest("a, input, select, textarea")) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      prev();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      next();
    }
  }

  const categoryQueryPrefix =
    store === "jewellery" ? "/shop?store=jewellery&category=" : "/shop?category=";
  const productQuerySuffix = store === "jewellery" ? "?store=jewellery" : "";

  return (
    <section
      className="relative overflow-hidden py-4 sm:py-8"
      aria-roledescription="carousel"
      aria-labelledby={headingId}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Heading */}
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.22em] border ${theme.pillClass}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${theme.dotClass}`} />
            {badgeLabel}
          </span>
          <h2
            id={headingId}
            className={`font-display text-2xl sm:text-4xl font-semibold tracking-tight ${theme.headingClass}`}
          >
            {heading}
          </h2>
          <p className={`text-xs sm:text-sm ${theme.subtitleClass}`}>
            {subtitle}
          </p>
        </div>

        {/* Layered 3D Carousel Stage */}
        <div
          className="luxury-3d-stage relative h-[365px] sm:h-[495px] flex items-center justify-center touch-pan-y"
          tabIndex={0}
          onKeyDown={handleKeyDown}
          onTouchStart={(e) => {
            touchStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartXRef.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
            const delta = endX - touchStartXRef.current;
            touchStartXRef.current = null;
            if (Math.abs(delta) >= 40) {
              if (delta > 0) prev();
              else next();
            }
          }}
        >
          {/* Left Circular Arrow */}
          {count > 1 && (
            <button
              type="button"
              onClick={prev}
              aria-label={`Previous ${store} category`}
              className={`absolute left-1 sm:left-4 lg:left-8 z-30 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white/95 border border-[#D4D8E3] ${theme.arrowHoverBorder} text-[#4E5566] hover:text-[#1B1E26] shadow-md flex items-center justify-center transition-all cursor-pointer active:scale-90 touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-3 ${theme.focusOutline}`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
          )}

          {/* Cards Track */}
          <div className="relative w-full max-w-[960px] h-full flex items-center justify-center">
            {categories.map((cat, idx) => {
              const offset = getOffset(idx);
              const absOffset = Math.abs(offset);
              const isActive = offset === 0;
              const isVisible = absOffset <= 2;

              if (!isVisible) return null;

              const { translateX, rotateY, scale, opacity, zIndex } = getOffsetTransform(offset);
              const toneGradient = theme.toneGradients[idx % theme.toneGradients.length];
              const fallbackCover = theme.fallbackCovers[idx % theme.fallbackCovers.length];
              const slideProducts = getProductsForCategory(cat);
              const firstProdImg = slideProducts[0]?.images?.[0]?.imageUrl;
              const coverSrc = safeImageSrc(cat.imageUrl || firstProdImg, fallbackCover);
              const previewImgSrc = safeImageSrc(cat.imageUrl || firstProdImg, fallbackCover);

              const kickerText =
                cat.tagline ||
                (cat.children && cat.children.length > 0
                  ? cat.children
                      .slice(0, 2)
                      .map((c) => c.name)
                      .join(" • ")
                  : "Curated Boutique Collection");

              const occasionLabel =
                cat.badge || cat.children?.[0]?.name || "Explore Collection";

              return (
                <div
                  key={cat.id}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${idx + 1} of ${count}: ${cat.name}`}
                  onClick={() => {
                    if (!isActive) goTo(idx);
                  }}
                  style={{
                    transform: `perspective(1200px) translateX(${translateX}) scale(${scale}) rotateY(${rotateY})`,
                    opacity,
                    zIndex,
                  }}
                  className={`absolute top-1/2 -translate-y-1/2 w-[212px] sm:w-[295px] h-[340px] sm:h-[465px] rounded-2xl sm:rounded-3xl overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                    isActive
                      ? `shadow-[0_24px_54px_-14px_rgba(27,30,38,0.44)] ${theme.activeRing} cursor-default`
                      : absOffset === 1
                      ? "shadow-[0_16px_32px_-12px_rgba(27,30,38,0.3)] ring-1 ring-white/25 cursor-pointer"
                      : "shadow-[0_16px_32px_-12px_rgba(27,30,38,0.28)] ring-1 ring-white/20 cursor-pointer hidden sm:block"
                  }`}
                >
                  {/* Full-bleed background visual */}
                  <Image
                    src={coverSrc}
                    alt={cat.name}
                    fill
                    sizes="320px"
                    onError={() => markImageFailed(coverSrc)}
                    className="object-cover"
                  />
                  {/* Metallic Atmospheric Gradient Overlay */}
                  <div className={`absolute inset-0 bg-gradient-to-b ${toneGradient}`} />

                  {/* Inner Frame Content */}
                  <div className="relative z-10 h-full flex flex-col justify-between p-3 sm:p-4 text-white">
                    {/* Top Label Bar */}
                    <div className="flex items-center justify-between gap-2 text-[9px] sm:text-[10px] text-white/85">
                      <span className="truncate font-medium tracking-wide">{kickerText}</span>
                      <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center shrink-0">
                        <span className={`w-1.5 h-1.5 rounded-full ${theme.dotAccent}`} />
                      </span>
                    </div>

                    {/* Center Editorial Headline & Framed Category Preview */}
                    <div className="flex flex-col items-center text-center space-y-2 sm:space-y-3 my-auto">
                      <h3
                        className={`font-display text-sm sm:text-xl font-semibold tracking-[0.07em] uppercase ${theme.headlineColor} leading-tight px-1 sm:px-2 line-clamp-2`}
                      >
                        {cat.name}
                      </h3>

                      <Link
                        href={`${categoryQueryPrefix}${cat.slug}`}
                        prefetch={true}
                        onClick={(e) => {
                          if (!isActive) e.preventDefault();
                        }}
                        tabIndex={isActive ? 0 : -1}
                        className={`relative w-28 h-32 sm:w-44 sm:h-48 rounded-xl sm:rounded-2xl p-[2px] bg-gradient-to-br ${theme.frameBorderGradient} shadow-xl group block focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#F7EED7]`}
                      >
                        <div className="relative h-full w-full rounded-[10px] sm:rounded-[14px] overflow-hidden bg-[#181B22]">
                          <Image
                            src={previewImgSrc}
                            alt={cat.name}
                            fill
                            sizes="180px"
                            onError={() => markImageFailed(previewImgSrc)}
                            className="object-cover group-hover:scale-105 transition-transform duration-500 motion-reduce:transition-none"
                          />
                        </div>
                      </Link>

                      <Link
                        href={`${categoryQueryPrefix}${cat.slug}`}
                        prefetch={true}
                        onClick={(e) => {
                          if (!isActive) e.preventDefault();
                        }}
                        tabIndex={isActive ? 0 : -1}
                        className={`font-display italic text-xs sm:text-sm tracking-wide transition-colors ${theme.occasionLinkColor}`}
                      >
                        {occasionLabel} →
                      </Link>
                    </div>

                    {/* Bottom Mini Shoppable Product Cards + Story Progress Segments */}
                    <div className="space-y-1.5">
                      {isActive && slideProducts.length > 0 && (
                        <div className={`grid gap-2 ${slideProducts.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
                          {slideProducts.map((prod) => {
                            const thumb = safeImageSrc(prod.images?.[0]?.imageUrl, fallbackCover);
                            const price = prod.variants?.[0]?.price
                              ? formatINR(Number(prod.variants[0].price))
                              : null;
                            return (
                              <Link
                                key={prod.id}
                                href={`/products/${prod.slug}${productQuerySuffix}`}
                                className={`flex items-center gap-2 p-1.5 rounded-xl bg-black/55 backdrop-blur-md border border-white/20 ${theme.productHoverBorder} transition-all group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F7EED7]`}
                              >
                                <span className="relative w-9 h-9 rounded-lg overflow-hidden bg-white shrink-0">
                                  <Image
                                    src={thumb}
                                    alt={prod.name}
                                    fill
                                    sizes="36px"
                                    onError={() => markImageFailed(thumb)}
                                    className="object-cover"
                                  />
                                </span>
                                <span className="min-w-0 flex-1 text-left">
                                  <span className="block text-[9px] font-semibold text-white line-clamp-1 leading-tight">
                                    {prod.name}
                                  </span>
                                  {price && (
                                    <span className={`block text-[9px] font-mono font-bold mt-0.5 ${theme.priceColor}`}>
                                      {price}
                                    </span>
                                  )}
                                </span>
                              </Link>
                            );
                          })}
                        </div>
                      )}
                      {isActive && slideProducts.length === 0 && (
                        <Link
                          href={`${categoryQueryPrefix}${cat.slug}`}
                          prefetch={true}
                          className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-black/45 backdrop-blur-md border border-white/20 ${theme.productHoverBorder} text-[10px] font-bold uppercase tracking-wider text-white transition-all`}
                        >
                          <span>Explore {cat.name}</span>
                          <span>→</span>
                        </Link>
                      )}

                      {/* Bottom Progress Bar Segments */}
                      <nav className="flex items-center gap-1.5 px-1" aria-label={`Choose a ${store} category`}>
                        {categories.map((seg, sIdx) => {
                          const isCurrentSeg = sIdx === activeIndex;
                          return (
                            <button
                              key={seg.id}
                              type="button"
                              aria-label={`View ${seg.name} (${sIdx + 1} of ${count})`}
                              aria-current={isCurrentSeg ? "true" : undefined}
                              onClick={(e) => {
                                e.stopPropagation();
                                goTo(sIdx);
                              }}
                              className="py-2 flex-1 flex items-center cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F7EED7] rounded-sm"
                            >
                              <span
                                className={`block w-full rounded-full overflow-hidden transition-all ${
                                  isCurrentSeg ? "h-[4px] bg-white/35" : "h-[3px] bg-white/25"
                                }`}
                              >
                                {isCurrentSeg && isActive && (
                                  <span
                                    key={`cat-seg-${store}-${activeIndex}`}
                                    className={`block h-full bg-gradient-to-r ${theme.progressFillGradient}`}
                                    style={{
                                      animation: isPaused
                                        ? "none"
                                        : "carouselProgress 5500ms linear forwards",
                                      width: isPaused ? "100%" : undefined,
                                    }}
                                  />
                                )}
                                {sIdx < activeIndex && isActive && (
                                  <span className="block h-full w-full bg-[#E5E8F0]/80" />
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </nav>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Circular Arrow */}
          {count > 1 && (
            <button
              type="button"
              onClick={next}
              aria-label={`Next ${store} category`}
              className={`absolute right-1 sm:right-4 lg:right-8 z-30 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white/95 border border-[#D4D8E3] ${theme.arrowHoverBorder} text-[#4E5566] hover:text-[#1B1E26] shadow-md flex items-center justify-center transition-all cursor-pointer active:scale-90 touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-3 ${theme.focusOutline}`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          )}
        </div>

        {/* Visually Hidden Live Slide Announcement */}
        <p className="sr-only" role="status" aria-live="polite">
          {liveStatus}
        </p>
      </div>
    </section>
  );
}
