"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";

type StoryProduct = {
  id: string;
  name: string;
  slug: string;
  category?: { id?: string; name?: string | null; slug?: string | null } | null;
  dynamicPricing?: { displayPrice?: number | null } | null;
  images?: { imageUrl: string; altText?: string | null }[];
  variants?: { price: number | string }[];
};

type StorySlide = {
  id: string;
  kicker: string;
  headline: string;
  occasionLabel: string;
  toneGradient: string;
  coverImage: string;
  href: string;
  ctaLabel?: string;
};

const TONE_GRADIENTS = [
  "from-[#1A2133]/85 via-[#212A42]/55 to-[#121622]/92",
  "from-[#1F242D]/85 via-[#3B4252]/50 to-[#14171F]/92",
  "from-[#2A2218]/85 via-[#4A3B23]/48 to-[#19150E]/92",
  "from-[#23262E]/85 via-[#4B4436]/52 to-[#171921]/92",
  "from-[#1D222B]/85 via-[#303645]/52 to-[#14171E]/92",
];

const STORY_TEMPLATES: StorySlide[] = [
  {
    id: "golden-hour",
    kicker: "From workdays to soirée evenings",
    headline: "THE GOLDEN HOUR EDIT",
    occasionLabel: "Weekend Brunch",
    toneGradient: TONE_GRADIENTS[0],
    coverImage: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=800&auto=format&fit=crop&q=85",
    href: "/shop?store=jewellery&occasion=Cocktail",
  },
  {
    id: "silver-poise",
    kicker: "Cool brilliance for modern drapes",
    headline: "SILVER & SPARKLE",
    occasionLabel: "Evening Gala",
    toneGradient: TONE_GRADIENTS[1],
    coverImage: "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=800&auto=format&fit=crop&q=85",
    href: "/shop?store=jewellery&colour=Silver",
  },
  {
    id: "bridal-radiance",
    kicker: "Heirloom silhouettes reimagined",
    headline: "ROYAL CEREMONY",
    occasionLabel: "Wedding & Phere",
    toneGradient: TONE_GRADIENTS[2],
    coverImage: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800&auto=format&fit=crop&q=85",
    href: "/shop?store=jewellery&occasion=Bridal",
  },
  {
    id: "festive-grace",
    kicker: "Lustrous accents that move with you",
    headline: "FESTIVE LUMINESCENCE",
    occasionLabel: "Sangeet & Celebration",
    toneGradient: TONE_GRADIENTS[3],
    coverImage: "https://images.unsplash.com/photo-1630019852942-f89202989a59?w=800&auto=format&fit=crop&q=85",
    href: "/shop?store=jewellery&occasion=Festive",
  },
  {
    id: "everyday-sculpt",
    kicker: "Effortless minimalism, daily shine",
    headline: "SIGNATURE STACKS",
    occasionLabel: "Daily Poise",
    toneGradient: TONE_GRADIENTS[4],
    coverImage: "https://images.unsplash.com/photo-1602173574767-37ac01994b2a?w=800&auto=format&fit=crop&q=85",
    href: "/shop?store=jewellery&occasion=Daily",
  },
];

export default function JewelleryStylingCarousel({
  products = [],
  segment,
}: {
  products?: StoryProduct[];
  segment?: string | null;
}) {
  const [isPaused, setIsPaused] = useState(false);

  function withSegment(baseHref: string) {
    if (!segment || !baseHref.startsWith("/shop")) return baseHref;
    const sep = baseHref.includes("?") ? "&" : "?";
    return `${baseHref}${sep}segment=${encodeURIComponent(segment)}`;
  }

  // Build slides dynamically from the active segment's real products so Gold / Silver / Artificial
  // only showcase imagery & pieces tagged under that chosen collection.
  const productSlides: StorySlide[] = products
    .filter((p) => Boolean(p.images?.[0]?.imageUrl))
    .slice(0, 6)
    .map((prod, idx) => {
      const priceVal = Number(prod.dynamicPricing?.displayPrice ?? prod.variants?.[0]?.price ?? 0);
      const priceText =
        priceVal > 0 ? `₹${Math.round(priceVal).toLocaleString("en-IN")}` : null;
      const segBadge =
        segment === "gold"
          ? "Hallmark Gold Edit"
          : segment === "silver"
          ? "925 Sterling Silver"
          : segment === "artificial"
          ? "Fine Fashion"
          : "Curated Jewellery";

      return {
        id: prod.id,
        kicker: prod.category?.name || segBadge,
        headline: prod.name.toUpperCase(),
        occasionLabel: priceText ? `${prod.category?.name || segBadge} · ${priceText}` : prod.category?.name || segBadge,
        toneGradient: TONE_GRADIENTS[idx % TONE_GRADIENTS.length],
        coverImage: prod.images![0].imageUrl,
        href: `/products/${prod.slug}?store=jewellery`,
        ctaLabel: "View Piece",
      };
    });

  const slides = segment && productSlides.length > 0 ? productSlides : productSlides.length >= 3 ? productSlides : STORY_TEMPLATES;
  const count = slides.length;
  const defaultIdx = count >= 5 ? 2 : count >= 3 ? 1 : 0;
  const [activeIndex, setActiveIndex] = useState(defaultIdx);

  useEffect(() => {
    setActiveIndex((prev) => (prev >= count ? 0 : prev));
  }, [count]);

  useEffect(() => {
    if (count <= 1 || isPaused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 5500);
    return () => clearInterval(timer);
  }, [isPaused, count]);

  if (count === 0) return null;

  function prev() {
    setActiveIndex((i) => (i - 1 + count) % count);
  }

  function next() {
    setActiveIndex((i) => (i + 1) % count);
  }

  function getOffset(index: number) {
    let diff = index - activeIndex;
    if (count > 2) {
      if (diff > Math.floor(count / 2)) diff -= count;
      if (diff < -Math.floor(count / 2)) diff += count;
    }
    return diff;
  }

  const sectionSubtitle =
    segment === "gold"
      ? "Handcrafted gold designs curated for weddings, festivities, and heirloom gifting"
      : segment === "silver"
      ? "Sterling 925 silver silhouettes crafted for effortless elegance"
      : segment === "artificial"
      ? "Statement kundan, pearl, and fashion designs curated for every celebration"
      : "Gold and silver pairings curated for every moment, celebration, and mood";

  return (
    <section
      className="relative overflow-hidden py-6 sm:py-10"
      aria-labelledby="styling-edit-heading"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Heading */}
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-[#F6EFE0] to-[#ECEEF4] text-[#7D5E20] text-[10px] font-bold uppercase tracking-[0.22em] border border-[#DDD5C1]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#B89348]" />
            Style Stories
          </span>
          <h2
            id="styling-edit-heading"
            className="font-display text-2xl sm:text-4xl font-semibold text-[#1B1E26] tracking-tight"
          >
            The Styling Edit
          </h2>
          <p className="text-xs sm:text-sm text-[#7B8294]">
            {sectionSubtitle}
          </p>
        </div>

        {/* Layered 3D Carousel Stage */}
        <div className="luxury-3d-stage relative h-[365px] sm:h-[495px] flex items-center justify-center touch-pan-y">
          {/* Left Circular Arrow */}
          {count > 1 && (
            <button
              type="button"
              onClick={prev}
              aria-label="Previous style story"
              className="absolute left-1 sm:left-4 lg:left-8 z-30 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white/95 border border-[#D4D8E3] hover:border-[#B89348] text-[#4E5566] hover:text-[#1B1E26] shadow-md flex items-center justify-center transition-all cursor-pointer active:scale-90 touch-manipulation"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
          )}

          {/* Cards Track */}
          <div className="relative w-full max-w-[960px] h-full flex items-center justify-center">
            {slides.map((story, idx) => {
              const offset = getOffset(idx);
              const absOffset = Math.abs(offset);
              const isActive = offset === 0;
              const isVisible = absOffset <= 2;

              if (!isVisible) return null;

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
              const scale = offset === 0 ? 1 : absOffset === 1 ? 0.82 : 0.68;
              const opacity = offset === 0 ? 1 : absOffset === 1 ? 0.86 : 0.45;
              const zIndex = 30 - absOffset * 10;

              return (
                <div
                  key={story.id}
                  onClick={() => {
                    if (!isActive) setActiveIndex(idx);
                  }}
                  style={{
                    transform: `perspective(1200px) translateX(${translateX}) scale(${scale}) rotateY(${rotateY})`,
                    opacity,
                    zIndex,
                  }}
                  className={`absolute top-1/2 -translate-y-1/2 w-[212px] sm:w-[295px] h-[340px] sm:h-[465px] rounded-2xl sm:rounded-3xl overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                    isActive
                      ? "shadow-[0_24px_54px_-14px_rgba(27,30,38,0.44)] ring-2 ring-[#C5A059]/60 cursor-default"
                      : absOffset === 1
                      ? "shadow-[0_16px_32px_-12px_rgba(27,30,38,0.3)] ring-1 ring-white/25 cursor-pointer"
                      : "shadow-[0_16px_32px_-12px_rgba(27,30,38,0.28)] ring-1 ring-white/20 cursor-pointer hidden sm:block"
                  }`}
                >
                  {/* Full-bleed background visual */}
                  <Image
                    src={story.coverImage}
                    alt={story.headline}
                    fill
                    sizes="320px"
                    className="object-cover"
                  />
                  {/* Metallic Obsidian/Gold-Silver Atmospheric Gradient Overlay */}
                  <div className={`absolute inset-0 bg-gradient-to-b ${story.toneGradient}`} />

                  {/* Inner Frame Content */}
                  <div className="relative z-10 h-full flex flex-col justify-between p-3 sm:p-4 text-white">
                    {/* Top Label Bar */}
                    <div className="flex items-center justify-between gap-2 text-[9px] sm:text-[10px] text-white/85">
                      <span className="truncate font-medium tracking-wide">{story.kicker}</span>
                      <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#E8D4A2]" />
                      </span>
                    </div>

                    {/* Center Editorial Headline & Framed Preview */}
                    <div className="flex flex-col items-center text-center space-y-2 sm:space-y-3 my-auto">
                      <h3 className="font-display text-sm sm:text-lg font-semibold tracking-[0.06em] text-[#F7EED7] leading-tight px-1 sm:px-2 line-clamp-2">
                        {story.headline}
                      </h3>

                      <Link
                        href={withSegment(story.href)}
                        onClick={(e) => {
                          if (!isActive) e.preventDefault();
                        }}
                        className="relative w-28 h-32 sm:w-44 sm:h-48 rounded-xl sm:rounded-2xl p-[2px] bg-gradient-to-br from-[#D9BE80] via-[#E5E8F0] to-[#B89348] shadow-xl group block"
                      >
                        <div className="relative h-full w-full rounded-[10px] sm:rounded-[14px] overflow-hidden bg-[#181B22]">
                          <Image
                            src={story.coverImage}
                            alt={story.occasionLabel}
                            fill
                            sizes="180px"
                            className="object-cover transform-gpu group-hover:scale-105 transition-transform duration-500"
                          />
                        </div>
                      </Link>

                      <span className="font-display italic text-xs sm:text-sm text-[#E7EAF1] tracking-wide line-clamp-1">
                        {story.occasionLabel}
                      </span>
                    </div>

                    {/* Bottom Explore Story CTA + Story Progress Segments */}
                    <div className="space-y-2.5">
                      <Link
                        href={withSegment(story.href)}
                        onClick={(e) => {
                          if (!isActive) e.preventDefault();
                        }}
                        tabIndex={isActive ? 0 : -1}
                        className={`flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl bg-black/50 backdrop-blur-md border border-white/25 hover:border-[#D9BE80] text-[10px] font-bold uppercase tracking-wider text-white text-center leading-tight transition-all ${
                          isActive ? "opacity-100" : "opacity-80 pointer-events-none"
                        }`}
                      >
                        <span>{story.ctaLabel || `Explore ${story.occasionLabel}`}</span>
                        <span className="shrink-0">→</span>
                      </Link>

                      {/* Bottom Progress Bar Segments */}
                      <div className="flex items-center gap-1.5 px-1">
                        {slides.map((seg, sIdx) => (
                          <button
                            key={seg.id}
                            type="button"
                            aria-label={`View story ${sIdx + 1}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveIndex(sIdx);
                            }}
                            className="h-[3px] flex-1 rounded-full bg-white/25 overflow-hidden cursor-pointer"
                          >
                            {sIdx === activeIndex && isActive && (
                              <span
                                key={`seg-${activeIndex}`}
                                className="block h-full bg-gradient-to-r from-[#D9BE80] to-[#F0F2F7]"
                                style={{
                                  animation: isPaused ? "none" : "carouselProgress 5500ms linear forwards",
                                  width: isPaused ? "100%" : undefined,
                                }}
                              />
                            )}
                            {sIdx < activeIndex && isActive && (
                              <span className="block h-full w-full bg-[#E5E8F0]/80" />
                            )}
                          </button>
                        ))}
                      </div>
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
              aria-label="Next style story"
              className="absolute right-1 sm:right-4 lg:right-8 z-30 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white/95 border border-[#D4D8E3] hover:border-[#B89348] text-[#4E5566] hover:text-[#1B1E26] shadow-md flex items-center justify-center transition-all cursor-pointer active:scale-90 touch-manipulation"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
