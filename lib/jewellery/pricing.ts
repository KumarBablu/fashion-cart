import { resolveProductJewellerySegment, type JewellerySegment } from "./segments";
import type { MetalRatesConfig } from "./metal-rates";

export type PurityTier = "24K" | "22K" | "21K" | "20K" | "18K" | "14K" | "999" | "925";

export type JewelleryPricingBreakdown = {
  segment: JewellerySegment;
  isLiveRatePriced: boolean;
  purityLabel: string | null;
  purityTier: PurityTier | null;
  grossWeightGm: number | null;
  stoneWeightGm: number | null;
  netWeightGm: number | null;
  metalRatePerGram: number | null;
  metalValue: number;
  makingChargePercent: number | null;
  makingChargeAmount: number;
  stoneChargeAmount: number;
  discountPercent: number | null;
  discountAmount: number;
  preGstTaxableValue: number;
  gstRate: number;
  gstAmount: number;
  sellingPrice: number;
  compareAtPrice: number | null;
  costPrice: number;
  huid: string | null;
  hsnCode: string;
};

function round2(n: number): number {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

function round3(n: number): number {
  return Math.round((Number(n || 0) + Number.EPSILON) * 1000) / 1000;
}

export function parseNumericSpec(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return Number.isFinite(raw) && raw >= 0 ? raw : null;
  const str = String(raw).trim().toLowerCase();
  if (!str) return null;
  const m = str.match(/(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|gram|grams|%|rs|inr)?/);
  if (!m) return null;
  const val = parseFloat(m[1]);
  if (!Number.isFinite(val) || val < 0) return null;
  if (m[2] === "kg") return val * 1000;
  return val;
}

export function normalizePurityTier(raw?: string | null, segment?: JewellerySegment): PurityTier | null {
  const s = String(raw || "").trim().toUpperCase();
  if (!s) return null;
  if (s.includes("24K") || s === "24" || s.includes("999") && segment === "GOLD" || s.includes("995")) return "24K";
  if (s.includes("22K") || s === "22" || s.includes("916")) return "22K";
  if (s.includes("21K") || s === "21" || s.includes("875")) return "21K";
  if (s.includes("20K") || s === "20" || s.includes("833")) return "20K";
  if (s.includes("18K") || s === "18" || s.includes("750")) return "18K";
  if (s.includes("14K") || s === "14" || s.includes("585")) return "14K";
  if (s.includes("999")) return "999";
  if (s.includes("925") || s.includes("STERLING")) return "925";
  return null;
}

export function resolveRatePerGram(
  segment: JewellerySegment,
  purityTier: PurityTier | null,
  rates?: MetalRatesConfig | null
): number | null {
  if (!rates) return null;
  if (segment === "GOLD") {
    const tier = purityTier || "22K";
    const map: Record<string, number> = {
      "24K": rates.gold24kPerGram,
      "22K": rates.gold22kPerGram,
      "21K": rates.gold21kPerGram,
      "20K": rates.gold20kPerGram,
      "18K": rates.gold18kPerGram,
      "14K": rates.gold14kPerGram,
    };
    const r = map[tier] || 0;
    return r > 0 ? r : null;
  }
  if (segment === "SILVER") {
    const tier = purityTier || "925";
    const r = tier === "999" ? rates.silver999PerGram : rates.silver925PerGram;
    return r > 0 ? r : null;
  }
  return null;
}

export function computeJewelleryVariantPricing(args: {
  segment: JewellerySegment;
  specifications?: Record<string, unknown> | null;
  variantPrice?: number | null;
  variantCompareAtPrice?: number | null;
  variantDiscountPercent?: number | null;
  variantCostPrice?: number | null;
  variantGstRate?: number | null;
  metalRates?: MetalRatesConfig | null;
}): JewelleryPricingBreakdown {
  const specs =
    args.specifications && typeof args.specifications === "object"
      ? (args.specifications as Record<string, unknown>)
      : {};

  const purityRaw = specs.purity ?? specs.gold_purity ?? specs.karatage ?? specs.karat ?? null;
  const purityLabel = purityRaw && String(purityRaw).trim() ? String(purityRaw).trim() : null;
  const purityTier = normalizePurityTier(purityLabel, args.segment);

  const grossWtRaw = parseNumericSpec(
    specs.gross_weight_grams ?? specs.gross_weight ?? specs.weight_grams ?? specs.weight
  );
  const stoneWtRaw = parseNumericSpec(specs.stone_weight_grams ?? specs.stone_weight);
  const explicitNetRaw = parseNumericSpec(specs.net_weight_grams ?? specs.net_weight);

  const grossWeightGm = grossWtRaw !== null && grossWtRaw > 0 ? round3(grossWtRaw) : null;
  const stoneWeightGm = stoneWtRaw !== null && stoneWtRaw > 0 ? round3(stoneWtRaw) : null;
  const netWeightGm =
    explicitNetRaw !== null && explicitNetRaw > 0
      ? round3(explicitNetRaw)
      : grossWeightGm !== null
      ? round3(Math.max(0, grossWeightGm - (stoneWeightGm || 0)))
      : null;

  const makingPctRaw = parseNumericSpec(
    specs.making_charge_percent ??
      specs.making_charges_percent ??
      specs.making_percent ??
      specs.making_charge
  );
  const makingChargePercent = makingPctRaw !== null ? round2(makingPctRaw) : null;

  const stoneChargesRaw = parseNumericSpec(
    specs.stone_charges ?? specs.stone_charge ?? specs.stone_price
  );
  const stoneChargeAmount = stoneChargesRaw !== null ? round2(stoneChargesRaw) : 0;

  const explicitDiscountPct =
    args.variantDiscountPercent !== null && args.variantDiscountPercent !== undefined
      ? round2(Number(args.variantDiscountPercent))
      : parseNumericSpec(specs.discount_percent);

  const gstRate =
    args.variantGstRate !== null &&
    args.variantGstRate !== undefined &&
    Number.isFinite(Number(args.variantGstRate)) &&
    Number(args.variantGstRate) > 0
      ? round2(Number(args.variantGstRate))
      : 3;

  const huidRaw = specs.huid ?? specs.bis_huid;
  const huid = huidRaw && String(huidRaw).trim() ? String(huidRaw).trim() : null;
  const isPreciousSegment = args.segment === "GOLD" || args.segment === "SILVER";
  const hsnCode =
    specs.hsn_code && String(specs.hsn_code).trim()
      ? String(specs.hsn_code).trim()
      : isPreciousSegment
      ? "7113"
      : "7117";

  const liveRatePerGram = resolveRatePerGram(args.segment, purityTier, args.metalRates);

  // Dynamic live bullion calculation for Gold & Silver when weight and live rate are configured
  if (isPreciousSegment && liveRatePerGram && netWeightGm !== null && netWeightGm > 0) {
    const metalValue = round2(netWeightGm * liveRatePerGram);
    const effectiveMakingPct = makingChargePercent ?? 0;
    const makingChargeAmount = round2(metalValue * (effectiveMakingPct / 100));
    const grossPreGst = round2(metalValue + makingChargeAmount + stoneChargeAmount);

    const discPct = explicitDiscountPct && explicitDiscountPct > 0 && explicitDiscountPct < 95 ? explicitDiscountPct : 0;
    const discountAmount = discPct > 0 ? round2(grossPreGst * (discPct / 100)) : 0;
    const preGstTaxableValue = round2(Math.max(0, grossPreGst - discountAmount));
    const gstAmount = round2(preGstTaxableValue * (gstRate / 100));

    const sellingPrice = Math.round(preGstTaxableValue + gstAmount);
    const mrpTotal = discPct > 0 ? Math.round(grossPreGst * (1 + gstRate / 100)) : null;
    const specCost = parseNumericSpec(specs.cost_price);
    const explicitCost =
      args.variantCostPrice !== null && args.variantCostPrice !== undefined && Number(args.variantCostPrice) > 0
        ? round2(Number(args.variantCostPrice))
        : specCost !== null && specCost > 0
        ? round2(specCost)
        : null;
    const costPrice = explicitCost ?? round2(metalValue + stoneChargeAmount);

    return {
      segment: args.segment,
      isLiveRatePriced: true,
      purityLabel: purityLabel || purityTier,
      purityTier,
      grossWeightGm,
      stoneWeightGm,
      netWeightGm,
      metalRatePerGram: liveRatePerGram,
      metalValue,
      makingChargePercent: makingChargePercent ?? 0,
      makingChargeAmount,
      stoneChargeAmount,
      discountPercent: discPct > 0 ? discPct : null,
      discountAmount,
      preGstTaxableValue,
      gstRate,
      gstAmount,
      sellingPrice,
      compareAtPrice: mrpTotal && mrpTotal > sellingPrice ? mrpTotal : null,
      costPrice,
      huid,
      hsnCode,
    };
  }

  // Static / Artificial jewellery pricing (administered via product form or CSV)
  const rawPrice = Math.max(0, Number(args.variantPrice ?? 0) || 0);
  const rawCompareAt =
    args.variantCompareAtPrice !== null && args.variantCompareAtPrice !== undefined
      ? Number(args.variantCompareAtPrice)
      : null;

  const computedSellingPrice =
    explicitDiscountPct && explicitDiscountPct > 0 && explicitDiscountPct < 95 && rawCompareAt && rawCompareAt > 0
      ? Math.round(rawCompareAt * (1 - explicitDiscountPct / 100))
      : round2(rawPrice);

  const compareAtPrice =
    rawCompareAt && rawCompareAt > computedSellingPrice ? round2(rawCompareAt) : null;
  const discountAmount = compareAtPrice ? round2(compareAtPrice - computedSellingPrice) : 0;
  const derivedDiscPct =
    explicitDiscountPct && explicitDiscountPct > 0
      ? explicitDiscountPct
      : compareAtPrice && compareAtPrice > computedSellingPrice
      ? Math.round(((compareAtPrice - computedSellingPrice) / compareAtPrice) * 100)
      : null;

  const preGstTaxableValue = round2(computedSellingPrice / (1 + gstRate / 100));
  const gstAmount = round2(computedSellingPrice - preGstTaxableValue);

  const explicitMakingPct = makingChargePercent ?? 0;
  const makingChargeAmount =
    explicitMakingPct > 0
      ? round2(Math.max(0, preGstTaxableValue - stoneChargeAmount) * (explicitMakingPct / (100 + explicitMakingPct)))
      : 0;
  const metalValue = round2(Math.max(0, preGstTaxableValue - makingChargeAmount - stoneChargeAmount));
  const costPrice =
    args.variantCostPrice !== null && args.variantCostPrice !== undefined && Number(args.variantCostPrice) > 0
      ? round2(Number(args.variantCostPrice))
      : 0;

  return {
    segment: args.segment,
    isLiveRatePriced: false,
    purityLabel,
    purityTier,
    grossWeightGm,
    stoneWeightGm,
    netWeightGm,
    metalRatePerGram: null,
    metalValue,
    makingChargePercent,
    makingChargeAmount,
    stoneChargeAmount,
    discountPercent: derivedDiscPct,
    discountAmount,
    preGstTaxableValue,
    gstRate,
    gstAmount,
    sellingPrice: computedSellingPrice,
    compareAtPrice,
    costPrice,
    huid,
    hsnCode,
  };
}

export function applyDynamicPricingToJewelleryProduct<T extends Record<string, any>>(
  product: T,
  metalRates: MetalRatesConfig | null
): T & { pricingBreakdown?: JewelleryPricingBreakdown } {
  if (!product) return product;
  const segment = resolveProductJewellerySegment(product);
  const specs = (product.specifications as Record<string, unknown>) || null;

  const variants = Array.isArray(product.variants)
    ? product.variants.map((v: any) => {
        const b = computeJewelleryVariantPricing({
          segment,
          specifications: specs,
          variantPrice: Number(v.price ?? 0),
          variantCompareAtPrice: v.compareAtPrice !== null && v.compareAtPrice !== undefined ? Number(v.compareAtPrice) : null,
          variantDiscountPercent: v.discountPercent !== null && v.discountPercent !== undefined ? Number(v.discountPercent) : null,
          variantCostPrice: v.costPrice !== null && v.costPrice !== undefined ? Number(v.costPrice) : null,
          variantGstRate: v.gstRate !== null && v.gstRate !== undefined ? Number(v.gstRate) : null,
          metalRates,
        });

        return {
          ...v,
          price: b.isLiveRatePriced ? b.sellingPrice : Number(v.price ?? b.sellingPrice),
          compareAtPrice: b.isLiveRatePriced
            ? b.compareAtPrice
            : v.compareAtPrice !== null && v.compareAtPrice !== undefined
            ? Number(v.compareAtPrice)
            : null,
          discountPercent: b.discountPercent ?? (v.discountPercent ? Number(v.discountPercent) : null),
          costPrice: b.isLiveRatePriced ? b.costPrice : v.costPrice ? Number(v.costPrice) : null,
          gstRate: v.gstRate ? Number(v.gstRate) : b.gstRate,
          pricingBreakdown: b,
        };
      })
    : [];

  return {
    ...product,
    variants,
    pricingBreakdown: variants[0]?.pricingBreakdown,
  };
}
