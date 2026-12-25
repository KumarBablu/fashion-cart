"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { normalizeImageUrl } from "@/lib/utils/imageUrl";
import { formatINR } from "@/lib/format";

type StoryProduct = {
  id: string;
  name: string;
  slug: string;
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
};

const STORY_TEMPLATES: StorySlide[] = [
  {
    id: "golden-hour",
    kicker: "From workdays to soirée evenings",
    headline: "THE GOLDEN HOUR EDIT",
    occasionLabel: "Weekend Brunch",
    toneGradient: "from-[#1A2133]/85 via-[#212A42]/55 to-[#121622]/92",
    coverImage: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=800&auto=format&fit=crop&q=85",
    href: "/shop?store=jewellery&occasion=Cocktail",
  },
  {
    id: "silver-poise",
    kicker: "Cool brilliance for modern drapes",
    headline: "SILVER & SPARKLE",
    occasionLabel: "Evening Gala",
    toneGradient: "from-[#1F242D]/85 via-[#3B4252]/50 to-[#14171F]/92",
    coverImage: "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=800&auto=format&fit=crop&q=85",
    href: "/shop?store=jewellery&colour=Silver",
  },
  {
    id: "bridal-radiance",
    kicker: "Heirloom silhouettes reimagined",
    headline: "ROYAL CEREMONY",
    occasionLabel: "Wedding & Phere",
    toneGradient: "from-[#2A2218]/85 via-[#4A3B23]/48 to-[#19150E]/92",
    coverImage: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800&auto=format&fit=crop&q=85",
    href: "/shop?store=jewellery&occasion=Bridal",
  },
  {
    id: "festive-grace",
    kicker: "Lustrous accents that move with you",
    headline: "FESTIVE LUMINESCENCE",
    occasionLabel: "Sangeet & Celebration",
    toneGradient: "from-[#23262E]/85 via-[#4B4436]/52 to-[#171921]/92",
    coverImage: "https://images.unsplash.com/photo-1630019852942-f89202989a59?w=800&auto=format&fit=crop&q=85",
    href: "/shop?store=jewellery&occasion=Festive",
  },
  {
    id: "everyday-sculpt",
    kicker: "Effortless minimalism, daily shine",
    headline: "SIGNATURE STACKS",
    occasionLabel: "Daily Poise",
    toneGradient: "from-[#1D222B]/85 via-[#303645]/52 to-[#14171E]/92",
    coverImage: "https://images.unsplash.com/photo-1602173574767-37ac01994b2a?w=800&auto=format&fit=crop&q=85",
    href: "/shop?store=jewellery&category=bangles-kadas",
  },
];

export default function JewelleryStylingCarousel({
  products = [],
}: {
  products?: StoryProduct[];
}) {
  const [activeIndex, setActiveIndex] = useState(2);
  const [isPaused, setIsPaused] = useState(false);

  const count = STORY_TEMPLATES.length;

  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 5500);
    return () => clearInterval(timer);
  }, [isPaused, count]);

  function prev() {
    setActiveIndex((i) => (i - 1 + count) % count);
  }

  function next() {
    setActiveIndex((i) => (i + 1) % count);
  }

  function getOffset(index: number) {
    let diff = index - activeIndex;
    if (diff > Math.floor(count / 2)) diff -= count;
    if (diff < -Math.floor(count / 2)) diff += count;
    return diff;
  }

  // Pair 2 real products per story card cleanly
  function getProductsForSlide(slideIdx: number): StoryProduct[] {
    if (!products.length) return [];
    const first = products[(slideIdx * 2) % products.length];
    const second = products[(slideIdx * 2 + 1) % products.length];
    if (first.id === second.id) return [first];
    return [first, second];
  }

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
            Gold and silver pairings curated for every moment, celebration, and mood
          </p>
        </div>

        {/* Layered 3D Carousel Stage */}
        <div className="luxury-3d-stage relative h-[365px] sm:h-[495px] flex items-center justify-center touch-pan-y">
          {/* Left Circular Arrow */}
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

          {/* Cards Track */}
          <div className="relative w-full max-w-[960px] h-full flex items-center justify-center">
            {STORY_TEMPLATES.map((story, idx) => {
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

              const slideProducts = getProductsForSlide(idx);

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
                      <h3 className="font-display text-sm sm:text-xl font-semibold tracking-[0.07em] text-[#F7EED7] leading-tight px-1 sm:px-2">
                        {story.headline}
                      </h3>

                      <Link
                        href={story.href}
                        onClick={(e) => {
                          if (!isActive) e.preventDefault();
                        }}
                        className="relative w-28 h-32 sm:w-44 sm:h-48 rounded-xl sm:rounded-2xl p-[2px] bg-gradient-to-br from-[#D9BE80] via-[#E5E8F0] to-[#B89348] shadow-xl group block"
                      >
                        <div className="relative h-full w-full rounded-[10px] sm:rounded-[14px] overflow-hidden bg-[#181B22]">
                          <Image
                            src={
                              normalizeImageUrl(slideProducts[0]?.images?.[0]?.imageUrl) ||
                              story.coverImage
                            }
                            alt={story.occasionLabel}
                            fill
                            sizes="180px"
                            className="object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        </div>
                      </Link>

                      <span className="font-display italic text-sm text-[#E7EAF1] tracking-wide">
                        {story.occasionLabel}
                      </span>
                    </div>

                    {/* Bottom Mini Shoppable Product Cards + Story Progress Segments */}
                    <div className="space-y-2.5">
                      {isActive && slideProducts.length > 0 && (
                        <div className="grid grid-cols-2 gap-2">
                          {slideProducts.map((prod) => {
                            const thumb =
                              normalizeImageUrl(prod.images?.[0]?.imageUrl) || story.coverImage;
                            const price = prod.variants?.[0]?.price
                              ? formatINR(Number(prod.variants[0].price))
                              : null;
                            return (
                              <Link
                                key={prod.id}
                                href={`/products/${prod.slug}?store=jewellery`}
                                className="flex items-center gap-2 p-1.5 rounded-xl bg-black/55 backdrop-blur-md border border-white/20 hover:border-[#D9BE80] transition-all group"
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

                      {/* Bottom Progress Bar Segments */}
                      <div className="flex items-center gap-1.5 px-1">
                        {STORY_TEMPLATES.map((seg, sIdx) => (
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
        </div>
      </div>
    </section>
  );
}
