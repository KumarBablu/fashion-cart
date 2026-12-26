"use client";

import { useEffect, useRef, useState } from "react";
import type { MetalRatesConfig } from "@/lib/jewellery/metal-rates";
import type { JewellerySegmentSlug } from "@/lib/jewellery/segments";

type RateSource = "store-rate" | "live-spot" | "unconfigured";

function formatBullionINR(perGram: number, unit: "1g" | "10g"): string {
  const scaled = Math.round((perGram || 0) * (unit === "10g" ? 10 : 1));
  return `₹${scaled.toLocaleString("en-IN")}`;
}

function formatUpdatedLabel(iso?: string | null): string | null {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return null;
  }
}

export default function LiveMetalRatesTicker({
  initialRates = null,
  initialSource = "unconfigured",
  variant = "bar",
  activeSegment = null,
}: {
  initialRates?: MetalRatesConfig | null;
  initialSource?: RateSource;
  variant?: "bar" | "gateway";
  activeSegment?: JewellerySegmentSlug | null;
}) {
  const [rates, setRates] = useState<MetalRatesConfig | null>(initialRates);
  const [source, setSource] = useState<RateSource>(initialSource);
  const [unit, setUnit] = useState<"1g" | "10g">("1g");
  const [open, setOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setRates(initialRates);
    setSource(initialSource);
  }, [initialRates, initialSource]);

  const fetchLatestRates = async (forceFresh = false) => {
    try {
      if (forceFresh) setRefreshing(true);
      const url = forceFresh ? "/api/jewellery/metal-rates?fresh=1" : "/api/jewellery/metal-rates";
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.rates) setRates(data.rates);
      if (data?.source) setSource(data.source);
    } catch {
      // Non-fatal background sync error
    } finally {
      if (forceFresh) setRefreshing(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const syncSafely = () => {
      if (!cancelled && typeof document !== "undefined" && document.visibilityState !== "hidden") {
        void fetchLatestRates(false);
      }
    };

    // Always pull live server bullion prices on mount (bypasses any static HTML edge cache)
    syncSafely();
    // Auto-refresh every 60 seconds while tab is active
    const interval = setInterval(syncSafely, 60_000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") syncSafely();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const hasGold = Boolean(rates && rates.gold24kPerGram > 0);
  const hasSilver = Boolean(rates && (rates.silver999PerGram > 0 || rates.silver925PerGram > 0));
  if (!hasGold && !hasSilver) return null;

  const goldItems = hasGold
    ? [
        { label: "24K", purity: "999", rate: rates!.gold24kPerGram },
        { label: "22K", purity: "916", rate: rates!.gold22kPerGram },
        { label: "21K", purity: "875", rate: rates!.gold21kPerGram },
        { label: "20K", purity: "833", rate: rates!.gold20kPerGram },
        { label: "18K", purity: "750", rate: rates!.gold18kPerGram },
        { label: "14K", purity: "585", rate: rates!.gold14kPerGram },
      ].filter((g) => g.rate > 0)
    : [];

  const silverItems = hasSilver
    ? [
        { label: "Silver 999", purity: "Fine", rate: rates!.silver999PerGram },
        { label: "Silver 925", purity: "Sterling", rate: rates!.silver925PerGram },
      ].filter((s) => s.rate > 0)
    : [];

  const updatedLabel = formatUpdatedLabel(rates?.updatedAtIso);
  const unitSuffix = unit === "10g" ? "/10g" : "/g";

  if (variant === "gateway") {
    return (
      <section
        aria-label="Live Gold and Silver Rates"
        className="rounded-2xl border border-[#D4AF37]/30 bg-white/[0.04] backdrop-blur-md px-4 sm:px-6 py-4 shadow-[0_14px_40px_-14px_rgba(0,0,0,0.45)] space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#F3DF9E]">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
              <span>Today&apos;s Live Bullion Rates</span>
            </span>
            <span className="text-[10px] text-white/55 hidden sm:inline">
              {source === "store-rate" ? "• Boutique Fixed Rate" : "• Live Market Reference"}
            </span>
            {updatedLabel && (
              <span className="text-[10px] text-white/55">· Updated {updatedLabel}</span>
            )}
            <button
              type="button"
              onClick={() => void fetchLatestRates(true)}
              disabled={refreshing}
              title="Refresh current Gold & Silver rates"
              className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/8 hover:bg-white/16 border border-white/15 text-[#F3DF9E] transition-colors cursor-pointer disabled:opacity-50"
            >
              {refreshing ? "Syncing…" : "↻ Auto-Live"}
            </button>
          </div>

          <div
            role="group"
            aria-label="Rate weight unit"
            className="inline-flex items-center p-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-bold"
          >
            <button
              type="button"
              onClick={() => setUnit("1g")}
              className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
                unit === "1g" ? "bg-[#E5B83B] text-[#1E1402]" : "text-white/75 hover:text-white"
              }`}
            >
              Per 1g
            </button>
            <button
              type="button"
              onClick={() => setUnit("10g")}
              className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
                unit === "10g" ? "bg-[#E5B83B] text-[#1E1402]" : "text-white/75 hover:text-white"
              }`}
            >
              Per 10g
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {goldItems.map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-[#D4AF37]/25 bg-gradient-to-br from-[#2B200A]/80 to-[#181205]/80 px-3 py-2 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-extrabold text-[#F3DF9E]">{item.label} Gold</span>
                <span className="text-white/45 font-mono">{item.purity}</span>
              </div>
              <p className="font-mono text-xs sm:text-[13px] font-black text-white mt-0.5">
                {formatBullionINR(item.rate, unit)}
                <span className="text-[10px] font-normal text-white/60">{unitSuffix}</span>
              </p>
            </div>
          ))}
          {silverItems.map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-[#CBD5E1]/30 bg-gradient-to-br from-[#1C2636]/80 to-[#111722]/80 px-3 py-2 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-extrabold text-[#E2E8F0]">{item.label}</span>
                <span className="text-white/45">{item.purity}</span>
              </div>
              <p className="font-mono text-xs sm:text-[13px] font-black text-white mt-0.5">
                {formatBullionINR(item.rate, unit)}
                <span className="text-[10px] font-normal text-white/60">{unitSuffix}</span>
              </p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  // Compact Bar + Expandable Live Rate Card inside JewellerySegmentBar
  const highlightGold = hasGold
    ? `24K: ${formatBullionINR(rates!.gold24kPerGram, unit)}${unitSuffix}`
    : null;
  const highlight22K = hasGold && rates!.gold22kPerGram > 0
    ? `22K: ${formatBullionINR(rates!.gold22kPerGram, unit)}${unitSuffix}`
    : null;
  const highlight18K = hasGold && rates!.gold18kPerGram > 0
    ? `18K: ${formatBullionINR(rates!.gold18kPerGram, unit)}${unitSuffix}`
    : null;
  const primarySilverRate =
    activeSegment === "silver" && rates!.silver925PerGram > 0
      ? rates!.silver925PerGram
      : rates!.silver999PerGram || rates!.silver925PerGram;
  const primarySilverLabel =
    activeSegment === "silver" && rates!.silver925PerGram > 0 ? "925 Silver" : "Silver";
  const highlightSilver = hasSilver && primarySilverRate > 0
    ? `${primarySilverLabel}: ${formatBullionINR(primarySilverRate, unit)}${unitSuffix}`
    : null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 hover:bg-white/18 border border-white/20 text-[10px] sm:text-[11px] font-semibold text-white transition-colors cursor-pointer max-w-full"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" aria-hidden="true" />
        <span className="font-bold text-[#F3DF9E] uppercase tracking-wider shrink-0">
          Live Rate
        </span>
        <span className="font-mono text-white/90 truncate">
          {[highlightGold, highlight22K, highlight18K, highlightSilver]
            .filter(Boolean)
            .slice(0, activeSegment === "silver" ? 3 : 4)
            .join(" · ")}
        </span>
        <span className="text-[9px] text-white/70 shrink-0">{open ? "▴" : "▾"}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Live Gold and Silver Bullion Rates"
          className="absolute left-0 sm:left-auto sm:right-0 mt-2 z-50 w-[min(92vw,390px)] rounded-2xl border border-[#D4AF37]/40 bg-[#12151E] text-white p-4 shadow-2xl space-y-3"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#F3DF9E] flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Live Gold &amp; Silver Rates</span>
              </p>
              <p className="text-[10px] text-white/60 mt-0.5">
                {source === "store-rate" ? "Active Boutique Bullion Rate" : "Auto-Updating Live Spot"}
                {updatedLabel ? ` · ${updatedLabel}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void fetchLatestRates(true)}
                disabled={refreshing}
                title="Refresh latest rates now"
                className="px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-[10px] font-bold text-[#F3DF9E] cursor-pointer disabled:opacity-50"
              >
                {refreshing ? "…" : "↻"}
              </button>
              <div className="inline-flex items-center p-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-bold">
              <button
                type="button"
                onClick={() => setUnit("1g")}
                className={`px-2 py-0.5 rounded-full cursor-pointer ${
                  unit === "1g" ? "bg-[#E5B83B] text-[#1E1402]" : "text-white/75"
                }`}
              >
                1g
              </button>
              <button
                type="button"
                onClick={() => setUnit("10g")}
                className={`px-2 py-0.5 rounded-full cursor-pointer ${
                  unit === "10g" ? "bg-[#E5B83B] text-[#1E1402]" : "text-white/75"
                }`}
              >
                10g
              </button>
            </div>
            </div>
          </div>

          {goldItems.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#F3DF9E]/85">
                Gold Karatage ({unit})
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {goldItems.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-[#D4AF37]/25 bg-white/[0.04] px-2.5 py-1.5"
                  >
                    <div className="flex items-center justify-between text-[10px] text-white/65">
                      <span className="font-bold text-[#F3DF9E]">{item.label}</span>
                      <span className="font-mono">{item.purity}</span>
                    </div>
                    <p className="font-mono text-xs font-extrabold text-white mt-0.5">
                      {formatBullionINR(item.rate, unit)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {silverItems.length > 0 && (
            <div className="space-y-1.5 pt-1 border-t border-white/10">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#E2E8F0]/85">
                Silver ({unit})
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {silverItems.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-[#CBD5E1]/25 bg-white/[0.04] px-2.5 py-1.5"
                  >
                    <div className="flex items-center justify-between text-[10px] text-white/65">
                      <span className="font-bold text-[#E2E8F0]">{item.label}</span>
                      <span>{item.purity}</span>
                    </div>
                    <p className="font-mono text-xs font-extrabold text-white mt-0.5">
                      {formatBullionINR(item.rate, unit)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
