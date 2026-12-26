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

export type PreviousCloseRates = Omit<MetalRatesConfig, "updatedAtIso">;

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

export function round2(n: number): number {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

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

export function parseInrNumber(raw?: string | null): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[^0-9.]/g, "");
  if (!cleaned) return null;
  const val = Number(cleaned);
  return Number.isFinite(val) && val > 0 ? val : null;
}

/**
 * Parses live Zaveri Bazar (Mumbai Reference Rate) Gold & Silver INR rates and
 * vs-previous-close deltas from All India Bullion public HTML (`data-aib-live` tags
 * or `<astro-island>` embedded JSON snapshot).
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

  let g24_10g = extractFirst("gold.24k.g10");
  let g22_10g = extractFirst("gold.22k.g10");
  const g18_10g = extractFirst("gold.18k.g10");
  let s999_1kg = extractFirst("silver.999.kg1");

  // Fallback: extract exact GL999 / SL999 numbers from StoreRateStrip Astro island props
  let islandGoldDelta10g: number | null = null;
  let islandSilverDeltaKg: number | null = null;
  const refMatch = html.match(
    /props="([^"]*GL999[^"]*SL999[^"]*)"/i
  );
  if (refMatch?.[1]) {
    const decoded = refMatch[1]
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, "&");
    const gl999Match = decoded.match(/"s":\[0,"GL999"\],"a":\[0,([0-9.]+)\],"d":\[0,(-?[0-9.]+)\]/);
    const sl999Match = decoded.match(/"s":\[0,"SL999"\],"a":\[0,([0-9.]+)\],"d":\[0,(-?[0-9.]+)\]/);
    if (gl999Match) {
      const gl999 = Number(gl999Match[1]);
      if ((!g24_10g || g24_10g < 10_000) && Number.isFinite(gl999) && gl999 > 10_000) {
        g24_10g = Math.round(gl999 / 0.999);
        if (!g22_10g) g22_10g = Math.round((gl999 / 0.999) * 0.916);
      }
      const d = Number(gl999Match[2]);
      if (Number.isFinite(d) && d !== 0) islandGoldDelta10g = d;
    }
    if (sl999Match) {
      const sl999 = Number(sl999Match[1]);
      if ((!s999_1kg || s999_1kg < 5_000) && Number.isFinite(sl999) && sl999 > 5_000) {
        s999_1kg = sl999;
      }
      const d = Number(sl999Match[2]);
      if (Number.isFinite(d) && d !== 0) islandSilverDeltaKg = d;
    }
  }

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
  if (goldDeltaMatch || silverDeltaMatch || islandGoldDelta10g !== null || islandSilverDeltaKg !== null) {
    let prevG24 = gold24k;
    if (goldDeltaMatch) {
      const snippet = goldDeltaMatch[0];
      const isDown = /▼|&#9660;|text-rose/i.test(snippet);
      const delta10g = parseInrNumber(goldDeltaMatch[2]) ?? 0;
      const signedPerGram = (isDown ? -1 : 1) * (delta10g / 10);
      prevG24 = round2(Math.max(1, gold24k - signedPerGram));
    } else if (islandGoldDelta10g !== null) {
      prevG24 = round2(Math.max(1, gold24k - islandGoldDelta10g / 10));
    }

    const ratio = prevG24 / gold24k;
    let prevS999 = silver999;
    if (silverDeltaMatch) {
      const snippet = silverDeltaMatch[0];
      const isDown = /▼|&#9660;|text-rose/i.test(snippet);
      const deltaKg = parseInrNumber(silverDeltaMatch[2]) ?? 0;
      const signedPerGram = (isDown ? -1 : 1) * (deltaKg / 1000);
      prevS999 = round2(Math.max(0.1, silver999 - signedPerGram));
    } else if (islandSilverDeltaKg !== null) {
      prevS999 = round2(Math.max(0.1, silver999 - islandSilverDeltaKg / 1000));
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
    source: "Live AIB Reference Rate (INR)",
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

/**
 * Aligns IBJA official ex-GST Indian base rates to Zaveri Bazar (Mumbai AIB) retail parity
 * and applies bounded real-time intraday spot shift factors when direct AIB scraping is blocked.
 */
export const ZAVERI_GOLD_PARITY = 1.02795;
export const ZAVERI_SILVER_PARITY = 1.03755;

function clampFactor(val: number, min = 0.97, max = 1.03): number {
  if (!Number.isFinite(val) || val <= 0) return 1;
  return Math.min(max, Math.max(min, val));
}

export function composeZaveriParityRates(
  ibja: {
    rates: Omit<MetalRatesConfig, "updatedAtIso">;
    previousCloseRates: PreviousCloseRates | null;
  },
  goldIntradayFactor = 1,
  silverIntradayFactor = 1
): {
  rates: Omit<MetalRatesConfig, "updatedAtIso">;
  previousCloseRates: PreviousCloseRates | null;
  source: string;
} {
  const gFactor = ZAVERI_GOLD_PARITY * clampFactor(goldIntradayFactor);
  const sFactor = ZAVERI_SILVER_PARITY * clampFactor(silverIntradayFactor);

  const gold24k = round2(ibja.rates.gold24kPerGram * gFactor);
  const derived = deriveGoldKaratRates(gold24k);
  const gold22k = ibja.rates.gold22kPerGram > 0 ? round2(ibja.rates.gold22kPerGram * gFactor) : derived.gold22kPerGram;
  const gold18k = ibja.rates.gold18kPerGram > 0 ? round2(ibja.rates.gold18kPerGram * gFactor) : derived.gold18kPerGram;
  const gold14k = ibja.rates.gold14kPerGram > 0 ? round2(ibja.rates.gold14kPerGram * gFactor) : derived.gold14kPerGram;
  const silver999 = round2(ibja.rates.silver999PerGram * sFactor);
  const silver925 = round2(silver999 * 0.925);

  const prev = ibja.previousCloseRates;
  const previousCloseRates: PreviousCloseRates | null = prev
    ? {
        gold24kPerGram: round2(prev.gold24kPerGram * ZAVERI_GOLD_PARITY),
        gold22kPerGram: round2(prev.gold22kPerGram * ZAVERI_GOLD_PARITY),
        gold21kPerGram: round2(prev.gold21kPerGram * ZAVERI_GOLD_PARITY),
        gold20kPerGram: round2(prev.gold20kPerGram * ZAVERI_GOLD_PARITY),
        gold18kPerGram: round2(prev.gold18kPerGram * ZAVERI_GOLD_PARITY),
        gold14kPerGram: round2(prev.gold14kPerGram * ZAVERI_GOLD_PARITY),
        silver999PerGram: round2(prev.silver999PerGram * ZAVERI_SILVER_PARITY),
        silver925PerGram: round2(prev.silver925PerGram * ZAVERI_SILVER_PARITY),
      }
    : null;

  return {
    rates: {
      gold24kPerGram: gold24k,
      gold22kPerGram: gold22k,
      gold21kPerGram: derived.gold21kPerGram,
      gold20kPerGram: derived.gold20kPerGram,
      gold18kPerGram: gold18k,
      gold14kPerGram: gold14k,
      silver999PerGram: silver999,
      silver925PerGram: silver925,
    },
    previousCloseRates,
    source: "Live Zaveri Bazar & IBJA Parity (INR)",
  };
}
