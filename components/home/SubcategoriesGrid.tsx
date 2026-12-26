"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import ScrollReveal from "@/components/ui/ScrollReveal";
import { normalizeImageUrl } from "@/lib/utils/imageUrl";

export type SubcategoryCardItem = {
  id: string;
  name: string;
  slug: string;
  imageUrl?: string | null;
  parentName: string;
  parentSlug: string;
  parentIcon?: string;
};

const SUB_EDITORIAL_PRESETS: Record<string, { image: string; tag: string; subtitle: string }> = {
  "women-sarees": {
    image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=800&auto=format&fit=crop&q=80",
    tag: "Mulberry Silk",
    subtitle: "Zari & Pure Banarasi Weaves",
  },
  "mulberry-silk-sarees": {
    image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=800&auto=format&fit=crop&q=80",
    tag: "Mulberry Silk",
    subtitle: "Zari & Pure Banarasi Weaves",
  },
  "women-kurti": {
    image: "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=800&auto=format&fit=crop&q=80",
    tag: "Artisanal Kurti",
    subtitle: "Hand-block & Embroidered",
  },
  "women-kurtis": {
    image: "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=800&auto=format&fit=crop&q=80",
    tag: "Artisanal Kurti",
    subtitle: "Hand-block & Embroidered",
  },
  "embroidered-silk-kurtis": {
    image: "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=800&auto=format&fit=crop&q=80",
    tag: "Zardozi Craft",
    subtitle: "Intricate Silk Embroidery",
  },
  "velvet-silk-kurti-sets": {
    image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=800&auto=format&fit=crop&q=80",
    tag: "Micro-Velvet",
    subtitle: "Royal Festive Co-ords",
  },
  "women-dresses": {
    image: "https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?w=800&auto=format&fit=crop&q=80",
    tag: "Gala Edit",
    subtitle: "Anarkalis & Flowing Gowns",
  },
  "anarkali-gala-gowns": {
    image: "https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?w=800&auto=format&fit=crop&q=80",
    tag: "Royal Anarkali",
    subtitle: "Flared Floor-Length Cuts",
  },
  "kurta-sets": {
    image: "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&auto=format&fit=crop&q=80",
    tag: "Complete Set",
    subtitle: "Dupatta & Trousers Included",
  },
  "kurtas-tunics": {
    image: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=800&auto=format&fit=crop&q=80",
    tag: "Everyday Luxury",
    subtitle: "Breathable Silks & Tunics",
  },
  "pure-french-linen-shirts": {
    image: "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&auto=format&fit=crop&q=80",
    tag: "French Linen",
    subtitle: "Master Tailored Breathable Linen",
  },
  "mandarin-collar-shirts": {
    image: "https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?w=800&auto=format&fit=crop&q=80",
    tag: "Bandhgala Cut",
    subtitle: "Mandarin Collar Sartorial Edits",
  },
  "t-shirts": {
    image: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80",
    tag: "Supima Cotton",
    subtitle: "Luxury Heavyweight Polos & Tees",
  },
  "stretch-denim-chinos": {
    image: "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=800&auto=format&fit=crop&q=80",
    tag: "Tailored Denim",
    subtitle: "Italian Chinos & Stretch Denim",
  },
  "cocktail-midi-dresses": {
    image: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&auto=format&fit=crop&q=80",
    tag: "Liquid Satin",
    subtitle: "Evening Silhouettes & Cocktail Gowns",
  },
  "party-wear-silk-tops": {
    image: "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&auto=format&fit=crop&q=80",
    tag: "Contemporary",
    subtitle: "Party Wear Blouses & Silk Tops",
  },
  "kids": {
    image: "https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?w=800&auto=format&fit=crop&q=80",
    tag: "Junior Festive",
    subtitle: "Brocades & Gentle Comfort Sets",
  },

  // Jewellery
  "kundan-chokers": {
    image: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800&auto=format&fit=crop&q=80",
    tag: "24K Kundan",
    subtitle: "Bridal Pearl Choker Sets",
  },
  "temple-haar": {
    image: "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?w=800&auto=format&fit=crop&q=80",
    tag: "Temple Craft",
    subtitle: "Antique Matte Gold Long Haar",
  },
  "royal-jhumkas": {
    image: "https://images.unsplash.com/photo-1630019852942-f89202989a59?w=800&auto=format&fit=crop&q=80",
    tag: "Heirloom Drop",
    subtitle: "Carved Festive Jhumkas",
  },
  chandbalis: {
    image: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=800&auto=format&fit=crop&q=80",
    tag: "Pearl Glow",
    subtitle: "Crescent Festive Earrings",
  },
  "stud-earrings": {
    image: "https://images.unsplash.com/photo-1617038220319-276d3cfab638?w=800&auto=format&fit=crop&q=80",
    tag: "Daily Sparkle",
    subtitle: "American Diamond & Pearl Studs",
  },
  "openable-kadas": {
    image: "https://images.unsplash.com/photo-1602173574767-37ac01994b2a?w=800&auto=format&fit=crop&q=80",
    tag: "Handcrafted",
    subtitle: "Pachi Kundan & Screw Kadas",
  },
  "cocktail-rings": {
    image: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=800&auto=format&fit=crop&q=80",
    tag: "CZ Solitaire",
    subtitle: "Adjustable Soirée Rings",
  },
  "maang-tikka": {
    image: "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?w=800&auto=format&fit=crop&q=80",
    tag: "Bridal Halo",
    subtitle: "Maang Tikka & Matha Patti",
  },
  "royal-kalgi": {
    image: "https://images.unsplash.com/photo-1617038220319-276d3cfab638?w=800&auto=format&fit=crop&q=80",
    tag: "Groom Royal",
    subtitle: "Safa Kalgi & Sherwani Brooches",
  },
  "royal-brooches": {
    image: "https://images.unsplash.com/photo-1617038220319-276d3cfab638?w=800&auto=format&fit=crop&q=80",
    tag: "Groom Royal",
    subtitle: "Safa Kalgi & Sherwani Pins",
  },
};

const GARMENTS_FALLBACKS = [
  "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?w=800&auto=format&fit=crop&q=80",
];

const JEWELLERY_FALLBACKS = [
  "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1630019852942-f89202989a59?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1602173574767-37ac01994b2a?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=800&auto=format&fit=crop&q=80",
];

function getSubcategoryMeta(
  slug: string,
  idx: number,
  customUrl?: string | null,
  parentName?: string,
  isJewellery = false,
  segment?: string | null
) {
  const normalizedCustom = normalizeImageUrl(customUrl);
  const lower = slug.toLowerCase();
  const fallbackPool = isJewellery ? JEWELLERY_FALLBACKS : GARMENTS_FALLBACKS;
  const fallback = fallbackPool[idx % fallbackPool.length];

  const segmentSubtitle =
    segment === "gold"
      ? "Pure Gold Fine Collection"
      : segment === "silver"
      ? "925 Sterling Silver Collection"
      : "24K Plated Signature Edit";

  for (const [key, meta] of Object.entries(SUB_EDITORIAL_PRESETS)) {
    if (lower.includes(key) || key.includes(lower)) {
      return {
        image: normalizedCustom || meta.image,
        fallback,
        tag: meta.tag,
        subtitle: normalizedCustom && segment && segment !== "artificial" ? segmentSubtitle : meta.subtitle,
      };
    }
  }
  return {
    image: normalizedCustom || fallback,
    fallback,
    tag: parentName || (isJewellery ? "Imperial Jewels" : "Haute Couture"),
    subtitle: isJewellery ? segmentSubtitle : "Curated Luxury Edition",
  };
}

export default function SubcategoriesGrid({
  subcategories,
  store = "garments",
  segment,
}: {
  subcategories: SubcategoryCardItem[];
  departments?: { id: string; name: string; slug: string; icon: string }[];
  store?: "garments" | "jewellery";
  segment?: string | null;
}) {
  const headingId = useId();
  const trackId = useId();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const isJewellery = store === "jewellery";

  const syncScrollState = () => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  };

  useEffect(() => {
    syncScrollState();
    const raf = window.requestAnimationFrame(syncScrollState);
    const el = scrollerRef.current;
    let ro: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(syncScrollState);
      ro.observe(el);
    }
    window.addEventListener("resize", syncScrollState);
    return () => {
      window.cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", syncScrollState);
    };
  }, [subcategories.length]);

  if (subcategories.length === 0) return null;

  const scrollRow = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const distance = Math.max(240, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: direction * distance, behavior: "smooth" });
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Centralized Luxury Header (Matches Storefront Carousels & Occasions) */}
      <ScrollReveal direction="up" distance={20}>
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.22em] border ${
              isJewellery
                ? "bg-gradient-to-r from-[#F6EFE0] to-[#ECEEF4] text-[#7D5E20] border-[#DDD5C1]"
                : "bg-gradient-to-r from-[#F8EFE8] to-[#F3ECE4] text-[#7C3F23] border-[#DFCBBF]"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isJewellery ? "bg-[#B89348]" : "bg-[#A45D3D]"
              }`}
            />
            {isJewellery ? "Fine Silhouette Edits" : "Signature Styles"}
          </span>

          <h2
            id={headingId}
            className={`font-display text-2xl sm:text-4xl font-semibold tracking-tight ${
              isJewellery ? "text-[#1B1E26]" : "text-[#161B26]"
            }`}
          >
            Explore Subcategories
          </h2>

          <p
            className={`text-xs sm:text-sm ${
              isJewellery ? "text-[#7B8294]" : "text-[#5F6674]"
            }`}
          >
            {isJewellery
              ? segment === "gold"
                ? "Discover handcrafted hallmarked gold earrings, royal nathnis, and heirloom silhouettes."
                : segment === "silver"
                ? "Explore crisp 925 sterling silver earrings, rings, and everyday essentials."
                : "Discover handcrafted chokers, heritage temple haars, openable kadas, and heirloom bridal silhouettes."
              : "Browse pure Mulberry silk sarees, Zardozi kurtis, French linen shirts, and evening silhouettes."}
          </p>
        </div>
      </ScrollReveal>

      {/* Single-Row 3D Luxury Cards Strip with Left / Right Controls */}
      <div className="luxury-3d-stage relative">
        {/* Left Scroll Button */}
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollRow(-1)}
            aria-label="Show previous subcategories"
            aria-controls={trackId}
            className={`hidden sm:flex absolute left-1 lg:-left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/95 border shadow-lg items-center justify-center text-[#1B1E26] transition-all cursor-pointer active:scale-90 ${
              isJewellery
                ? "border-[#D8DCE6] hover:border-[#B89348] hover:text-[#9A7732]"
                : "border-[#E5DFD5] hover:border-[#A45D3D] hover:text-[#A45D3D]"
            }`}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
        )}

        {/* Single Horizontal Scrollable Track Showing ALL Subcategories */}
        <div
          id={trackId}
          ref={scrollerRef}
          onScroll={syncScrollState}
          role="region"
          aria-labelledby={headingId}
          className="luxury-snap-strip flex flex-nowrap overflow-x-auto no-scrollbar scroll-smooth gap-3 sm:gap-5 -mx-4 px-4 py-3 sm:mx-0 sm:px-2"
        >
          {subcategories.map((sub, idx) => {
            const meta = getSubcategoryMeta(
              sub.slug,
              idx,
              sub.imageUrl,
              sub.parentName,
              isJewellery,
              segment
            );
            const subHref = isJewellery
              ? segment
                ? `/shop?store=jewellery&segment=${encodeURIComponent(segment)}&category=${sub.slug}`
                : `/shop?store=jewellery&category=${sub.slug}`
              : `/shop?category=${sub.slug}`;
            const imgSrc = failedImages[sub.id] ? meta.fallback : meta.image;

            return (
              <Link
                key={sub.id}
                href={subHref}
                prefetch={true}
                className={`luxury-3d-card luxury-card-hover group relative shrink-0 w-[166px] sm:w-[216px] lg:w-[232px] aspect-[3/4] rounded-2xl sm:rounded-3xl overflow-hidden border shadow-md flex flex-col justify-end p-3 sm:p-4 cursor-pointer ${
                  isJewellery
                    ? "bg-[#181B24] border-[#DDE0EA] hover:border-[#C5A059]"
                    : "bg-[#111D32] border-[#E5DFD5] hover:border-[#A45D3D]"
                }`}
              >
                <Image
                  src={imgSrc}
                  alt={sub.name}
                  fill
                  sizes="(max-width: 640px) 166px, (max-width: 1024px) 216px, 232px"
                  onError={() =>
                    setFailedImages((prev) =>
                      prev[sub.id] ? prev : { ...prev, [sub.id]: true }
                    )
                  }
                  className="object-cover transform-gpu transition-transform duration-500 ease-out group-hover:scale-105"
                />
                <div
                  className={`absolute inset-0 bg-gradient-to-t ${
                    isJewellery
                      ? "from-[#141720]/95 via-[#181B24]/38 to-transparent"
                      : "from-[#111D32]/95 via-[#111D32]/40 to-transparent"
                  }`}
                />

                <div className="relative z-10 space-y-1">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider shadow-2xs ${
                      isJewellery
                        ? "bg-[#1E232E]/90 text-[#F2E3BF] border border-[#D4B46A]/45"
                        : "bg-white text-[#111D32]"
                    }`}
                  >
                    {meta.tag}
                  </span>
                  <h3
                    className={`font-display text-xs sm:text-base font-bold leading-snug line-clamp-2 transition-colors ${
                      isJewellery
                        ? "text-white group-hover:text-[#F2E3BF]"
                        : "text-white group-hover:text-[#F5E4D8]"
                    }`}
                  >
                    {sub.name}
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-white/80 line-clamp-1 hidden sm:block">
                    {meta.subtitle}
                  </p>
                  <div
                    className={`pt-0.5 flex items-center gap-1 text-[10px] sm:text-xs font-bold group-hover:translate-x-1 transition-transform ${
                      isJewellery ? "text-[#D9BE80]" : "text-[#E6C4AD]"
                    }`}
                  >
                    <span>Explore</span>
                    <span>→</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Right Scroll Button */}
        {canScrollRight && (
          <button
            type="button"
            onClick={() => scrollRow(1)}
            aria-label="Show more subcategories"
            aria-controls={trackId}
            className={`hidden sm:flex absolute right-1 lg:-right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/95 border shadow-lg items-center justify-center text-[#1B1E26] transition-all cursor-pointer active:scale-90 ${
              isJewellery
                ? "border-[#D8DCE6] hover:border-[#B89348] hover:text-[#9A7732]"
                : "border-[#E5DFD5] hover:border-[#A45D3D] hover:text-[#A45D3D]"
            }`}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        )}
      </div>

      {/* Subtle Mobile Swipe / Arrow Controls Hint Bar */}
      <div className="flex items-center justify-center gap-3 sm:hidden pt-0.5">
        <button
          type="button"
          onClick={() => scrollRow(-1)}
          disabled={!canScrollLeft}
          aria-label="Scroll subcategories left"
          className="w-8 h-8 rounded-full border border-black/15 bg-white flex items-center justify-center text-xs font-bold text-[#1B1E26] disabled:opacity-35 active:scale-90 transition-all cursor-pointer"
        >
          ‹
        </button>
        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#6E778A]">
          Swipe All {subcategories.length} Styles
        </span>
        <button
          type="button"
          onClick={() => scrollRow(1)}
          disabled={!canScrollRight}
          aria-label="Scroll subcategories right"
          className="w-8 h-8 rounded-full border border-black/15 bg-white flex items-center justify-center text-xs font-bold text-[#1B1E26] disabled:opacity-35 active:scale-90 transition-all cursor-pointer"
        >
          ›
        </button>
      </div>
    </div>
  );
}
