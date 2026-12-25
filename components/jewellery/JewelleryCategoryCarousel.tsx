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

const TONE_GRADIENTS = [
  "from-[#1A2133]/85 via-[#212A42]/55 to-[#121622]/92",
  "from-[#1F242D]/85 via-[#3B4252]/50 to-[#14171F]/92",
  "from-[#2A2218]/85 via-[#4A3B23]/48 to-[#19150E]/92",
  "from-[#23262E]/85 via-[#4B4436]/52 to-[#171921]/92",
  "from-[#1D222B]/85 via-[#303645]/52 to-[#14171E]/92",
];

const FALLBACK_COVERS = [
  "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800&auto=format&fit=crop&q=85",
  "https://images.unsplash.com/photo-1630019852942-f89202989a59?w=800&auto=format&fit=crop&q=85",
  "https://images.unsplash.com/photo-1611591475836-4188c035626a?w=800&auto=format&fit=crop&q=85",
  "https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=800&auto=format&fit=crop&q=85",
  "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=800&auto=format&fit=crop&q=85",
];

export default function JewelleryCategoryCarousel({
  categories = [],
  products = [],
}: {
  categories: CategorySlideItem[];
  products?: CategoryProductPreview[];
}) {
  const count = categories.length;
  const initialIndex = count >= 3 ? Math.floor(count / 2) : 0;
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [isPaused, setIsPaused] = useState(false);
  const [liveStatus, setLiveStatus] = useState("");
  const hasInteractedRef = useRef(false);
  const touchStartXRef = useRef<number | null>(null);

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

  function getProductsForCategory(cat: CategorySlideItem, slideIdx: number): CategoryProductPreview[] {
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

    if (directMatches.length >= 2) return directMatches.slice(0, 2);

    const pool = [...directMatches];
    for (let i = 0; i < products.length && pool.length < 2; i++) {
      const candidate = products[(slideIdx * 2 + i) % products.length];
      if (!pool.some((p) => p.id === candidate.id)) {
        pool.push(candidate);
      }
    }
    return pool;
  }

  function getOffsetTransform(offset: number) {
    const abs = Math.abs(offset);
    const translateX =
      offset === 0
        ? "0%"
        : offset === -1
        ? "-56%"
        : offset === 1
        ? "56%"
        : offset === -2
        ? "-104%"
        : "104%";
    const scale = offset === 0 ? 1 : abs === 1 ? 0.84 : 0.7;
    const opacity = offset === 0 ? 1 : abs === 1 ? 0.85 : 0.45;
    const zIndex = 30 - abs * 10;
    return { translateX, scale, opacity, zIndex };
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

  return (
    <section
      className="relative overflow-hidden py-4 sm:py-8"
      aria-roledescription="carousel"
      aria-labelledby="explore-jewellery-categories-heading"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Heading */}
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-[#F6EFE0] to-[#ECEEF4] text-[#7D5E20] text-[10px] font-bold uppercase tracking-[0.22em] border border-[#DDD5C1]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#B89348]" />
            Curated Collections
          </span>
          <h2
            id="explore-jewellery-categories-heading"
            className="font-display text-2xl sm:text-4xl font-semibold text-[#1B1E26] tracking-tight"
          >
            Explore Jewellery Categories
          </h2>
          <p className="text-xs sm:text-sm text-[#7B8294]">
            From statement bridal sets to lightweight everyday essentials in gold and silver tones.
          </p>
        </div>

        {/* Layered 3D Carousel Stage */}
        <div
          className="relative h-[470px] sm:h-[510px] flex items-center justify-center touch-pan-y"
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
              aria-label="Previous jewellery category"
              className="absolute left-0 sm:left-4 lg:left-8 z-30 w-10 h-10 rounded-full bg-white/95 border border-[#D4D8E3] hover:border-[#B89348] text-[#4E5566] hover:text-[#1B1E26] shadow-md flex items-center justify-center transition-all cursor-pointer active:scale-90 touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#1B1E26]"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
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

              const { translateX, scale, opacity, zIndex } = getOffsetTransform(offset);
              const toneGradient = TONE_GRADIENTS[idx % TONE_GRADIENTS.length];
              const fallbackCover = FALLBACK_COVERS[idx % FALLBACK_COVERS.length];
              const coverSrc = normalizeImageUrl(cat.imageUrl) || fallbackCover;
              const slideProducts = getProductsForCategory(cat, idx);
              const previewImgSrc =
                normalizeImageUrl(cat.imageUrl) ||
                normalizeImageUrl(slideProducts[0]?.images?.[0]?.imageUrl) ||
                fallbackCover;

              const kickerText =
                cat.children && cat.children.length > 0
                  ? cat.children
                      .slice(0, 2)
                      .map((c) => c.name)
                      .join(" • ")
                  : "Curated Boutique Collection";

              const occasionLabel =
                cat.children?.[0]?.name || "Explore Collection";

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
                    transform: `translateX(${translateX}) scale(${scale})`,
                    opacity,
                    zIndex,
                  }}
                  className={`absolute top-1/2 -translate-y-1/2 w-[265px] sm:w-[300px] h-[440px] sm:h-[475px] rounded-3xl overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                    isActive
                      ? "shadow-[0_28px_60px_-14px_rgba(27,30,38,0.42)] ring-2 ring-[#C5A059]/60 cursor-default"
                      : "shadow-[0_18px_36px_-12px_rgba(27,30,38,0.28)] ring-1 ring-white/25 cursor-pointer hidden sm:block"
                  }`}
                >
                  {/* Full-bleed background visual */}
                  <Image
                    src={coverSrc}
                    alt={cat.name}
                    fill
                    sizes="320px"
                    className="object-cover"
                  />
                  {/* Metallic Obsidian/Gold-Silver Atmospheric Gradient Overlay */}
                  <div className={`absolute inset-0 bg-gradient-to-b ${toneGradient}`} />

                  {/* Inner Frame Content */}
                  <div className="relative z-10 h-full flex flex-col justify-between p-4 text-white">
                    {/* Top Label Bar */}
                    <div className="flex items-center justify-between gap-2 text-[10px] text-white/85">
                      <span className="truncate font-medium tracking-wide">{kickerText}</span>
                      <span className="w-6 h-6 rounded-full bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#E8D4A2]" />
                      </span>
                    </div>

                    {/* Center Editorial Headline & Framed Category Preview */}
                    <div className="flex flex-col items-center text-center space-y-3 my-auto">
                      <h3 className="font-display text-lg sm:text-xl font-semibold tracking-[0.08em] uppercase text-[#F7EED7] leading-tight px-2 line-clamp-2">
                        {cat.name}
                      </h3>

                      <Link
                        href={`/shop?store=jewellery&category=${cat.slug}`}
                        prefetch={true}
                        onClick={(e) => {
                          if (!isActive) e.preventDefault();
                        }}
                        tabIndex={isActive ? 0 : -1}
                        className="relative w-40 h-44 sm:w-44 sm:h-48 rounded-2xl p-[2px] bg-gradient-to-br from-[#D9BE80] via-[#E5E8F0] to-[#B89348] shadow-xl group block focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#F7EED7]"
                      >
                        <div className="relative h-full w-full rounded-[14px] overflow-hidden bg-[#181B22]">
                          <Image
                            src={previewImgSrc}
                            alt={cat.name}
                            fill
                            sizes="180px"
                            className="object-cover group-hover:scale-105 transition-transform duration-500 motion-reduce:transition-none"
                          />
                        </div>
                      </Link>

                      <Link
                        href={`/shop?store=jewellery&category=${cat.slug}`}
                        prefetch={true}
                        onClick={(e) => {
                          if (!isActive) e.preventDefault();
                        }}
                        tabIndex={isActive ? 0 : -1}
                        className="font-display italic text-sm text-[#E7EAF1] hover:text-[#F7EED7] tracking-wide transition-colors"
                      >
                        {occasionLabel} →
                      </Link>
                    </div>

                    {/* Bottom Mini Shoppable Product Cards + Story Progress Segments */}
                    <div className="space-y-1.5">
                      {isActive && slideProducts.length > 0 && (
                        <div className="grid grid-cols-2 gap-2">
                          {slideProducts.map((prod) => {
                            const thumb =
                              normalizeImageUrl(prod.images?.[0]?.imageUrl) || fallbackCover;
                            const price = prod.variants?.[0]?.price
                              ? formatINR(Number(prod.variants[0].price))
                              : null;
                            return (
                              <Link
                                key={prod.id}
                                href={`/products/${prod.slug}?store=jewellery`}
                                className="flex items-center gap-2 p-1.5 rounded-xl bg-black/55 backdrop-blur-md border border-white/20 hover:border-[#D9BE80] transition-all group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F7EED7]"
                              >
                                <span className="relative w-9 h-9 rounded-lg overflow-hidden bg-white shrink-0">
                                  <Image
                                    src={thumb}
                                    alt={prod.name}
                                    fill
                                    sizes="36px"
                                    className="object-cover"
                                  />
                                </span>
                                <span className="min-w-0 flex-1 text-left">
                                  <span className="block text-[9px] font-semibold text-white line-clamp-1 leading-tight">
                                    {prod.name}
                                  </span>
                                  {price && (
                                    <span className="block text-[9px] font-mono font-bold text-[#F2E3BF] mt-0.5">
                                      {price}
                                    </span>
                                  )}
                                </span>
                              </Link>
                            );
                          })}
                        </div>
                      )}

                      {/* Bottom Progress Bar Segments (Accessible 24px+ touch height wrapper) */}
                      <nav className="flex items-center gap-1.5 px-1" aria-label="Choose a jewellery category">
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
                                    key={`cat-seg-${activeIndex}`}
                                    className="block h-full bg-gradient-to-r from-[#D9BE80] to-[#F0F2F7]"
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
              aria-label="Next jewellery category"
              className="absolute right-0 sm:right-4 lg:right-8 z-30 w-10 h-10 rounded-full bg-white/95 border border-[#D4D8E3] hover:border-[#B89348] text-[#4E5566] hover:text-[#1B1E26] shadow-md flex items-center justify-center transition-all cursor-pointer active:scale-90 touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#1B1E26]"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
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
