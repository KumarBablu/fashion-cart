"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { JEWELLERY_SEGMENTS, type JewellerySegmentSlug } from "@/lib/jewellery/segments";
import type { MetalRatesConfig, PreviousCloseRates } from "@/lib/jewellery/metal-rates";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import LiveMetalRatesTicker from "./LiveMetalRatesTicker";

export type SegmentGatewaySummary = {
  counts: Record<JewellerySegmentSlug, number>;
  categoriesBySegment: Record<JewellerySegmentSlug, { name: string; slug: string; count: number }[]>;
  totalProducts: number;
};

type TiltState = {
  rx: number;
  ry: number;
  gx: number;
  gy: number;
};

function VaultCard3D({
  seg,
  count,
  topCategories,
  index,
}: {
  seg: (typeof JEWELLERY_SEGMENTS)[number];
  count: number;
  topCategories: { name: string; slug: string; count: number }[];
  index: number;
}) {
  const [tilt, setTilt] = useState<TiltState | null>(null);

  function handlePointerMove(e: React.PointerEvent<HTMLAnchorElement>) {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 13;
    const rx = (0.5 - py) * 11;
    setTilt({
      rx: Number(rx.toFixed(2)),
      ry: Number(ry.toFixed(2)),
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
    });
  }

  function handlePointerLeave() {
    setTilt(null);
  }

  return (
    <div
      className="group [perspective:1400px] animate-luxury-up"
      style={{ animationDelay: `${index * 110}ms` }}
    >
      <Link
        href={`/jewellery?segment=${seg.slug}`}
        prefetch={true}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{
          transform: tilt
            ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(-6px)`
            : "rotateX(0deg) rotateY(0deg) translateY(0px)",
          transition: tilt
            ? "transform 90ms cubic-bezier(0.22, 1, 0.36, 1)"
            : "transform 480ms cubic-bezier(0.22, 1, 0.36, 1)",
          transformStyle: "preserve-3d",
        }}
        className={`relative flex flex-col justify-between h-full rounded-[28px] overflow-hidden border-2 bg-gradient-to-br ${seg.surfaceBg} ${seg.cardBorder} shadow-[0_24px_60px_-14px_rgba(8,10,16,0.58)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D4AF37] cursor-pointer will-change-transform`}
      >
        {/* Specular 3D Light Sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-300"
          style={{
            opacity: tilt ? 1 : 0,
            background: tilt
              ? `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.18) 0%, transparent 60%)`
              : "none",
          }}
        />

        {/* Upper Visual Stage with Elevated 3D Depth Layers */}
        <div className="relative h-60 sm:h-72 w-full overflow-hidden">
          <Image
            src={seg.heroImage}
            alt={seg.title}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 33vw"
            className="object-cover object-center opacity-88 group-hover:scale-108 transition-transform duration-700 ease-out"
          />
          <div
            className={`absolute inset-0 bg-gradient-to-t ${seg.surfaceBg} opacity-75`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

          {/* Floating 3D House Badge */}
          <div
            className="absolute top-5 left-5 right-5 flex items-center justify-between gap-2 z-10"
            style={{ transform: "translateZ(26px)" }}
          >
            <span
              className={`px-3.5 py-1.5 rounded-full text-[10px] font-black uppercase tracking-[0.2em] shadow-lg ${seg.badgeBg} ${seg.badgeText}`}
            >
              {seg.id}
            </span>
            <span className="px-3 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-[10px] font-bold text-white/95">
              {count > 0 ? `${count} Curated ${count === 1 ? "Piece" : "Pieces"}` : "Coming Soon"}
            </span>
          </div>

          {/* 3D Floating Center Emblem Ring */}
          <div
            aria-hidden="true"
            className="hidden sm:flex absolute right-5 bottom-16 h-12 w-12 rounded-full border items-center justify-center bg-black/45 backdrop-blur-md shadow-xl transition-transform duration-500 group-hover:scale-110"
            style={{
              borderColor: `${seg.accentHex}88`,
              transform: "translateZ(34px)",
            }}
          >
            <span className="text-base" style={{ color: seg.accentHex }}>
              {seg.slug === "gold" ? "👑" : seg.slug === "silver" ? "❄️" : "💎"}
            </span>
          </div>

          {/* Elevated Title Block */}
          <div
            className="absolute bottom-4 left-5 right-5 space-y-1 z-10"
            style={{ transform: "translateZ(28px)" }}
          >
            <p
              className="text-[10px] font-extrabold uppercase tracking-[0.24em]"
              style={{ color: seg.accentHex }}
            >
              {seg.kicker}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight leading-tight">
              {seg.title}
            </h2>
          </div>
        </div>

        {/* Lower Curated Info & CTA Stage */}
        <div
          className="relative z-10 p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4 border-t border-white/10 bg-black/35 backdrop-blur-md"
          style={{ transform: "translateZ(16px)" }}
        >
          <div className="space-y-3">
            <p className="text-xs text-white/80 leading-relaxed">{seg.description}</p>

            {/* Craft Highlights */}
            <div className="flex flex-wrap gap-1.5">
              {seg.craftPoints.map((pt) => (
                <span
                  key={pt}
                  className="px-2.5 py-1 rounded-lg bg-white/8 border border-white/12 text-[10px] font-semibold text-white/90"
                >
                  ✦ {pt}
                </span>
              ))}
            </div>

            {/* Active Categories or Coming Soon notice */}
            {count === 0 ? (
              <div className="pt-1 rounded-xl border border-white/15 bg-white/6 px-3.5 py-2.5 text-[11px] text-white/85">
                <span className="font-bold text-[#F3DF9E]">✦ Coming Soon:</span> Our handcrafted {seg.shortLabel.toLowerCase()} jewellery pieces are arriving soon.
              </div>
            ) : (
              topCategories.length > 0 && (
                <div className="pt-1 space-y-1.5">
                  <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-white/55">
                    Categories Available Inside
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {topCategories.slice(0, 4).map((cat) => (
                      <span
                        key={cat.slug}
                        className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-white/12 text-white/95 border border-white/15"
                      >
                        {cat.name} ({cat.count})
                      </span>
                    ))}
                  </div>
                </div>
              )
            )}
          </div>

          <div className="pt-3 border-t border-white/12 flex items-center justify-between gap-3">
            <span className="text-[11px] font-semibold text-white/75">
              {count === 0 ? "Arriving Soon" : seg.badge}
            </span>
            <span
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-extrabold uppercase tracking-wider shadow-md transition-transform duration-300 group-hover:translate-x-0.5 ${seg.badgeBg} ${seg.badgeText}`}
            >
              <span>{count === 0 ? "Coming Soon" : seg.ctaLabel}</span>
              <span>→</span>
            </span>
          </div>
        </div>
      </Link>
    </div>
  );
}

export default function JewellerySegmentGateway({
  summary,
  initialMetalRates = null,
  metalRatesSource = "unconfigured",
  initialPrevCloseRates = null,
}: {
  summary: SegmentGatewaySummary;
  initialMetalRates?: MetalRatesConfig | null;
  metalRatesSource?: "store-rate" | "live-spot" | "unconfigured";
  initialPrevCloseRates?: PreviousCloseRates | null;
}) {
  return (
    <div className="theme-jewellery relative min-h-[calc(100vh-4.5rem)] overflow-hidden bg-gradient-to-b from-[#0E1118] via-[#151A25] to-[#0B0D12] text-white pb-16 pt-6 sm:pt-10">
      {/* Ambient Radial Luxury Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/4 w-[32rem] h-[32rem] rounded-full bg-[#D4AF37]/12 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-24 right-1/4 w-[28rem] h-[28rem] rounded-full bg-[#CBD5E1]/10 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 left-1/2 -translate-x-1/2 w-[36rem] h-[24rem] rounded-full bg-[#E6A897]/10 blur-[120px]"
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Jewellery" },
            ]}
            className="text-white/70"
          />

          <Link
            href="/garments"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/8 hover:bg-white/15 border border-white/15 text-[11px] font-bold text-white/85 transition-colors"
          >
            <span>👗</span>
            <span>Switch to Garments</span>
          </Link>
        </div>

        {/* Hero Heading */}
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/8 border border-[#D4AF37]/45 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.26em] text-[#F2E3BF] backdrop-blur-md">
            <span>✦</span>
            <span>JYOMERA Fine &amp; Fashion Jewellery</span>
            <span>✦</span>
          </div>

          <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.08]">
            Choose Your{" "}
            <span className="bg-gradient-to-r from-[#FFF0B8] via-[#FFFFFF] to-[#F9A8D4] bg-clip-text text-transparent italic font-serif">
              Jewellery Collection
            </span>
          </h1>

          <p className="text-xs sm:text-sm text-white/75 max-w-2xl mx-auto leading-relaxed">
            Select <strong className="text-[#F3DF9E]">Gold</strong>,{" "}
            <strong className="text-[#E2E8F0]">Silver</strong>, or{" "}
            <strong className="text-[#F6C8BA]">Artificial</strong> below to explore handcrafted necklaces, earrings, bangles &amp; rings in your preferred finish.
          </p>
        </div>

        {/* Live Today's Gold & Silver Bullion Rates Board */}
        <LiveMetalRatesTicker
          initialRates={initialMetalRates}
          initialSource={metalRatesSource}
          initialPrevCloseRates={initialPrevCloseRates}
          variant="gateway"
        />

        {/* Three 3D Perspective Segment Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          {JEWELLERY_SEGMENTS.map((seg, idx) => (
            <VaultCard3D
              key={seg.id}
              seg={seg}
              count={summary.counts[seg.slug] || 0}
              topCategories={summary.categoriesBySegment[seg.slug] || []}
              index={idx}
            />
          ))}
        </div>

        {/* Optional Browse All Secondary Escape Link */}
        <div className="text-center pt-2">
          <Link
            href="/jewellery?segment=all"
            prefetch={true}
            className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-white/10 hover:bg-white/18 border border-white/25 text-xs font-bold uppercase tracking-wider text-white transition-all hover:scale-[1.02] active:scale-95"
          >
            <span>View All Jewellery Collections</span>
            <span>→</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
