import Link from "next/link";
import { JEWELLERY_SEGMENTS, type JewellerySegmentSlug } from "@/lib/jewellery/segments";
import type { MetalRatesConfig, PreviousCloseRates } from "@/lib/jewellery/metal-rates";
import LiveMetalRatesTicker from "./LiveMetalRatesTicker";

export default function JewellerySegmentBar({
  activeSegment,
  mode = "jewellery",
  currentCategorySlug,
  initialMetalRates = null,
  metalRatesSource = "unconfigured",
  initialPrevCloseRates = null,
}: {
  activeSegment?: JewellerySegmentSlug | null;
  mode?: "jewellery" | "shop";
  currentCategorySlug?: string | null;
  initialMetalRates?: MetalRatesConfig | null;
  metalRatesSource?: "store-rate" | "live-spot" | "unconfigured";
  initialPrevCloseRates?: PreviousCloseRates | null;
}) {
  const buildHref = (segSlug: JewellerySegmentSlug | "all") => {
    if (mode === "shop") {
      const params = new URLSearchParams();
      params.set("store", "jewellery");
      if (segSlug !== "all") params.set("segment", segSlug);
      if (currentCategorySlug) params.set("category", currentCategorySlug);
      return `/shop?${params.toString()}`;
    }
    return `/jewellery?segment=${segSlug}`;
  };

  const barGradient =
    activeSegment === "gold"
      ? "from-[#281D07] via-[#3B2B0B] to-[#281D07] border-[#D4A429]/45"
      : activeSegment === "silver"
      ? "from-[#1A2433] via-[#263448] to-[#1A2433] border-[#CBD5E1]/40"
      : activeSegment === "artificial"
      ? "from-[#3D1027] via-[#541736] to-[#3D1027] border-[#F472B6]/45"
      : "from-[#161922] via-[#1F2432] to-[#161922] border-[#E0E3EB]";

  return (
    <div className={`border-b bg-gradient-to-r text-white ${barGradient}`}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <Link
            href="/jewellery"
            prefetch={true}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-[10px] font-bold uppercase tracking-wider text-[#F2E3BF] transition-colors mr-1"
            title="Choose Gold, Silver, or Artificial"
          >
            <span>✦</span>
            <span>Collections</span>
          </Link>

          <Link
            href={buildHref("all")}
            prefetch={true}
            className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider transition-all ${
              !activeSegment
                ? "bg-white text-[#14171F] shadow-xs"
                : "text-white/75 hover:text-white hover:bg-white/10"
            }`}
          >
            All
          </Link>

          {JEWELLERY_SEGMENTS.map((seg) => {
            const isSelected = activeSegment === seg.slug;
            return (
              <Link
                key={seg.id}
                href={buildHref(seg.slug)}
                prefetch={true}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider transition-all ${
                  isSelected
                    ? `${seg.badgeBg} ${seg.badgeText} shadow-sm`
                    : "text-white/80 hover:text-white bg-white/5 hover:bg-white/12 border border-white/10"
                }`}
              >
                <span>{seg.slug === "gold" ? "👑" : seg.slug === "silver" ? "❄️" : "💎"}</span>
                <span>{seg.shortLabel}</span>
              </Link>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <LiveMetalRatesTicker
            initialRates={initialMetalRates}
            initialSource={metalRatesSource}
            initialPrevCloseRates={initialPrevCloseRates}
            variant="bar"
            activeSegment={activeSegment}
          />
          <span className="hidden lg:inline-block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D4DAE6]/80">
            {activeSegment
              ? `${activeSegment} Jewellery`
              : "Gold, Silver & Artificial"}
          </span>
        </div>
      </div>
    </div>
  );
}
