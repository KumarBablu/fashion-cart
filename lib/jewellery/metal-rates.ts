import { getDb } from "@/lib/db";
import {
  EMPTY_METAL_RATES,
  composeZaveriParityRates,
  deriveGoldKaratRates,
  parseAllIndiaBullionHtml,
  parseIbjaRatesHtml,
  round2,
  type MetalRatesConfig,
  type PreviousCloseRates,
} from "./bullion-parser";

export {
  EMPTY_METAL_RATES,
  deriveGoldKaratRates,
  parseAllIndiaBullionHtml,
  parseIbjaRatesHtml,
  type MetalRatesConfig,
  type PreviousCloseRates,
};

const RATE_COUNTER_IDS = {
  gold24k: "metal-rate-gold-24k",
  gold22k: "metal-rate-gold-22k",
  gold21k: "metal-rate-gold-21k",
  gold20k: "metal-rate-gold-20k",
  gold18k: "metal-rate-gold-18k",
  gold14k: "metal-rate-gold-14k",
  silver999: "metal-rate-silver-999",
  silver925: "metal-rate-silver-925",
  updatedMin: "metal-rate-updated-min",
} as const;

export async function getConfiguredMetalRates(): Promise<MetalRatesConfig> {
  try {
    const db = getDb("jewellery");
    const ids = Object.values(RATE_COUNTER_IDS);
    const rows = await db.counter.findMany({
      where: { id: { in: ids } },
    });

    if (!rows || rows.length === 0) {
      return { ...EMPTY_METAL_RATES };
    }

    const byId = new Map(rows.map((r) => [r.id, r.value]));
    const toRupees = (id: string) => round2((byId.get(id) ?? 0) / 100);
    const gold24 = toRupees(RATE_COUNTER_IDS.gold24k);
    const derived = deriveGoldKaratRates(gold24);
    const updatedMin = byId.get(RATE_COUNTER_IDS.updatedMin) || 0;

    return {
      gold24kPerGram: gold24,
      gold22kPerGram: toRupees(RATE_COUNTER_IDS.gold22k) || derived.gold22kPerGram,
      gold21kPerGram: toRupees(RATE_COUNTER_IDS.gold21k) || derived.gold21kPerGram,
      gold20kPerGram: toRupees(RATE_COUNTER_IDS.gold20k) || derived.gold20kPerGram,
      gold18kPerGram: toRupees(RATE_COUNTER_IDS.gold18k) || derived.gold18kPerGram,
      gold14kPerGram: toRupees(RATE_COUNTER_IDS.gold14k) || derived.gold14kPerGram,
      silver999PerGram: toRupees(RATE_COUNTER_IDS.silver999),
      silver925PerGram:
        toRupees(RATE_COUNTER_IDS.silver925) ||
        round2(toRupees(RATE_COUNTER_IDS.silver999) * 0.925),
      updatedAtIso: updatedMin > 0 ? new Date(updatedMin * 60_000).toISOString() : null,
    };
  } catch (err) {
    console.warn("[MetalRates] Falling back to empty rates:", err);
    return { ...EMPTY_METAL_RATES };
  }
}

/**
 * Effective rates used across storefront pricing, product details, cart, checkout & admin preview:
 * uses Admin fixed rates when set (> 0), otherwise auto-syncs live market spot prices.
 */
export async function getMetalRates(): Promise<MetalRatesConfig> {
  const { rates } = await getEffectivePublicMetalRates();
  return rates;
}

export async function saveMetalRates(
  input: Partial<Omit<MetalRatesConfig, "updatedAtIso">>
): Promise<MetalRatesConfig> {
  const db = getDb("jewellery");
  const gold24 = Math.max(0, Number(input.gold24kPerGram) || 0);
  const derived = deriveGoldKaratRates(gold24);
  const silver999 = Math.max(0, Number(input.silver999PerGram) || 0);
  const silver925 =
    input.silver925PerGram !== undefined && Number(input.silver925PerGram) > 0
      ? Math.max(0, Number(input.silver925PerGram))
      : round2(silver999 * 0.925);

  const pick = (explicit: number | undefined, fallback: number) =>
    explicit !== undefined && explicit > 0 ? round2(explicit) : fallback;

  const finalRates: MetalRatesConfig = {
    gold24kPerGram: derived.gold24kPerGram,
    gold22kPerGram: pick(input.gold22kPerGram, derived.gold22kPerGram),
    gold21kPerGram: pick(input.gold21kPerGram, derived.gold21kPerGram),
    gold20kPerGram: pick(input.gold20kPerGram, derived.gold20kPerGram),
    gold18kPerGram: pick(input.gold18kPerGram, derived.gold18kPerGram),
    gold14kPerGram: pick(input.gold14kPerGram, derived.gold14kPerGram),
    silver999PerGram: round2(silver999),
    silver925PerGram: round2(silver925),
    updatedAtIso: new Date().toISOString(),
  };

  const nowMin = Math.floor(Date.now() / 60_000);
  const pairs: [string, number][] = [
    [RATE_COUNTER_IDS.gold24k, Math.round(finalRates.gold24kPerGram * 100)],
    [RATE_COUNTER_IDS.gold22k, Math.round(finalRates.gold22kPerGram * 100)],
    [RATE_COUNTER_IDS.gold21k, Math.round(finalRates.gold21kPerGram * 100)],
    [RATE_COUNTER_IDS.gold20k, Math.round(finalRates.gold20kPerGram * 100)],
    [RATE_COUNTER_IDS.gold18k, Math.round(finalRates.gold18kPerGram * 100)],
    [RATE_COUNTER_IDS.gold14k, Math.round(finalRates.gold14kPerGram * 100)],
    [RATE_COUNTER_IDS.silver999, Math.round(finalRates.silver999PerGram * 100)],
    [RATE_COUNTER_IDS.silver925, Math.round(finalRates.silver925PerGram * 100)],
    [RATE_COUNTER_IDS.updatedMin, nowMin],
  ];

  await Promise.all(
    pairs.map(([id, value]) =>
      db.counter.upsert({
        where: { id },
        update: { value },
        create: { id, value },
      })
    )
  );

  gSpotCache.__fcLiveBullionCache = undefined;
  return finalRates;
}

export type EffectiveMetalRatesResult = {
  rates: MetalRatesConfig;
  source: "store-rate" | "live-spot" | "unconfigured";
  previousCloseRates?: PreviousCloseRates | null;
  feedLabel?: string;
};

const SPOT_CACHE_TTL_MS = 3_000;
const FX_CACHE_TTL_MS = 5 * 60_000;
const PREV_CLOSE_TTL_MS = 60 * 60_000;
const gSpotCache = globalThis as unknown as {
  __fcLiveBullionCache?: {
    rates: MetalRatesConfig;
    previousCloseRates?: PreviousCloseRates | null;
    feedLabel?: string;
    expiresAt: number;
  };
  __fcUsdInrCache?: { rate: number; expiresAt: number };
  __fcPrevCloseCache?: { rates: PreviousCloseRates; expiresAt: number };
};

function shiftIsoDate(isoDate: string, daysBack: number): string | null {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  d.setUTCDate(d.getUTCDate() - daysBack);
  return d.toISOString().slice(0, 10);
}

/**
 * Fetches previous session/day INR bullion close from jsDelivr currency-api history
 * (cached for 1h) so the customer ticker always renders real 24h ▲/▼ price & % changes.
 */
async function getPreviousCloseBullionRates(): Promise<PreviousCloseRates | null> {
  const cached = gSpotCache.__fcPrevCloseCache;
  if (cached && cached.expiresAt > Date.now()) {
    return cached.rates;
  }

  try {
    const signal =
      typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
        ? AbortSignal.timeout(3500)
        : undefined;

    const latestRes = await fetch(
      "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xau.json",
      { cache: "no-store", signal }
    );
    if (!latestRes.ok) return cached?.rates ?? null;
    const latestJson = await latestRes.json();
    const latestDate = typeof latestJson?.date === "string" ? latestJson.date : null;
    if (!latestDate) return cached?.rates ?? null;

    for (const backDays of [1, 2, 3]) {
      const targetDate = shiftIsoDate(latestDate, backDays);
      if (!targetDate) continue;
      const [prevXauRes, prevXagRes] = await Promise.all([
        fetch(
          `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${targetDate}/v1/currencies/xau.json`,
          { cache: "no-store", signal }
        ),
        fetch(
          `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${targetDate}/v1/currencies/xag.json`,
          { cache: "no-store", signal }
        ),
      ]);
      if (prevXauRes.ok && prevXagRes.ok) {
        const [prevXauJson, prevXagJson] = await Promise.all([
          prevXauRes.json(),
          prevXagRes.json(),
        ]);
        const xauInr = Number(prevXauJson?.xau?.inr);
        const xagInr = Number(prevXagJson?.xag?.inr);
        if (xauInr > 0 && xagInr > 0) {
          const built = buildSpotResult(xauInr / TROY_OZ_GRAMS, xagInr / TROY_OZ_GRAMS, "prev-close");
          gSpotCache.__fcPrevCloseCache = {
            rates: built.rates,
            expiresAt: Date.now() + PREV_CLOSE_TTL_MS,
          };
          return built.rates;
        }
      }
    }
  } catch {
    return cached?.rates ?? null;
  }

  return cached?.rates ?? null;
}

/**
 * Returns admin-configured store bullion rates if any are saved (> 0),
 * otherwise automatically fetches real-time spot prices cached for 5s so
 * storefront ticker movements and dynamic Gold/Silver prices reflect live changes.
 */
export async function getEffectivePublicMetalRates(forceFresh = false): Promise<EffectiveMetalRatesResult> {
  const configured = await getConfiguredMetalRates();
  if (configured.gold24kPerGram > 0 || configured.silver999PerGram > 0) {
    return { rates: configured, source: "store-rate", previousCloseRates: null };
  }

  const cached = gSpotCache.__fcLiveBullionCache;
  if (!forceFresh && cached && cached.expiresAt > Date.now()) {
    const previousCloseRates =
      cached.previousCloseRates ?? (await getPreviousCloseBullionRates());
    return {
      rates: cached.rates,
      source: "live-spot",
      previousCloseRates,
      feedLabel: cached.feedLabel,
    };
  }

  const spot = await fetchLiveBullionSpotRates(6000);
  if (spot && (spot.rates.gold24kPerGram > 0 || spot.rates.silver999PerGram > 0)) {
    const previousCloseRates =
      spot.previousCloseRates ?? (await getPreviousCloseBullionRates());
    const withTimestamp: MetalRatesConfig = {
      ...spot.rates,
      updatedAtIso: spot.marketUpdatedAtIso || new Date().toISOString(),
    };
    gSpotCache.__fcLiveBullionCache = {
      rates: withTimestamp,
      previousCloseRates,
      feedLabel: spot.source,
      expiresAt: Date.now() + SPOT_CACHE_TTL_MS,
    };
    return {
      rates: withTimestamp,
      source: "live-spot",
      previousCloseRates,
      feedLabel: spot.source,
    };
  }

  return { rates: configured, source: "unconfigured", previousCloseRates: null };
}

const TROY_OZ_GRAMS = 31.1034768;

function buildSpotResult(
  gold24kPerGram: number,
  silver999PerGram: number,
  source: string,
  marketUpdatedAtIso?: string | null
) {
  const derived = deriveGoldKaratRates(round2(gold24kPerGram));
  const silver999 = round2(silver999PerGram);
  return {
    rates: {
      ...derived,
      silver999PerGram: silver999,
      silver925PerGram: round2(silver999 * 0.925),
    },
    source,
    marketUpdatedAtIso: marketUpdatedAtIso ?? null,
  };
}

async function getCachedUsdInr(signal?: AbortSignal): Promise<number | null> {
  const fxCached = gSpotCache.__fcUsdInrCache;
  if (fxCached && fxCached.expiresAt > Date.now()) {
    return fxCached.rate;
  }
  const fxRes = await fetch("https://open.er-api.com/v6/latest/USD", { cache: "no-store", signal });
  if (!fxRes.ok) return fxCached?.rate ?? null;
  const fxData = await fxRes.json();
  const usdInr = Number(fxData?.rates?.INR);
  if (usdInr > 0) {
    gSpotCache.__fcUsdInrCache = { rate: usdInr, expiresAt: Date.now() + FX_CACHE_TTL_MS };
    return usdInr;
  }
  return fxCached?.rate ?? null;
}

/**
 * Best-effort live spot bullion fetch prioritizing real-time Indian Zaveri Bazar rates
 * (All India Bullion reference feed) with XAU/XAG + CDN INR fallbacks.
 */
export async function fetchLiveBullionSpotRates(timeoutMs = 6000): Promise<{
  rates: Omit<MetalRatesConfig, "updatedAtIso">;
  previousCloseRates?: PreviousCloseRates | null;
  source: string;
  marketUpdatedAtIso?: string | null;
} | null> {
  const makeSignal = (ms = timeoutMs) =>
    typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
      ? AbortSignal.timeout(ms)
      : undefined;

  const browserHeaders: Record<string, string> = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    Accept:
      "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "en-IN,en-GB;q=0.9,en-US;q=0.8,en;q=0.7",
    "Cache-Control": "no-cache",
    Pragma: "no-cache",
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "none",
    "Sec-Fetch-User": "?1",
    "Upgrade-Insecure-Requests": "1",
  };

  // Optional Mumbai Edge relay URL when running inside Vercel production (static allowlisted host, zero SSRF)
  const edgeRelayUrl =
    process.env.VERCEL === "1"
      ? "https://jyomera.vercel.app/api/jewellery/aib-edge"
      : null;

  // 1, 2 & 3. Fetch All India Bullion (direct + gold-rate-today + bom1 Edge), IBJA benchmark & 24/7 real-time spot ticks concurrently
  const [
    aibHomeOutcome,
    aibTodayOutcome,
    aibEdgeOutcome,
    ibjaOutcome,
    krakenOutcome,
    sqSilverOutcome,
    cdnSilverOutcome,
  ] = await Promise.allSettled([
    fetch("https://allindiabullion.com/", {
      cache: "no-store",
      signal: makeSignal(),
      headers: browserHeaders,
    }).then(async (res) => (res.ok ? parseAllIndiaBullionHtml(await res.text()) : null)),
    fetch("https://allindiabullion.com/gold-rate-today", {
      cache: "no-store",
      signal: makeSignal(),
      headers: browserHeaders,
    }).then(async (res) => (res.ok ? parseAllIndiaBullionHtml(await res.text()) : null)),
    edgeRelayUrl
      ? fetch(edgeRelayUrl, { cache: "no-store", signal: makeSignal() }).then(async (res) => {
          if (!res.ok) return null;
          const json = await res.json();
          if (json?.ok && json?.rates?.gold24kPerGram > 0) {
            return {
              rates: json.rates as Omit<MetalRatesConfig, "updatedAtIso">,
              previousCloseRates: (json.previousCloseRates ?? null) as PreviousCloseRates | null,
              source: (json.feedLabel as string) || "Live AIB Reference Rate (INR)",
            };
          }
          return null;
        })
      : Promise.resolve(null),
    fetch("https://www.ibjarates.com/", {
      cache: "no-store",
      signal: makeSignal(),
      headers: {
        "User-Agent": browserHeaders["User-Agent"],
        Accept: "text/html,application/xhtml+xml",
      },
    }).then(async (res) => (res.ok ? parseIbjaRatesHtml(await res.text()) : null)),
    fetch("https://api.kraken.com/0/public/Ticker?pair=PAXGUSD", {
      cache: "no-store",
      signal: makeSignal(4000),
    }).then(async (res) => (res.ok ? res.json() : null)),
    fetch("https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/XAG/USD", {
      cache: "no-store",
      signal: makeSignal(4000),
    }).then(async (res) => (res.ok ? res.json() : null)),
    fetch("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xag.json", {
      cache: "no-store",
      signal: makeSignal(4000),
    }).then(async (res) => (res.ok ? res.json() : null)),
  ]);

  const aibParsed =
    (aibHomeOutcome.status === "fulfilled" ? aibHomeOutcome.value : null) ??
    (aibTodayOutcome.status === "fulfilled" ? aibTodayOutcome.value : null) ??
    (aibEdgeOutcome.status === "fulfilled" ? aibEdgeOutcome.value : null);
  if (aibParsed) {
    return {
      rates: aibParsed.rates,
      previousCloseRates: aibParsed.previousCloseRates,
      source: aibParsed.source,
      marketUpdatedAtIso: new Date().toISOString(),
    };
  }

  const ibjaParsed = ibjaOutcome.status === "fulfilled" ? ibjaOutcome.value : null;
  if (ibjaParsed) {
    // Compute stateless live intraday factor from 24/7 Kraken PAXG/USD physical-gold trades (vs 24h VWAP)
    let goldIntradayFactor = 1;
    const krakenJson = krakenOutcome.status === "fulfilled" ? krakenOutcome.value : null;
    const paxgTicker = krakenJson?.result?.PAXGUSD;
    if (paxgTicker) {
      const ask = Number(paxgTicker.a?.[0]);
      const bid = Number(paxgTicker.b?.[0]);
      const last = Number(paxgTicker.c?.[0]);
      const vwap24h = Number(paxgTicker.p?.[1]);
      if (ask > 0 && bid > 0 && last > 0 && vwap24h > 0) {
        const liveSpot = ((bid + ask) / 2) * 0.4 + last * 0.6;
        goldIntradayFactor = liveSpot / vwap24h;
      }
    }

    // Compute stateless live Silver intraday factor from Swissquote XAG/USD quote vs daily XAG reference
    let silverIntradayFactor = 1;
    const sqJson = sqSilverOutcome.status === "fulfilled" ? sqSilverOutcome.value : null;
    const cdnXagJson = cdnSilverOutcome.status === "fulfilled" ? cdnSilverOutcome.value : null;
    const sqProfile = sqJson?.[0]?.spreadProfilePrices?.[0];
    const cdnXagUsd = Number(cdnXagJson?.xag?.usd);
    if (sqProfile?.bid > 0 && sqProfile?.ask > 0 && cdnXagUsd > 0) {
      const liveXagMid = (Number(sqProfile.bid) + Number(sqProfile.ask)) / 2;
      const ratio = liveXagMid / cdnXagUsd;
      silverIntradayFactor = 1 + (ratio - 1) * 0.5;
    }

    const composed = composeZaveriParityRates(
      ibjaParsed,
      goldIntradayFactor,
      silverIntradayFactor
    );
    return {
      rates: composed.rates,
      previousCloseRates: composed.previousCloseRates,
      source: composed.source,
      marketUpdatedAtIso: new Date().toISOString(),
    };
  }

  // 3. Fallback: Real-time XAU + XAG USD spot × cached USD/INR FX
  try {
    const signal = makeSignal();
    const [xauRes, xagRes, usdInr] = await Promise.all([
      fetch("https://api.gold-api.com/price/XAU", { cache: "no-store", signal }),
      fetch("https://api.gold-api.com/price/XAG", { cache: "no-store", signal }),
      getCachedUsdInr(signal),
    ]);

    if (xauRes.ok && xagRes.ok && usdInr && usdInr > 0) {
      const [xauData, xagData] = await Promise.all([xauRes.json(), xagRes.json()]);
      const xauUsd = Number(xauData?.price);
      const xagUsd = Number(xagData?.price);
      if (xauUsd > 0 && xagUsd > 0) {
        return buildSpotResult(
          (xauUsd * usdInr) / TROY_OZ_GRAMS,
          (xagUsd * usdInr) / TROY_OZ_GRAMS,
          "Live Spot Bullion (XAU/XAG × INR)",
          typeof xauData?.updatedAt === "string" ? xauData.updatedAt : null
        );
      }
    }
  } catch {
    // Fall through to CDN mirror
  }

  // 2. Fallback: jsDelivr CDN currency-api (XAU/XAG direct INR troy oz rates)
  try {
    const signal = makeSignal();
    const [xauCdnRes, xagCdnRes] = await Promise.all([
      fetch("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xau.json", {
        cache: "no-store",
        signal,
      }),
      fetch("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xag.json", {
        cache: "no-store",
        signal,
      }),
    ]);

    if (xauCdnRes.ok && xagCdnRes.ok) {
      const [xauCdn, xagCdn] = await Promise.all([xauCdnRes.json(), xagCdnRes.json()]);
      const xauInr = Number(xauCdn?.xau?.inr);
      const xagInr = Number(xagCdn?.xag?.inr);
      if (xauInr > 0 && xagInr > 0) {
        return buildSpotResult(
          xauInr / TROY_OZ_GRAMS,
          xagInr / TROY_OZ_GRAMS,
          "Global Bullion Reference (INR)"
        );
      }
    }
  } catch {
    // Fall through to goldprice.org
  }

  // 3. Secondary Fallback: goldprice.org INR endpoint
  try {
    const res = await fetch("https://data-asg.goldprice.org/dbXRates/INR", {
      cache: "no-store",
      signal: makeSignal(),
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; JyomeraStore/1.0)",
        Accept: "application/json",
      },
    });
    if (res.ok) {
      const data = await res.json();
      const item = data?.items?.[0];
      if (item && Number(item.xauPrice) > 0 && Number(item.xagPrice) > 0) {
        return buildSpotResult(
          Number(item.xauPrice) / TROY_OZ_GRAMS,
          Number(item.xagPrice) / TROY_OZ_GRAMS,
          "Live Spot INR (XAU/XAG)"
        );
      }
    }
  } catch {
    return null;
  }

  return null;
}
