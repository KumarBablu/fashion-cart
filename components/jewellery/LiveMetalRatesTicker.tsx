"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MetalRatesConfig, PreviousCloseRates } from "@/lib/jewellery/metal-rates";
import type { JewellerySegmentSlug } from "@/lib/jewellery/segments";

type RateSource = "store-rate" | "live-spot" | "unconfigured";

type RateKey =
  | "gold24kPerGram"
  | "gold22kPerGram"
  | "gold21kPerGram"
  | "gold20kPerGram"
  | "gold18kPerGram"
  | "gold14kPerGram"
  | "silver999PerGram"
  | "silver925PerGram";

type DeltaEntry = {
  diff: number;
  pct: number;
  dir: "up" | "down";
  kind: "tick" | "session";
};

function formatBullionINR(perGram: number, unit: "1g" | "10g"): string {
  const scaled = (perGram || 0) * (unit === "10g" ? 10 : 1);
  return `₹${scaled.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDeltaBadge(entry: DeltaEntry, unit: "1g" | "10g"): string {
  const scaled = Math.abs(entry.diff) * (unit === "10g" ? 10 : 1);
  const arrow = entry.dir === "up" ? "▲ +" : "▼ -";
  const pctStr = entry.pct !== 0 ? ` (${entry.dir === "up" ? "+" : "-"}${Math.abs(entry.pct).toFixed(2)}%)` : "";
  return `${arrow}₹${scaled.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}${pctStr}`;
}

function formatUpdatedLabel(iso?: string | null): string | null {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  } catch {
    return null;
  }
}

const TRACKED_KEYS: RateKey[] = [
  "gold24kPerGram",
  "gold22kPerGram",
  "gold21kPerGram",
  "gold20kPerGram",
  "gold18kPerGram",
  "gold14kPerGram",
  "silver999PerGram",
  "silver925PerGram",
];

export default function LiveMetalRatesTicker({
  initialRates = null,
  initialSource = "unconfigured",
  initialPrevCloseRates = null,
  variant = "bar",
  activeSegment = null,
}: {
  initialRates?: MetalRatesConfig | null;
  initialSource?: RateSource;
  initialPrevCloseRates?: PreviousCloseRates | null;
  variant?: "bar" | "gateway";
  activeSegment?: JewellerySegmentSlug | null;
}) {
  const [rates, setRates] = useState<MetalRatesConfig | null>(initialRates);
  const [source, setSource] = useState<RateSource>(initialSource);
  const [prevClose, setPrevClose] = useState<PreviousCloseRates | null>(initialPrevCloseRates);
  const [unit, setUnit] = useState<"1g" | "10g">("1g");
  const [open, setOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [tickDeltas, setTickDeltas] = useState<Partial<Record<RateKey, DeltaEntry>>>({});
  const [flashTickAt, setFlashTickAt] = useState<number>(0);
  const [lastSyncedMs, setLastSyncedMs] = useState<number>(() => Date.now());
  const [secondsAgo, setSecondsAgo] = useState<number>(0);
  const prevRatesRef = useRef<MetalRatesConfig | null>(initialRates);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setRates(initialRates);
    setSource(initialSource);
    if (initialPrevCloseRates) setPrevClose(initialPrevCloseRates);
    if (initialRates && !prevRatesRef.current) {
      prevRatesRef.current = initialRates;
    }
  }, [initialRates, initialSource, initialPrevCloseRates]);

  const fetchLatestRates = useCallback(async (forceFresh = true) => {
    try {
      if (forceFresh) setRefreshing(true);
      const url = forceFresh ? "/api/jewellery/metal-rates?fresh=1" : "/api/jewellery/metal-rates";
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const nextRates: MetalRatesConfig | undefined = data?.rates;
      if (data?.previousCloseRates) {
        setPrevClose(data.previousCloseRates);
      }
      if (nextRates) {
        const prev = prevRatesRef.current;
        const now = Date.now();
        if (prev) {
          const nextDeltas: Partial<Record<RateKey, DeltaEntry>> = {};
          let anyChanged = false;
          for (const k of TRACKED_KEYS) {
            const pVal = Number(prev[k] || 0);
            const nVal = Number(nextRates[k] || 0);
            const diff = Math.round((nVal - pVal) * 100) / 100;
            if (pVal > 0 && nVal > 0 && Math.abs(diff) >= 0.01) {
              anyChanged = true;
              nextDeltas[k] = {
                diff,
                pct: (diff / pVal) * 100,
                dir: diff > 0 ? "up" : "down",
                kind: "tick",
              };
            }
          }
          if (anyChanged) {
            setTickDeltas((old) => ({ ...old, ...nextDeltas }));
            setFlashTickAt(now);
          }
        }
        prevRatesRef.current = nextRates;
        setRates(nextRates);
        setLastSyncedMs(now);
        setSecondsAgo(0);
      }
      if (data?.source) setSource(data.source);
    } catch {
      // Non-fatal background poll error
    } finally {
      if (forceFresh) setRefreshing(false);
    }
  }, []);

  // Poll every 8s when live-spot is active (or every 45s in store-rate override mode)
  useEffect(() => {
    let cancelled = false;
    const pollMs = source === "store-rate" ? 45_000 : 8_000;

    const runSync = () => {
      if (!cancelled && typeof document !== "undefined" && document.visibilityState !== "hidden") {
        void fetchLatestRates(source !== "store-rate");
      }
    };

    runSync();
    const pollTimer = setInterval(runSync, pollMs);
    const onVisibility = () => {
      if (document.visibilityState === "visible") runSync();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      clearInterval(pollTimer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [fetchLatestRates, source]);

  // Live 1s heartbeat timer ("Synced Xs ago") while visible
  useEffect(() => {
    const tickSec = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "hidden") {
        setSecondsAgo(Math.max(0, Math.floor((Date.now() - lastSyncedMs) / 1000)));
      }
    }, 1000);
    return () => clearInterval(tickSec);
  }, [lastSyncedMs]);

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

  // Prefer live mid-session tick delta if present, otherwise real 24h change vs previous close
  const getMovement = (key: RateKey, currentVal: number): DeltaEntry | null => {
    const liveTick = tickDeltas[key];
    if (liveTick) return liveTick;
    if (!prevClose || source !== "live-spot") return null;
    const baseVal = Number(prevClose[key] || 0);
    if (baseVal <= 0 || currentVal <= 0) return null;
    const diff = Math.round((currentVal - baseVal) * 100) / 100;
    if (Math.abs(diff) < 0.01) return null;
    return {
      diff,
      pct: (diff / baseVal) * 100,
      dir: diff > 0 ? "up" : "down",
      kind: "session",
    };
  };

  const goldItems: { key: RateKey; label: string; purity: string; rate: number }[] = hasGold
    ? [
        { key: "gold24kPerGram" as RateKey, label: "24K", purity: "999", rate: rates!.gold24kPerGram },
        { key: "gold22kPerGram" as RateKey, label: "22K", purity: "916", rate: rates!.gold22kPerGram },
        { key: "gold21kPerGram" as RateKey, label: "21K", purity: "875", rate: rates!.gold21kPerGram },
        { key: "gold20kPerGram" as RateKey, label: "20K", purity: "833", rate: rates!.gold20kPerGram },
        { key: "gold18kPerGram" as RateKey, label: "18K", purity: "750", rate: rates!.gold18kPerGram },
        { key: "gold14kPerGram" as RateKey, label: "14K", purity: "585", rate: rates!.gold14kPerGram },
      ].filter((g) => g.rate > 0)
    : [];

  const silverItems: { key: RateKey; label: string; purity: string; rate: number }[] = hasSilver
    ? [
        { key: "silver999PerGram" as RateKey, label: "Silver 999", purity: "Fine", rate: rates!.silver999PerGram },
        { key: "silver925PerGram" as RateKey, label: "Silver 925", purity: "Sterling", rate: rates!.silver925PerGram },
      ].filter((s) => s.rate > 0)
    : [];

  const updatedLabel = formatUpdatedLabel(rates?.updatedAtIso);
  const unitSuffix = unit === "10g" ? "/10g" : "/g";
  const isFreshFlash = flashTickAt > 0 && Date.now() - flashTickAt < 3000;

  if (variant === "gateway") {
    const streamTokens = [
      ...goldItems.map((g) => ({ ...g, kind: "gold" as const, title: `${g.label} Gold` })),
      ...silverItems.map((s) => ({ ...s, kind: "silver" as const, title: s.label })),
    ];

    return (
      <section
        aria-label="Live Gold and Silver Rates"
        className="rounded-2xl border border-[#D4AF37]/30 bg-white/[0.04] backdrop-blur-md px-4 sm:px-6 py-4 shadow-[0_14px_40px_-14px_rgba(0,0,0,0.45)] space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#F3DF9E]">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
              </span>
              <span>Today&apos;s Live Bullion Rates</span>
            </span>
            <span className="text-[10px] text-white/60">
              {source === "store-rate"
                ? "• Boutique Fixed Rate"
                : `• Live Tick (${secondsAgo}s ago)`}
            </span>
            {updatedLabel && (
              <span className="hidden md:inline text-[10px] text-white/50">· Feed: {updatedLabel}</span>
            )}
            <button
              type="button"
              onClick={() => void fetchLatestRates(true)}
              disabled={refreshing}
              title="Refresh live bullion movement now"
              className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white/8 hover:bg-white/16 border border-white/15 text-[#F3DF9E] transition-colors cursor-pointer disabled:opacity-50"
            >
              {refreshing ? "Syncing…" : "↻ Refresh"}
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

        {/* Continuous Horizontal Live Market Ticker Stream */}
        <div className="overflow-hidden luxury-marquee-fade rounded-xl border border-white/10 bg-black/25 py-1.5">
          <div className="bullion-stream-track items-center gap-6 px-3 text-[11px] font-mono">
            {[0, 1].map((dup) => (
              <div key={dup} className="flex items-center gap-6 shrink-0" aria-hidden={dup === 1}>
                {streamTokens.map((tok) => {
                  const d = getMovement(tok.key, tok.rate);
                  return (
                    <span key={`${dup}-${tok.key}`} className="inline-flex items-center gap-1.5 shrink-0">
                      <span
                        className={`font-bold uppercase text-[10px] ${
                          tok.kind === "gold" ? "text-[#F3DF9E]" : "text-[#CBD5E1]"
                        }`}
                      >
                        {tok.title}
                      </span>
                      <span className="font-extrabold text-white">
                        {formatBullionINR(tok.rate, unit)}
                        <span className="text-white/50 text-[10px]">{unitSuffix}</span>
                      </span>
                      {d && (
                        <span
                          className={`text-[10px] font-bold ${
                            d.dir === "up" ? "text-emerald-400" : "text-rose-400"
                          }`}
                        >
                          {formatDeltaBadge(d, unit)}
                        </span>
                      )}
                      <span className="text-white/25 pl-3">◆</span>
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* 8-Card Karat & Purity Breakdown */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {goldItems.map((item) => {
            const d = getMovement(item.key, item.rate);
            const cardFlash =
              tickDeltas[item.key] && isFreshFlash
                ? tickDeltas[item.key]!.dir === "up"
                  ? "ring-1 ring-emerald-400/70 bg-emerald-950/35"
                  : "ring-1 ring-rose-400/70 bg-rose-950/35"
                : "";
            return (
              <div
                key={item.label}
                className={`rounded-xl border border-[#D4AF37]/25 bg-gradient-to-br from-[#2B200A]/80 to-[#181205]/80 px-3 py-2 flex flex-col justify-between transition-all duration-500 ${cardFlash}`}
              >
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-extrabold text-[#F3DF9E]">{item.label} Gold</span>
                  <span className="text-white/45 font-mono">{item.purity}</span>
                </div>
                <p className="font-mono text-xs sm:text-[13px] font-black text-white mt-0.5 tabular-nums">
                  {formatBullionINR(item.rate, unit)}
                  <span className="text-[10px] font-normal text-white/60">{unitSuffix}</span>
                </p>
                {d && (
                  <span
                    className={`text-[9.5px] font-mono font-bold mt-0.5 leading-tight ${
                      d.dir === "up" ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {formatDeltaBadge(d, unit)}
                  </span>
                )}
              </div>
            );
          })}
          {silverItems.map((item) => {
            const d = getMovement(item.key, item.rate);
            const cardFlash =
              tickDeltas[item.key] && isFreshFlash
                ? tickDeltas[item.key]!.dir === "up"
                  ? "ring-1 ring-emerald-400/70 bg-emerald-950/35"
                  : "ring-1 ring-rose-400/70 bg-rose-950/35"
                : "";
            return (
              <div
                key={item.label}
                className={`rounded-xl border border-[#CBD5E1]/30 bg-gradient-to-br from-[#1C2636]/80 to-[#111722]/80 px-3 py-2 flex flex-col justify-between transition-all duration-500 ${cardFlash}`}
              >
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-extrabold text-[#E2E8F0]">{item.label}</span>
                  <span className="text-white/45">{item.purity}</span>
                </div>
                <p className="font-mono text-xs sm:text-[13px] font-black text-white mt-0.5 tabular-nums">
                  {formatBullionINR(item.rate, unit)}
                  <span className="text-[10px] font-normal text-white/60">{unitSuffix}</span>
                </p>
                {d && (
                  <span
                    className={`text-[9.5px] font-mono font-bold mt-0.5 leading-tight ${
                      d.dir === "up" ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {formatDeltaBadge(d, unit)}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  // Compact Bar + Expandable Live Rate Card inside JewellerySegmentBar
  const g24Delta = getMovement("gold24kPerGram", rates!.gold24kPerGram);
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
  const primarySilverKey: RateKey =
    activeSegment === "silver" && rates!.silver925PerGram > 0 ? "silver925PerGram" : "silver999PerGram";
  const sDelta = getMovement(primarySilverKey, primarySilverRate);
  const highlightSilver = hasSilver && primarySilverRate > 0
    ? `${primarySilverLabel}: ${formatBullionINR(primarySilverRate, unit)}${unitSuffix}`
    : null;

  const headlineDelta = activeSegment === "silver" ? sDelta : g24Delta;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className={`inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 hover:bg-white/18 border text-[10px] sm:text-[11px] font-semibold text-white transition-all cursor-pointer max-w-full ${
          isFreshFlash && headlineDelta?.kind === "tick"
            ? headlineDelta.dir === "up"
              ? "border-emerald-400/75 bg-emerald-500/20"
              : "border-rose-400/75 bg-rose-500/20"
            : "border-white/20"
        }`}
      >
        <span className="relative flex h-1.5 w-1.5 shrink-0" aria-hidden="true">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-400" />
        </span>
        <span className="font-bold text-[#F3DF9E] uppercase tracking-wider shrink-0">
          Live
        </span>
        <span className="font-mono text-white/95 truncate tabular-nums">
          {[highlightGold, highlight22K, highlight18K, highlightSilver]
            .filter(Boolean)
            .slice(0, activeSegment === "silver" ? 3 : 4)
            .join(" · ")}
        </span>
        {headlineDelta && (
          <span
            className={`hidden sm:inline font-mono text-[10px] font-bold shrink-0 ${
              headlineDelta.dir === "up" ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            {headlineDelta.dir === "up" ? "▲" : "▼"} {Math.abs(headlineDelta.pct).toFixed(2)}%
          </span>
        )}
        <span className="text-[9px] text-white/70 shrink-0">{open ? "▴" : "▾"}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Live Gold and Silver Bullion Rates"
          className="absolute left-0 sm:left-auto sm:right-0 mt-2 z-50 w-[min(92vw,420px)] rounded-2xl border border-[#D4AF37]/40 bg-[#12151E] text-white p-4 shadow-2xl space-y-3"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#F3DF9E] flex items-center gap-1.5">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                </span>
                <span>Live Gold &amp; Silver Stream</span>
              </p>
              <p className="text-[10px] text-white/60 mt-0.5">
                {source === "store-rate"
                  ? "Active Boutique Bullion Rate"
                  : `Auto-updating · synced ${secondsAgo}s ago`}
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
                {goldItems.map((item) => {
                  const d = getMovement(item.key, item.rate);
                  return (
                    <div
                      key={item.label}
                      className="rounded-xl border border-[#D4AF37]/25 bg-white/[0.04] px-2.5 py-1.5"
                    >
                      <div className="flex items-center justify-between text-[10px] text-white/65">
                        <span className="font-bold text-[#F3DF9E]">{item.label}</span>
                        <span className="font-mono">{item.purity}</span>
                      </div>
                      <p className="font-mono text-xs font-extrabold text-white mt-0.5 tabular-nums">
                        {formatBullionINR(item.rate, unit)}
                      </p>
                      {d && (
                        <span
                          className={`block font-mono text-[9px] font-bold leading-tight mt-0.5 ${
                            d.dir === "up" ? "text-emerald-400" : "text-rose-400"
                          }`}
                        >
                          {formatDeltaBadge(d, unit)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {silverItems.length > 0 && (
            <div className="space-y-1.5 pt-1 border-t border-white/10">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#E2E8F0]/85">
                Silver ({unit})
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {silverItems.map((item) => {
                  const d = getMovement(item.key, item.rate);
                  return (
                    <div
                      key={item.label}
                      className="rounded-xl border border-[#CBD5E1]/25 bg-white/[0.04] px-2.5 py-1.5"
                    >
                      <div className="flex items-center justify-between text-[10px] text-white/65">
                        <span className="font-bold text-[#E2E8F0]">{item.label}</span>
                        <span>{item.purity}</span>
                      </div>
                      <p className="font-mono text-xs font-extrabold text-white mt-0.5 tabular-nums">
                        {formatBullionINR(item.rate, unit)}
                      </p>
                      {d && (
                        <span
                          className={`block font-mono text-[9px] font-bold leading-tight mt-0.5 ${
                            d.dir === "up" ? "text-emerald-400" : "text-rose-400"
                          }`}
                        >
                          {formatDeltaBadge(d, unit)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
