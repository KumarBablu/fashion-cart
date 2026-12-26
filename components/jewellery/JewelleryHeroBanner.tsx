"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import WhatsAppConciergeButton from "@/components/ui/WhatsAppConciergeButton";

export type JewelleryBannerSlide = {
  id: string;
  tag: string;
  title: string;
  titleHighlight: string;
  description: string;
  pills: { name: string; href: string }[];
  primaryBtnText: string;
  primaryBtnHref: string;
  conciergeMsg: string;
  bgImageUrl: string;
  lookbookBadge: string;
  masterpieceCollection: string;
  masterpieceName: string;
  masterpieceDescription: string;
  masterpiecePrice: string;
  masterpieceHref: string;
};

const DEFAULT_JEWELLERY_SLIDES: JewelleryBannerSlide[] = [
  {
    id: "bridal-kundan",
    tag: "👑 Imperial Fine Jewellery",
    title: "Heirloom Royalty in",
    titleHighlight: "24K Micro-Plated Gold.",
    description:
      "Adorn yourself in timeless splendour. Handcrafted Uncut Kundan, Real South-Sea Pearls, and intricate Meenakari chokers curated for grand royal celebrations.",
    pills: [
      { name: "👑 Bridal Chokers", href: "/shop?store=jewellery&category=necklaces-sets" },
      { name: "💎 Kundan Sets", href: "/shop?store=jewellery&q=Kundan" },
      { name: "✨ 24K Bangles", href: "/shop?store=jewellery&category=bangles-kadas" },
      { name: "🌸 Royal Jhumkas", href: "/shop?store=jewellery&category=earrings-jhumkas" },
    ],
    primaryBtnText: "View Featured Jewellery →",
    primaryBtnHref: "/shop?store=jewellery",
    conciergeMsg: "Hi Imperial Jewels Stylist, I would like Kundan & Bridal jewellery recommendations!",
    bgImageUrl: "https://images.unsplash.com/photo-1617038260897-41a1f14a8ca0?w=1920&auto=format&fit=crop&q=90",
    lookbookBadge: "👑 Artisan Handcrafted",
    masterpieceCollection: "✨ Haute Bridal Collection 2026",
    masterpieceName: "Mughal Kundan & Pearl Choker Set",
    masterpieceDescription:
      "Grand Choker, Bahubali Jhumkas & Matching Maang Tikka with 24K Micro-Plated finish.",
    masterpiecePrice: "₹188 · In Stock",
    masterpieceHref: "/shop?store=jewellery",
  },
  {
    id: "temple-heritage",
    tag: "🪔 Sacred Temple Heritage",
    title: "Divine Heritage &",
    titleHighlight: "Antique Nakshi Masterpieces.",
    description:
      "Sculpted by master goldsmiths in antique matte gold. Sacred Lakshmi motifs, peacock Nakshi carving, and auspicious long temple haars designed for authentic tradition.",
    pills: [
      { name: "🪔 Temple Haars", href: "/shop?store=jewellery&q=Temple" },
      { name: "🦚 Nakshi Kadas", href: "/shop?store=jewellery&category=bangles-kadas" },
      { name: "✨ Matte Gold Jhumkas", href: "/shop?store=jewellery&category=earrings-jhumkas" },
      { name: "👑 Kasu Malas", href: "/shop?store=jewellery&q=Kasu" },
    ],
    primaryBtnText: "View Featured Jewellery →",
    primaryBtnHref: "/shop?store=jewellery",
    conciergeMsg: "Hi Imperial Jewels Stylist, I am interested in Antique Temple Jewellery!",
    bgImageUrl: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=1920&auto=format&fit=crop&q=90",
    lookbookBadge: "🪔 Temple Heritage",
    masterpieceCollection: "🌟 Sacred Antique Edits",
    masterpieceName: "Lakshmi Kasu Mala & Nakshi Jhumkas",
    masterpieceDescription:
      "24K Antique Matte finish with micro-carved deities and ruby cabochon embellishments.",
    masterpiecePrice: "₹188 · In Stock",
    masterpieceHref: "/shop?store=jewellery",
  },
  {
    id: "american-diamond",
    tag: "💎 Red Carpet Solitaires",
    title: "Flawless Sparkle with",
    titleHighlight: "American Diamond CZ Jewels.",
    description:
      "Ultra-precision 5A Cubic Zirconia cut to perfection with rhodium and platinum plating. Brilliant tennis chokers, cocktail rings, and cascading chandeliers.",
    pills: [
      { name: "💎 Tennis Chokers", href: "/shop?store=jewellery&q=Tennis" },
      { name: "💍 Solitaire CZ Rings", href: "/shop?store=jewellery&category=rings" },
      { name: "✨ Cocktail Chandeliers", href: "/shop?store=jewellery&category=earrings-jhumkas" },
      { name: "🌟 Tennis Bracelets", href: "/shop?store=jewellery&category=bangles-kadas" },
    ],
    primaryBtnText: "View Featured Jewellery →",
    primaryBtnHref: "/shop?store=jewellery",
    conciergeMsg: "Hi Imperial Jewels Stylist, please share American Diamond & Solitaire jewellery options!",
    bgImageUrl: "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=1920&auto=format&fit=crop&q=90",
    lookbookBadge: "💎 5A CZ Diamonds",
    masterpieceCollection: "💫 Gala Solitaire 2026",
    masterpieceName: "Riviera Solitaire CZ Tennis Choker",
    masterpieceDescription:
      "Platinum rhodium finish with heart & arrow faceting, hypoallergenic with security clasp.",
    masterpiecePrice: "₹188 · In Stock",
    masterpieceHref: "/shop?store=jewellery",
  },
];

const AUTO_CHANGE_INTERVAL_MS = 6500;

type HeroCategoryRef = {
  id: string;
  name: string;
  slug: string;
  children?: { id: string; name: string; slug: string }[];
};

export default function JewelleryHeroBanner({
  products = [],
  adminBanners = [],
  segment,
  categories = [],
}: {
  products?: any[];
  adminBanners?: any[];
  segment?: string | null;
  categories?: HeroCategoryRef[];
}) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const withSeg = (href: string) => {
    if (!segment || !href.startsWith("/shop")) return href;
    if (href.includes("segment=")) return href;
    return href.includes("?") ? `${href}&segment=${encodeURIComponent(segment)}` : `${href}?segment=${encodeURIComponent(segment)}`;
  };

  // Build dynamic quick-link pills from the active segment's real categories whenever possible
  const segmentPills: { name: string; href: string }[] = (() => {
    if (!segment) return [];
    const candidates: { name: string; slug: string }[] = [];
    const seen = new Set<string>();
    for (const root of categories) {
      if (root.slug === "jewellery" || root.slug === "garments") continue;
      if (!seen.has(root.slug)) {
        seen.add(root.slug);
        candidates.push({ name: root.name, slug: root.slug });
      }
      if (candidates.length < 4 && root.children) {
        for (const ch of root.children) {
          if (!seen.has(ch.slug)) {
            seen.add(ch.slug);
            candidates.push({ name: ch.name, slug: ch.slug });
          }
          if (candidates.length >= 4) break;
        }
      }
      if (candidates.length >= 4) break;
    }
    return candidates.slice(0, 4).map((c) => ({
      name: `✦ ${c.name}`,
      href: withSeg(`/shop?store=jewellery&category=${c.slug}`),
    }));
  })();

  // 👑 Multi-Store Slide Engine:
  // Global Artificial/storewide admin banners must NOT override Gold/Silver segment pages when those segments have live products.
  const activeHeroBanners = (adminBanners || []).filter((b) => b.position === "HERO" && b.isActive);
  const segmentHeroBanners = segment
    ? activeHeroBanners.filter(
        (b) => typeof b.linkUrl === "string" && b.linkUrl.toLowerCase().includes(`segment=${segment.toLowerCase()}`)
      )
    : activeHeroBanners;

  let dynamicSlides: JewelleryBannerSlide[] = [];

  if (segmentHeroBanners.length > 0) {
    dynamicSlides = segmentHeroBanners.map((b, idx) => ({
      id: b.id || `admin-hero-${idx}`,
      tag: b.badge || "👑 Signature Collection",
      title: b.title || "Imperial Heritage in",
      titleHighlight: "Fine Handcrafted Jewels.",
      description: b.subtitle || "Discover masterfully crafted fine jewellery designed for royal celebrations.",
      pills:
        segmentPills.length > 0
          ? segmentPills
          : DEFAULT_JEWELLERY_SLIDES[idx % DEFAULT_JEWELLERY_SLIDES.length].pills.map((p) => ({
              ...p,
              href: withSeg(p.href),
            })),
      primaryBtnText: b.buttonText || "Shop Collection →",
      primaryBtnHref: withSeg(b.linkUrl || "/shop?store=jewellery"),
      conciergeMsg: "Hi Imperial Jewels Stylist, I would like personal jewellery recommendations!",
      bgImageUrl: b.imageUrl || DEFAULT_JEWELLERY_SLIDES[idx % DEFAULT_JEWELLERY_SLIDES.length].bgImageUrl,
      lookbookBadge: b.badge || "👑 Masterpiece",
      masterpieceCollection: "✨ Imperial Edit 2026",
      masterpieceName: b.title,
      masterpieceDescription: b.subtitle || "24K Micro-Plated craftsmanship.",
      masterpiecePrice: "In Stock",
      masterpieceHref: withSeg(b.linkUrl || "/shop?store=jewellery"),
    }));
  } else if (products.length > 0) {
    // Generate spotlight slides strictly from the active segment's catalog
    const productPool = products.slice(0, 4);
    dynamicSlides = productPool.map((prod, idx) => {
      const defaultTemplate = DEFAULT_JEWELLERY_SLIDES[idx % DEFAULT_JEWELLERY_SLIDES.length];
      const liveUnitPrice = prod.dynamicPricing?.displayPrice ?? prod.variants?.[0]?.price;
      const price = liveUnitPrice
        ? `₹${Math.round(Number(liveUnitPrice)).toLocaleString("en-IN")} · In Stock`
        : defaultTemplate.masterpiecePrice;
      const prodUrl = `/products/${prod.slug}?store=jewellery`;
      const prodImg = prod.images?.[0]?.imageUrl || defaultTemplate.bgImageUrl;

      const words = (prod.name || "").split(" ");
      const titlePrefix = words.length > 2 ? words.slice(0, 3).join(" ") + " —" : defaultTemplate.title;
      const titleSuffix = words.length > 2 ? words.slice(3).join(" ") : defaultTemplate.titleHighlight;

      const segmentTagPrefix =
        segment === "gold"
          ? "Hallmark Gold"
          : segment === "silver"
          ? "925 Sterling Silver"
          : segment === "artificial"
          ? "Fine Fashion"
          : "Signature";

      return {
        id: prod.id || `jewellery-prod-${idx}`,
        tag: prod.category?.name ? `👑 ${segmentTagPrefix} · ${prod.category.name}` : `👑 ${segmentTagPrefix}`,
        title: titlePrefix,
        titleHighlight: titleSuffix,
        description: prod.description ? prod.description.slice(0, 160) : defaultTemplate.description,
        pills:
          segmentPills.length > 0
            ? segmentPills
            : defaultTemplate.pills.map((p) => ({ ...p, href: withSeg(p.href) })),
        primaryBtnText: "View Featured Jewellery →",
        primaryBtnHref: prodUrl,
        conciergeMsg: `Hi Jyomera Stylist, I would like to inquire about ${prod.name}!`,
        bgImageUrl: prodImg,
        lookbookBadge: prod.category?.name ? `👑 ${prod.category.name}` : `✦ ${segmentTagPrefix}`,
        masterpieceCollection: `✦ ${segmentTagPrefix} Spotlight #${idx + 1}`,
        masterpieceName: prod.name,
        masterpieceDescription: prod.description ? prod.description.slice(0, 120) : defaultTemplate.masterpieceDescription,
        masterpiecePrice: price,
        masterpieceHref: prodUrl,
      };
    });
  }

  // Ensure rotating slides exist (respecting exact admin count if configured)
  const slides: JewelleryBannerSlide[] = (
    dynamicSlides.length > 0 ? dynamicSlides : DEFAULT_JEWELLERY_SLIDES
  ).map((slide) => ({
    ...slide,
    primaryBtnHref: withSeg(slide.primaryBtnHref),
    pills: slide.pills.map((p) => ({ ...p, href: withSeg(p.href) })),
  }));

  // Unconditional continuous auto-rotation every 6.5s
  useEffect(() => {
    if (slides.length <= 1) return;

    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, AUTO_CHANGE_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [slides.length]);

  const bannerTheme =
    segment === "gold"
      ? {
          borderClass: "border-[#D4A429]/50",
          bgBase: "bg-[#1A1304]",
          scrimLeft: "from-[#1E1605]/88 via-[#2E2108]/55 to-transparent",
          scrimVert: "from-[#1A1304]/78 via-transparent to-[#1A1304]/25",
          pillBorder: "border-[#F3D98B]/50 bg-[#281D07]/85 text-[#FFF2C6]",
          highlightGrad: "from-[#FFF2C6] via-[#F0C850] to-[#E5B83B]",
          ctaClass: "text-[#1E1402] bg-gradient-to-r from-[#FFF0B8] via-[#E5B83B] to-[#C8961E] shadow-[0_4px_24px_rgba(229,184,59,0.45)]",
        }
      : segment === "silver"
      ? {
          borderClass: "border-[#CBD5E1]/50",
          bgBase: "bg-[#101824]",
          scrimLeft: "from-[#101824]/88 via-[#1E2B3D]/55 to-transparent",
          scrimVert: "from-[#101824]/75 via-transparent to-[#101824]/25",
          pillBorder: "border-[#E2E8F0]/55 bg-[#1B283A]/85 text-[#F8FAFC]",
          highlightGrad: "from-[#FFFFFF] via-[#E2E8F0] to-[#CBD5E1]",
          ctaClass: "text-[#0F172A] bg-gradient-to-r from-[#FFFFFF] via-[#E2E8F0] to-[#CBD5E1] shadow-[0_4px_24px_rgba(226,232,240,0.35)]",
        }
      : segment === "artificial"
      ? {
          borderClass: "border-[#F472B6]/50",
          bgBase: "bg-[#270918]",
          scrimLeft: "from-[#2D0A1B]/88 via-[#4A142E]/55 to-transparent",
          scrimVert: "from-[#270918]/78 via-transparent to-[#270918]/25",
          pillBorder: "border-[#FBCFE8]/50 bg-[#4A112D]/85 text-[#FCE7F3]",
          highlightGrad: "from-[#FCE7F3] via-[#F9A8D4] to-[#F472B6]",
          ctaClass: "text-[#3B0A22] bg-gradient-to-r from-[#FCE7F3] via-[#F9A8D4] to-[#F472B6] shadow-[0_4px_24px_rgba(244,114,182,0.42)]",
        }
      : {
          borderClass: "border-[#C5A059]/35",
          bgBase: "bg-[#14171F]",
          scrimLeft: "from-[#14171F]/85 via-[#1E232E]/48 to-transparent",
          scrimVert: "from-[#14171F]/72 via-transparent to-[#14171F]/22",
          pillBorder: "border-[#D4DAE6]/40 bg-[#1E232E]/80 text-[#F2E3BF]",
          highlightGrad: "from-[#F2E3BF] via-[#D8B972] to-[#E3E6EE]",
          ctaClass: "text-[#161922] bg-gradient-to-r from-[#F2E3BF] via-[#D4B46A] to-[#E3E6EE] shadow-[0_4px_24px_rgba(197,160,89,0.38)]",
        };

  return (
    <section className={`relative min-h-[420px] sm:min-h-[460px] lg:min-h-[500px] text-white overflow-hidden border-b ${bannerTheme.borderClass} shadow-2xl flex flex-col justify-between`}>
      {/* 🌟 1. Full-Bleed Background Image with continuous cross-fade */}
      <div className={`absolute inset-0 z-0 overflow-hidden ${bannerTheme.bgBase}`}>
        {slides.map((s, idx) => (
          <div
            key={s.id}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              currentSlide === idx ? "opacity-100 scale-100" : "opacity-0 scale-105 pointer-events-none"
            }`}
            style={{ transitionProperty: "opacity, transform", transitionDuration: "1200ms" }}
          >
            <Image
              src={s.bgImageUrl}
              alt={s.masterpieceName}
              fill
              priority={idx === 0}
              sizes="100vw"
              className="object-cover object-center transform scale-102 transition-transform duration-7000 ease-out"
            />
          </div>
        ))}

        {/* Segment-Aware Atmospheric Gradient Scrim */}
        <div className={`absolute inset-0 bg-gradient-to-r ${bannerTheme.scrimLeft}`} />
        <div className={`absolute inset-0 bg-gradient-to-t ${bannerTheme.scrimVert}`} />
      </div>

      {/* 👑 2. Foreground Content Overlay (Compact Balanced Proportions) */}
      <div className="relative z-10 my-auto mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-10 w-full grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
        
        {/* Left Headline & Masterpiece Summary (Stacked Layer Cross-Fade Animation) */}
        <div className="lg:col-span-7 relative min-h-[260px] sm:min-h-[290px] flex items-center">
          {slides.map((s, idx) => {
            const isActive = currentSlide === idx;
            return (
              <div
                key={s.id}
                className={`w-full space-y-4 sm:space-y-6 transition-all duration-700 ease-in-out ${
                  isActive
                    ? "opacity-100 translate-y-0 relative z-10"
                    : "opacity-0 translate-y-2 pointer-events-none absolute inset-0 z-0"
                }`}
              >
                <div className={`inline-flex items-center gap-2 px-3.5 py-1 rounded-full border text-[10px] sm:text-[11px] font-extrabold uppercase tracking-widest backdrop-blur-md shadow-md ${bannerTheme.pillBorder}`}>
                  <span className="w-2 h-2 rounded-full bg-current animate-pulse" />
                  <span>{s.tag}</span>
                </div>

                <div className="space-y-2 sm:space-y-2.5">
                  <h1 className="font-display text-2xl sm:text-3xl lg:text-[2.35rem] font-bold tracking-tight text-white leading-tight [text-shadow:_0_2px_14px_rgba(0,0,0,0.85)]">
                    {s.title} <br />
                    <span className={`bg-gradient-to-r ${bannerTheme.highlightGrad} bg-clip-text text-transparent italic font-serif font-normal [text-shadow:_0_2px_14px_rgba(0,0,0,0.7)]`}>
                      {s.titleHighlight}
                    </span>
                  </h1>
                  <p className="text-xs sm:text-sm text-[#F4F5F8]/90 max-w-lg leading-relaxed [text-shadow:_0_1px_8px_rgba(0,0,0,0.75)]">
                    {s.description}
                  </p>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-3 pt-1.5">
                  <Link
                    href={s.primaryBtnHref}
                    prefetch={true}
                    className={`px-6 py-2.5 rounded-full font-bold text-[11px] uppercase tracking-wider hover:brightness-105 active:scale-95 transition-all duration-200 cursor-pointer ${bannerTheme.ctaClass}`}
                  >
                    View Featured Jewellery →
                  </Link>
                  <WhatsAppConciergeButton
                    className="px-5 py-2.5 rounded-full text-[11px] font-semibold text-[#F2E3BF] border border-[#D4DAE6]/45 bg-[#1E232E]/80 backdrop-blur-md hover:bg-[#2C3342] active:scale-95 transition-all duration-200 shadow-md flex items-center gap-2 cursor-pointer"
                    customMessage={s.conciergeMsg}
                  >
                    <span>💬</span> Bridal Concierge
                  </WhatsAppConciergeButton>
                </div>

                {/* Minimalist Single-Line Luxury Trust Strip */}
                <div className="pt-3 border-t border-[#D4DAE6]/25 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#E6E9F0] font-medium">
                  <span className="flex items-center gap-1">✦ Gold &amp; Rhodium Polish</span>
                  <span className="flex items-center gap-1">✦ Anti-Tarnish Finish</span>
                  <span className="flex items-center gap-1">✦ Velvet Gift Packaging</span>
                  <span className="flex items-center gap-1 text-[#F2E3BF] font-semibold">✦ 4.9 ★ (3,500+ Reviews)</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Glassmorphic Floating Masterpiece Spotlight Card (Lavish, Borderless & Compact Proportions) */}
        <div className="lg:col-span-5 relative hidden lg:flex justify-end items-center min-h-[340px]">
          {slides.map((s, idx) => {
            const isActive = currentSlide === idx;
            return (
              <div
                key={s.id}
                className={`w-full max-w-[390px] sm:max-w-[420px] lg:max-w-[440px] transition-all duration-700 ease-in-out ${
                  isActive
                    ? "opacity-100 scale-100 relative z-10 pointer-events-auto"
                    : "opacity-0 scale-95 pointer-events-none absolute right-0 z-0"
                }`}
              >
                <Link
                  href={s.masterpieceHref}
                  prefetch={true}
                  className="block w-full rounded-3xl overflow-hidden backdrop-blur-xl bg-[#1C212C]/65 border border-white/15 shadow-[0_30px_70px_rgba(0,0,0,0.65)] p-4 sm:p-5 space-y-3.5 transition-all group cursor-pointer"
                >
                  {/* Top Badge */}
                  <div className="flex items-center justify-between">
                    <span className="px-3.5 py-0.5 rounded-full bg-white/10 border border-[#D4B46A]/35 text-[10px] font-bold uppercase tracking-wider text-[#F2E3BF]">
                      {s.lookbookBadge}
                    </span>
                    <span className="text-xs font-mono font-semibold text-[#D6DAE3]">
                      ✦ {idx + 1} / {slides.length}
                    </span>
                  </div>

                  {/* Thumbnail Preview (Grand High-Definition Borderless Image) */}
                  <div className="relative h-52 sm:h-60 lg:h-64 w-full rounded-2xl overflow-hidden shadow-xl">
                    <Image
                      src={s.bgImageUrl}
                      alt={s.masterpieceName}
                      fill
                      sizes="500px"
                      className="object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#14171F]/80 via-transparent to-transparent" />
                  </div>

                  {/* Details */}
                  <div className="space-y-1 text-white">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-[#D8B972] block">
                      {s.masterpieceCollection}
                    </span>
                    <h3 className="font-display text-base sm:text-lg lg:text-xl font-semibold text-[#F6EFE0] group-hover:text-white transition-colors line-clamp-1">
                      {s.masterpieceName}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#E2E5EE]/85 leading-snug line-clamp-2">
                      {s.masterpieceDescription}
                    </p>
                  </div>

                  {/* Price & Action */}
                  <div className="pt-3 flex items-center justify-between border-t border-white/12">
                    <span className="font-mono font-bold text-sm sm:text-base text-[#F2E3BF]">
                      {s.masterpiecePrice}
                    </span>
                    <span className="px-4 py-2 rounded-full text-xs font-bold text-[#181B22] bg-gradient-to-r from-[#F2E3BF] to-[#DCE0EA] group-hover:from-[#E6CA82] group-hover:to-[#FFFFFF] transition-colors shadow-sm">
                      View Details →
                    </span>
                  </div>

                </Link>
              </div>
            );
          })}
        </div>

      </div>

      {/* 👑 3. Slide Navigation Controls & Frequency Progress Indicators */}
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-5 flex items-center justify-start w-full">
        {/* Left Side: Animated Progress Bar + Mini Arrow Buttons Grouped Cleanly */}
        <div className="flex items-center gap-3.5">
          {/* Progress Indicators */}
          <div className="flex items-center gap-2">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                onClick={() => setCurrentSlide(idx)}
                className={`relative h-1.5 rounded-full overflow-hidden transition-all duration-300 cursor-pointer ${
                  currentSlide === idx
                    ? "w-10 bg-white/20"
                    : "w-3 bg-white/30 hover:bg-white/60"
                }`}
                aria-label={`Go to slide ${idx + 1}`}
              >
                {currentSlide === idx && (
                  <div
                    key={`progress-${currentSlide}-${idx}`}
                    className="absolute inset-0 bg-gradient-to-r from-[#C5A059] via-[#E5E8F0] to-[#F2E3BF]"
                    style={{
                      animation: `carouselProgress ${AUTO_CHANGE_INTERVAL_MS}ms linear forwards`,
                    }}
                  />
                )}
              </button>
            ))}
          </div>

          {/* Mini Chevron Controls (Safely positioned away from bottom-right floating widget) */}
          <div className="flex items-center gap-1.5 pl-1">
            <button
              onClick={() => setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length)}
              className="w-6 h-6 rounded-full bg-black/40 backdrop-blur-md hover:bg-[#C5A059] text-white/85 hover:text-[#181B22] flex items-center justify-center transition-all cursor-pointer shadow-xs active:scale-90"
              aria-label="Previous Slide"
              title="Previous Slide"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <button
              onClick={() => setCurrentSlide((prev) => (prev + 1) % slides.length)}
              className="w-6 h-6 rounded-full bg-black/40 backdrop-blur-md hover:bg-[#C5A059] text-white/85 hover:text-[#181B22] flex items-center justify-center transition-all cursor-pointer shadow-xs active:scale-90"
              aria-label="Next Slide"
              title="Next Slide"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
      </div>

    </section>
  );
}
