import { describe, expect, it } from "vitest";
import { composeZaveriParityRates } from "@/lib/jewellery/bullion-parser";
import {
  deriveGoldKaratRates,
  parseAllIndiaBullionHtml,
  parseIbjaRatesHtml,
  type MetalRatesConfig,
} from "@/lib/jewellery/metal-rates";
import { computeJewelleryVariantPricing } from "@/lib/jewellery/pricing";
import { computeJewelleryInvoiceData } from "@/lib/invoice/jewellery-calc";

const SAMPLE_RATES: MetalRatesConfig = {
  ...deriveGoldKaratRates(8000),
  silver999PerGram: 100,
  silver925PerGram: 93,
  updatedAtIso: "2026-12-26T10:00:00.000Z",
};

describe("Gold & Silver Live Metal Rate Pricing", () => {
  it("derives proportional purity rates across 24K, 22K, 21K, 20K, 18K and 14K", () => {
    const derived = deriveGoldKaratRates(8000);
    expect(derived.gold22kPerGram).toBe(7333.33);
    expect(derived.gold21kPerGram).toBe(7000);
    expect(derived.gold20kPerGram).toBe(6666.67);
    expect(derived.gold18kPerGram).toBe(6000);
    expect(derived.gold14kPerGram).toBe(4666.67);
  });

  it("parses Indian Zaveri Bazar 24K/22K/18K gold, silver 999 and previous-close deltas cleanly", () => {
    const sampleHtml = `
      <div>
        <span>Gold 999</span><span class="text-rose-400"><span>▼</span> ₹219/10 g</span>
        <span>Silver 999</span><span class="text-emerald-400"><span>▲</span> ₹86/kg</span>
        <span data-aib-live="gold.24k.g10">₹1,28,950</span>
        <span data-aib-live="gold.22k.g10">₹1,18,118</span>
        <span data-aib-live="gold.18k.g10">₹96,712</span>
        <span data-aib-live="silver.999.kg1">₹1,53,342</span>
      </div>
    `;
    const parsed = parseAllIndiaBullionHtml(sampleHtml);
    expect(parsed).not.toBeNull();
    expect(parsed!.rates.gold24kPerGram).toBe(12895);
    expect(parsed!.rates.gold22kPerGram).toBe(11811.8);
    expect(parsed!.rates.gold18kPerGram).toBe(9671.2);
    expect(parsed!.rates.silver999PerGram).toBe(153.34);
    expect(parsed!.rates.silver925PerGram).toBe(141.84);
    expect(parsed!.previousCloseRates?.gold24kPerGram).toBe(12916.9);
    expect(parsed!.previousCloseRates?.silver999PerGram).toBe(153.25);
  });

  it("parses official IBJA India bullion HTML fallback and historical previous close accurately", () => {
    const ibjaHtml = `
      <span id="GoldRatesCompare999">12545</span>
      <span id="GoldRatesCompare916">11491</span>
      <span id="GoldRatesCompare750">9409</span>
      <span id="GoldRatesCompare585">7339</span>
      <input id="HdnGold" value="{&quot;purity999&quot;:[124076,125452],&quot;purity916&quot;:[113654,114914]}" />
      <input id="HdnSilver" value="{&quot;silverRate&quot;:[144900,147800]}" />
    `;
    const parsed = parseIbjaRatesHtml(ibjaHtml);
    expect(parsed).not.toBeNull();
    expect(parsed!.rates.gold24kPerGram).toBe(12545.2);
    expect(parsed!.rates.gold22kPerGram).toBe(11491.4);
    expect(parsed!.rates.gold18kPerGram).toBe(9409);
    expect(parsed!.rates.silver999PerGram).toBe(147.8);
    expect(parsed!.previousCloseRates?.gold24kPerGram).toBe(12407.6);
    expect(parsed!.previousCloseRates?.silver999PerGram).toBe(144.9);
  });

  it("computes Net Weight = Gross - Stone, Metal Value, Making %, Stone Charges, Discount % and 3% GST for Gold", () => {
    const res = computeJewelleryVariantPricing({
      segment: "GOLD",
      specifications: {
        purity: "18K (750)",
        gross_weight_grams: "12.00",
        stone_weight_grams: "2.00",
        making_charge_percent: "10",
        stone_charges: "1500",
        discount_percent: "5",
        huid: "XYZ123",
      },
      metalRates: SAMPLE_RATES,
    });

    expect(res.isLiveRatePriced).toBe(true);
    expect(res.purityTier).toBe("18K");
    expect(res.netWeightGm).toBe(10);
    expect(res.metalRatePerGram).toBe(6000);
    expect(res.metalValue).toBe(60000);
    expect(res.makingChargeAmount).toBe(6000); // 10% of 60,000
    expect(res.stoneChargeAmount).toBe(1500);
    // grossPreGst = 60,000 + 6,000 + 1,500 = 67,500
    // 5% discount = 3,375 -> taxable = 64,125 -> 3% GST = 1,923.75 -> total = 66,049
    expect(res.discountAmount).toBe(3375);
    expect(res.preGstTaxableValue).toBe(64125);
    expect(res.gstAmount).toBe(1923.75);
    expect(res.sellingPrice).toBe(66049);
    expect(res.compareAtPrice).toBe(Math.round(67500 * 1.03));
    expect(res.hsnCode).toBe("7113");
    expect(res.huid).toBe("XYZ123");
  });

  it("computes Silver 925 live bullion pricing accurately", () => {
    const res = computeJewelleryVariantPricing({
      segment: "SILVER",
      specifications: {
        purity: "925 Sterling",
        net_weight_grams: "50",
        making_charge_percent: "15",
      },
      metalRates: SAMPLE_RATES,
    });

    expect(res.isLiveRatePriced).toBe(true);
    expect(res.purityTier).toBe("925");
    expect(res.metalValue).toBe(4650); // 50 * 93
    expect(res.makingChargeAmount).toBe(697.5);
    expect(res.preGstTaxableValue).toBe(5347.5);
    expect(res.sellingPrice).toBe(Math.round(5347.5 * 1.03));
  });

  it("keeps omitted optional specs null and computes Artificial fixed pricing with 3% inclusive GST", () => {
    const res = computeJewelleryVariantPricing({
      segment: "ARTIFICIAL",
      specifications: {},
      variantPrice: 1030,
      variantCompareAtPrice: 2060,
      variantCostPrice: 320,
      metalRates: SAMPLE_RATES,
    });

    expect(res.isLiveRatePriced).toBe(false);
    expect(res.purityLabel).toBeNull();
    expect(res.grossWeightGm).toBeNull();
    expect(res.stoneWeightGm).toBeNull();
    expect(res.netWeightGm).toBeNull();
    expect(res.huid).toBeNull();
    expect(res.makingChargePercent).toBeNull();
    expect(res.stoneChargeAmount).toBe(0);
    expect(res.preGstTaxableValue).toBe(1000);
    expect(res.gstAmount).toBe(30);
    expect(res.sellingPrice).toBe(1030);
    expect(res.costPrice).toBe(320);
    expect(res.hsnCode).toBe("7117");
  });
});

describe("Jewellery GST Invoice Snapshot Calculation", () => {
  it("uses locked checkout snapshot for metal value, making, stone charges and omits blank weights", () => {
    const inv = computeJewelleryInvoiceData(
      {
        id: "ord_1",
        orderNumber: "JYO-20261226-0001",
        createdAt: "2026-12-26T12:00:00.000Z",
        status: "CONFIRMED",
        subtotal: 66049,
        discount: 0,
        deliveryCharge: 0,
        tax: 1923.75,
        total: 66049,
        paymentMethod: "ONLINE_GATEWAY",
        shippingAddressSnapshot: {
          fullName: "Aarav Sharma",
          mobileNumber: "9876543210",
          addressLine1: "MG Road",
          city: "Patna",
          state: "Bihar",
          pinCode: "800001",
          _jewelleryPricing: {
            var_1: {
              segment: "GOLD",
              purityLabel: "18K (750)",
              grossWeightGm: 12,
              stoneWeightGm: 2,
              netWeightGm: 10,
              metalRatePerGram: 6000,
              metalValue: 60000,
              makingChargePercent: 10,
              makingChargeAmount: 6000,
              stoneChargeAmount: 1500,
              huid: "XYZ123",
              hsnCode: "7113",
            },
          },
        } as any,
        user: { name: "Aarav Sharma", email: "aarav@example.com" },
        items: [
          {
            id: "oi_1",
            variantId: "var_1",
            productNameSnapshot: "18K Gold Studded Bangle",
            skuSnapshot: "JYO-JW-BGL-01",
            colourSnapshot: "Gold",
            sizeSnapshot: "2.4",
            quantity: 1,
            unitPrice: 66049,
            total: 66049,
            product: { specifications: {} },
          },
        ],
      },
      {
        businessName: "JYOMERA Jewels",
        businessAddress: "Siwan, Bihar",
        phone: "+91 9771039201",
        email: "jyomera.support@gmail.com",
        gstin: null,
        state: "Bihar",
      }
    );

    expect(inv.isIntraState).toBe(true);
    expect(inv.cgstRate).toBe(1.5);
    expect(inv.sgstRate).toBe(1.5);
    expect(inv.stoneTotal).toBe(1500);
    expect(inv.makingTotal).toBe(6000);
    expect(inv.lines[0].grossWtGm).toBe(12);
    expect(inv.lines[0].stoneWtGm).toBe(2);
    expect(inv.lines[0].netWtGm).toBe(10);
    expect(inv.lines[0].huid).toBe("XYZ123");
    expect(inv.lines[0].hsn).toBe("7113");
  });

  it("keeps weights and HUID null in invoice when not provided for Artificial item", () => {
    const inv = computeJewelleryInvoiceData(
      {
        id: "ord_2",
        orderNumber: "JYO-20261226-0002",
        createdAt: "2026-12-26T12:00:00.000Z",
        status: "CONFIRMED",
        subtotal: 515,
        discount: 0,
        deliveryCharge: 0,
        tax: 15,
        total: 515,
        paymentMethod: "COD",
        shippingAddressSnapshot: {
          fullName: "Neha Verma",
          mobileNumber: "9876543211",
          addressLine1: "Park Street",
          city: "Kolkata",
          state: "West Bengal",
          pinCode: "700016",
        },
        user: { name: "Neha Verma", email: "neha@example.com" },
        items: [
          {
            id: "oi_2",
            variantId: "var_2",
            productNameSnapshot: "Pearl Jhumka",
            skuSnapshot: "JYO-JW-EJH-02",
            colourSnapshot: "Rose Gold",
            sizeSnapshot: "Free Size",
            quantity: 1,
            unitPrice: 515,
            total: 515,
            product: { specifications: {} },
          },
        ],
      },
      null
    );

    expect(inv.isIntraState).toBe(false);
    expect(inv.igstRate).toBe(3);
    expect(inv.lines[0].grossWtGm).toBeNull();
    expect(inv.lines[0].stoneWtGm).toBeNull();
    expect(inv.lines[0].netWtGm).toBeNull();
    expect(inv.lines[0].huid).toBeNull();
    expect(inv.lines[0].hsn).toBe("7117");
  });

  it("parses All India Bullion Astro island GL999/SL999 JSON fallback cleanly when data-aib-live tags are absent", () => {
    const html = `
      <astro-island props="{&quot;ref&quot;:[1,[[0,{&quot;s&quot;:[0,&quot;GL999&quot;],&quot;a&quot;:[0,128842],&quot;d&quot;:[0,-199]}],[0,{&quot;s&quot;:[0,&quot;SL999&quot;],&quot;a&quot;:[0,153362],&quot;d&quot;:[0,105]}]]]}"></astro-island>
    `;
    const parsed = parseAllIndiaBullionHtml(html);
    expect(parsed).not.toBeNull();
    expect(parsed!.rates.gold24kPerGram).toBe(12897.1);
    expect(parsed!.rates.silver999PerGram).toBe(153.36);
    expect(parsed!.previousCloseRates?.gold24kPerGram).toBe(12917);
    expect(parsed!.previousCloseRates?.silver999PerGram).toBe(153.26);
  });

  it("composes IBJA Indian base to Zaveri Bazar parity and reacts to bounded real-time intraday spot shifts", () => {
    const base = {
      rates: {
        ...deriveGoldKaratRates(12545.2),
        gold22kPerGram: 11491.4,
        silver999PerGram: 147.8,
        silver925PerGram: 136.72,
      },
      previousCloseRates: {
        ...deriveGoldKaratRates(12407.6),
        gold22kPerGram: 11365.4,
        silver999PerGram: 144.9,
        silver925PerGram: 134.03,
      },
    };

    const flat = composeZaveriParityRates(base, 1, 1);
    expect(flat.rates.gold24kPerGram).toBeCloseTo(12895.84, 1);
    expect(flat.rates.silver999PerGram).toBeCloseTo(153.35, 1);
    expect(flat.previousCloseRates?.gold24kPerGram).toBeLessThan(flat.rates.gold24kPerGram);

    const tickedUp = composeZaveriParityRates(base, 1.002, 0.998);
    expect(tickedUp.rates.gold24kPerGram).toBeGreaterThan(flat.rates.gold24kPerGram);
    expect(tickedUp.rates.silver999PerGram).toBeLessThan(flat.rates.silver999PerGram);
  });
});
