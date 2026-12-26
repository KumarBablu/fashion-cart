import { getDb } from "@/lib/db";

export type MetalRatesConfig = {
  gold24kPerGram: number;
  gold22kPerGram: number;
  gold21kPerGram: number;
  gold20kPerGram: number;
  gold18kPerGram: number;
  gold14kPerGram: number;
  silver999PerGram: number;
  silver925PerGram: number;
  updatedAtIso: string | null;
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

export const EMPTY_METAL_RATES: MetalRatesConfig = {
  gold24kPerGram: 0,
  gold22kPerGram: 0,
  gold21kPerGram: 0,
  gold20kPerGram: 0,
  gold18kPerGram: 0,
  gold14kPerGram: 0,
  silver999PerGram: 0,
  silver925PerGram: 0,
  updatedAtIso: null,
};

function round2(n: number): number {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

/**
 * Derives standard Indian karatage per-gram rates from pure 24K Gold rate.
 */
export function deriveGoldKaratRates(rate24kPerGram: number) {
  const base = Math.max(0, Number(rate24kPerGram) || 0);
  return {
    gold24kPerGram: round2(base),
    gold22kPerGram: round2((base * 22) / 24),
    gold21kPerGram: round2((base * 21) / 24),
    gold20kPerGram: round2((base * 20) / 24),
    gold18kPerGram: round2((base * 18) / 24),
    gold14kPerGram: round2((base * 14) / 24),
  };
}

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

export type PreviousCloseRates = Omit<MetalRatesConfig, "updatedAtIso">;

export type EffectiveMetalRatesResult = {
  rates: MetalRatesConfig;
  source: "store-rate" | "live-spot" | "unconfigured";
  previousCloseRates?: PreviousCloseRates | null;
};

const SPOT_CACHE_TTL_MS = 3_000;
const FX_CACHE_TTL_MS = 5 * 60_000;
const PREV_CLOSE_TTL_MS = 60 * 60_000;
const gSpotCache = globalThis as unknown as {
  __fcLiveBullionCache?: {
    rates: MetalRatesConfig;
    previousCloseRates?: PreviousCloseRates | null;
    expiresAt: number;
  };
  __fcUsdInrCache?: { rate: number; expiresAt: number };
  __fcPrevCloseCache?: { rates: PreviousCloseRates; expiresAt: number };
};

function parseInrNumber(raw?: string | null): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[^0-9.]/g, "");
  if (!cleaned) return null;
  const val = Number(cleaned);
  return Number.isFinite(val) && val > 0 ? val : null;
}

/**
 * Parses live Zaveri Bazar (Mumbai Reference Rate) Gold & Silver INR rates and
 * vs-previous-close deltas from All India Bullion public HTML (`data-aib-live` tags).
 */
export function parseAllIndiaBullionHtml(html: string): {
  rates: Omit<MetalRatesConfig, "updatedAtIso">;
  previousCloseRates: PreviousCloseRates | null;
  source: string;
} | null {
  if (!html) return null;

  const extractFirst = (attr: string): number | null => {
    const escaped = attr.replace(/\./g, "\\.");
    const re = new RegExp(`data-aib-live="${escaped}"[^>]*>([^<]+)<`, "i");
    const m = html.match(re);
    return parseInrNumber(m?.[1]);
  };

  const g24_10g = extractFirst("gold.24k.g10");
  const g22_10g = extractFirst("gold.22k.g10");
  const g18_10g = extractFirst("gold.18k.g10");
  const s999_1kg = extractFirst("silver.999.kg1");

  if (!g24_10g || !s999_1kg || g24_10g < 10_000 || s999_1kg < 5_000) {
    return null;
  }

  const gold24k = round2(g24_10g / 10);
  const derived = deriveGoldKaratRates(gold24k);
  const gold22k = g22_10g ? round2(g22_10g / 10) : derived.gold22kPerGram;
  const gold18k = g18_10g ? round2(g18_10g / 10) : derived.gold18kPerGram;
  const silver999 = round2(s999_1kg / 1000);
  const silver925 = round2(silver999 * 0.925);

  const rates: Omit<MetalRatesConfig, "updatedAtIso"> = {
    gold24kPerGram: gold24k,
    gold22kPerGram: gold22k,
    gold21kPerGram: derived.gold21kPerGram,
    gold20kPerGram: derived.gold20kPerGram,
    gold18kPerGram: gold18k,
    gold14kPerGram: derived.gold14kPerGram,
    silver999PerGram: silver999,
    silver925PerGram: silver925,
  };

  // Extract "Gold 999 ▼ ₹219/10 g ... vs previous close" & "Silver 999 ▲ ₹86/kg ... vs previous close"
  const goldDeltaMatch = html.match(
    /Gold 999[\s\S]{0,180}?(?:aria-hidden="true">|<span[^>]*>)?\s*(▲|▼|&#9650;|&#9660;|\\u25b2|\\u25bc)?[^₹\d<]{0,25}₹\s*([0-9,]+)\s*\/\s*10\s*g/i
  );
  const silverDeltaMatch = html.match(
    /Silver 999[\s\S]{0,180}?(?:aria-hidden="true">|<span[^>]*>)?\s*(▲|▼|&#9650;|&#9660;|\\u25b2|\\u25bc)?[^₹\d<]{0,25}₹\s*([0-9,]+)\s*\/\s*kg/i
  );

  let previousCloseRates: PreviousCloseRates | null = null;
  if (goldDeltaMatch || silverDeltaMatch) {
    let prevG24 = gold24k;
    if (goldDeltaMatch) {
      const snippet = goldDeltaMatch[0];
      const isDown = /▼|&#9660;|text-rose/i.test(snippet);
      const delta10g = parseInrNumber(goldDeltaMatch[2]) ?? 0;
      const signedPerGram = (isDown ? -1 : 1) * (delta10g / 10);
      prevG24 = round2(Math.max(1, gold24k - signedPerGram));
    }

    const ratio = prevG24 / gold24k;
    let prevS999 = silver999;
    if (silverDeltaMatch) {
      const snippet = silverDeltaMatch[0];
      const isDown = /▼|&#9660;|text-rose/i.test(snippet);
      const deltaKg = parseInrNumber(silverDeltaMatch[2]) ?? 0;
      const signedPerGram = (isDown ? -1 : 1) * (deltaKg / 1000);
      prevS999 = round2(Math.max(0.1, silver999 - signedPerGram));
    }

    previousCloseRates = {
      gold24kPerGram: prevG24,
      gold22kPerGram: round2(gold22k * ratio),
      gold21kPerGram: round2(derived.gold21kPerGram * ratio),
      gold20kPerGram: round2(derived.gold20kPerGram * ratio),
      gold18kPerGram: round2(gold18k * ratio),
      gold14kPerGram: round2(derived.gold14kPerGram * ratio),
      silver999PerGram: prevS999,
      silver925PerGram: round2(prevS999 * 0.925),
    };
  }

  return {
    rates,
    previousCloseRates,
    source: "Live Zaveri Bazar Reference Rate (INR)",
  };
}

/**
 * Parses official IBJA (India Bullion & Jewellers Association, Mumbai) rates & history
 * from https://www.ibjarates.com/ HTML as an authoritative Indian fallback feed.
 */
export function parseIbjaRatesHtml(html: string): {
  rates: Omit<MetalRatesConfig, "updatedAtIso">;
  previousCloseRates: PreviousCloseRates | null;
  source: string;
} | null {
  if (!html) return null;

  const extractById = (id: string): number | null => {
    const re = new RegExp(`id="${id}"[^>]*>([^<]+)<`, "i");
    const m = html.match(re);
    return parseInrNumber(m?.[1]);
  };

  let g24 = extractById("GoldRatesCompare999");
  let g22 = extractById("GoldRatesCompare916");
  const g18 = extractById("GoldRatesCompare750");
  const g14 = extractById("GoldRatesCompare585");

  const decodeHiddenJson = (id: string): any | null => {
    const re = new RegExp(`id="${id}"[^>]*value="([^"]+)"`, "i");
    const m = html.match(re);
    if (!m?.[1]) return null;
    try {
      const unescaped = m[1]
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, "&")
        .replace(/&#39;/g, "'");
      return JSON.parse(unescaped);
    } catch {
      return null;
    }
  };

  const hdnGold = decodeHiddenJson("HdnGold");
  const hdnSilver = decodeHiddenJson("HdnSilver");

  const goldArr: number[] = Array.isArray(hdnGold?.purity999) ? hdnGold.purity999 : [];
  const gold916Arr: number[] = Array.isArray(hdnGold?.purity916) ? hdnGold.purity916 : [];
  const silverArr: number[] = Array.isArray(hdnSilver?.silverRate) ? hdnSilver.silverRate : [];

  if (goldArr.length > 0 && Number(goldArr[goldArr.length - 1]) > 10_000) {
    g24 = round2(Number(goldArr[goldArr.length - 1]) / 10);
  }
  if (gold916Arr.length > 0 && Number(gold916Arr[gold916Arr.length - 1]) > 10_000) {
    g22 = round2(Number(gold916Arr[gold916Arr.length - 1]) / 10);
  }

  const s999Kg = silverArr.length > 0 ? Number(silverArr[silverArr.length - 1]) : null;
  if (!g24 || g24 < 1000 || !s999Kg || s999Kg < 1000) {
    return null;
  }

  const derived = deriveGoldKaratRates(g24);
  const gold22k = g22 && g22 > 0 ? round2(g22) : derived.gold22kPerGram;
  const gold18k = g18 && g18 > 0 ? round2(g18) : derived.gold18kPerGram;
  const gold14k = g14 && g14 > 0 ? round2(g14) : derived.gold14kPerGram;
  const silver999 = round2(s999Kg / 1000);

  let previousCloseRates: PreviousCloseRates | null = null;
  if (goldArr.length >= 2 && silverArr.length >= 2) {
    const prevG24 = round2(Number(goldArr[goldArr.length - 2]) / 10);
    const prevG22 =
      gold916Arr.length >= 2
        ? round2(Number(gold916Arr[gold916Arr.length - 2]) / 10)
        : round2((prevG24 * 22) / 24);
    const ratio = prevG24 > 0 && g24 > 0 ? prevG24 / g24 : 1;
    const prevS999 = round2(Number(silverArr[silverArr.length - 2]) / 1000);
    if (prevG24 > 0 && prevS999 > 0) {
      previousCloseRates = {
        gold24kPerGram: prevG24,
        gold22kPerGram: prevG22,
        gold21kPerGram: round2(derived.gold21kPerGram * ratio),
        gold20kPerGram: round2(derived.gold20kPerGram * ratio),
        gold18kPerGram: round2(gold18k * ratio),
        gold14kPerGram: round2(gold14k * ratio),
        silver999PerGram: prevS999,
        silver925PerGram: round2(prevS999 * 0.925),
      };
    }
  }

  return {
    rates: {
      gold24kPerGram: g24,
      gold22kPerGram: gold22k,
      gold21kPerGram: derived.gold21kPerGram,
      gold20kPerGram: derived.gold20kPerGram,
      gold18kPerGram: gold18k,
      gold14kPerGram: gold14k,
      silver999PerGram: silver999,
      silver925PerGram: round2(silver999 * 0.925),
    },
    previousCloseRates,
    source: "Official IBJA India Bullion Benchmark (INR)",
  };
}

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
    return { rates: cached.rates, source: "live-spot", previousCloseRates };
  }

  const spot = await fetchLiveBullionSpotRates(4500);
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
      expiresAt: Date.now() + SPOT_CACHE_TTL_MS,
    };
    return { rates: withTimestamp, source: "live-spot", previousCloseRates };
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
export async function fetchLiveBullionSpotRates(timeoutMs = 5000): Promise<{
  rates: Omit<MetalRatesConfig, "updatedAtIso">;
  previousCloseRates?: PreviousCloseRates | null;
  source: string;
  marketUpdatedAtIso?: string | null;
} | null> {
  const makeSignal = () =>
    typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
      ? AbortSignal.timeout(timeoutMs)
      : undefined;

  // 1. Primary: Live Indian Zaveri Bazar Reference Rate (All India Bullion)
  try {
    const aibSignal =
      typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
        ? AbortSignal.timeout(Math.max(timeoutMs, 6500))
        : undefined;
    const aibRes = await fetch("https://allindiabullion.com/", {
      cache: "no-store",
      signal: aibSignal,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-IN,en;q=0.9",
      },
    });
    if (aibRes.ok) {
      const html = await aibRes.text();
      const parsed = parseAllIndiaBullionHtml(html);
      if (parsed) {
        return {
          rates: parsed.rates,
          previousCloseRates: parsed.previousCloseRates,
          source: parsed.source,
          marketUpdatedAtIso: new Date().toISOString(),
        };
      }
    }
  } catch {
    // Fall through to official IBJA India benchmark
  }

  // 2. Fallback: Official IBJA India Bullion Benchmark (https://www.ibjarates.com/)
  try {
    const ibjaRes = await fetch("https://www.ibjarates.com/", {
      cache: "no-store",
      signal: makeSignal(),
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    if (ibjaRes.ok) {
      const html = await ibjaRes.text();
      const parsed = parseIbjaRatesHtml(html);
      if (parsed) {
        return {
          rates: parsed.rates,
          previousCloseRates: parsed.previousCloseRates,
          source: parsed.source,
          marketUpdatedAtIso: new Date().toISOString(),
        };
      }
    }
  } catch {
    // Fall through to international XAU/XAG feeds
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
