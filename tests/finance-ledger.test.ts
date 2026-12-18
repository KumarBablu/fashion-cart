import { describe, expect, it } from "vitest";
import {
  computeDefaultGatewayFee,
  computeOrderFinanceBreakdown,
  extractInclusiveGst,
  resolveDefaultGstRate,
  round2,
} from "@/lib/finance/ledger";

describe("Finance & P&L Ledger Calculations", () => {
  it("resolves default GST slabs for garments & jewellery unless explicitly overridden", () => {
    expect(resolveDefaultGstRate("garments", 899, null)).toBe(5);
    expect(resolveDefaultGstRate("garments", 1000, undefined)).toBe(5);
    expect(resolveDefaultGstRate("garments", 1499, null)).toBe(12);
    expect(resolveDefaultGstRate("jewellery", 2500, null)).toBe(3);
    expect(resolveDefaultGstRate("garments", 1499, 5)).toBe(5);
    expect(resolveDefaultGstRate("jewellery", 500, 0)).toBe(0);
  });

  it("extracts inclusive GST and computes gateway MDR fee accurately", () => {
    expect(extractInclusiveGst(1050, 5)).toBe(50);
    expect(extractInclusiveGst(1030, 3)).toBe(30);
    expect(computeDefaultGatewayFee("ONLINE_GATEWAY (Razorpay · UPI)", 1000)).toBe(23.6);
    expect(computeDefaultGatewayFee("COD", 1000)).toBe(0);
    expect(computeDefaultGatewayFee("MANUAL_UPI", 1000)).toBe(0);
  });

  it("computes full P&L breakdown including COGS, GST, courier shipping, fees & other charges", () => {
    const res = computeOrderFinanceBreakdown({
      store: "garments",
      orderStatus: "DELIVERED",
      paymentMethod: "ONLINE_GATEWAY (Razorpay · UPI)",
      discount: 100,
      deliveryCharge: 49,
      tax: 0,
      actualShippingCost: 65,
      codFee: 0,
      otherCharges: 15,
      items: [
        {
          id: "item-1",
          quantity: 1,
          unitPrice: 1000,
          total: 1000,
          unitCost: 420,
          hasExplicitCost: true,
          gstRate: 5,
          unitPackagingCost: 20,
        },
        {
          id: "item-2",
          quantity: 2,
          unitPrice: 500,
          total: 1000,
          unitCost: 210,
          hasExplicitCost: true,
          gstRate: 5,
          unitPackagingCost: 10,
        },
      ],
    });

    expect(res.isCancelledOrRefunded).toBe(false);
    expect(res.isCostConfigured).toBe(true);
    expect(res.unitsSold).toBe(3);
    expect(res.grossSales).toBe(2000);
    expect(res.discountTotal).toBe(100);
    expect(res.netSellingRevenue).toBe(1900);
    expect(res.shippingCharged).toBe(49);
    expect(res.totalOrderCollected).toBe(1949);
    expect(res.productCostTotal).toBe(840); // 420 + (210 * 2)
    expect(res.packagingCost).toBe(40); // 20 + (10 * 2)
    expect(res.actualShippingCost).toBe(65);
    expect(res.gatewayFee).toBe(round2(1949 * 0.0236));
    expect(res.otherCharges).toBe(15);

    const expectedTotalGst = round2(
      extractInclusiveGst(950, 5) * 2 + extractInclusiveGst(49, 5)
    );
    expect(res.gstCollected).toBe(expectedTotalGst);

    const expectedNetProfit = round2(
      1949 - 840 - expectedTotalGst - 65 - res.gatewayFee - 0 - 40 - 15
    );
    expect(res.netProfit).toBe(expectedNetProfit);

    // Line-item profits must sum to exact order netProfit
    const summedItemProfits = round2(
      res.items.reduce((sum, item) => sum + item.netProfitSnapshot, 0)
    );
    expect(summedItemProfits).toBe(res.netProfit);
  });

  it("zeroes sales and COGS when order is cancelled or refunded", () => {
    const cancelled = computeOrderFinanceBreakdown({
      store: "jewellery",
      orderStatus: "CANCELLED",
      paymentMethod: "COD",
      discount: 0,
      deliveryCharge: 49,
      tax: 0,
      actualShippingCost: 0,
      codFee: 0,
      otherCharges: 0,
      items: [
        {
          id: "jw-1",
          quantity: 1,
          unitPrice: 1200,
          total: 1200,
          unitCost: 500,
          hasExplicitCost: true,
          gstRate: 3,
          unitPackagingCost: 25,
        },
      ],
    });

    expect(cancelled.isCancelledOrRefunded).toBe(true);
    expect(cancelled.unitsSold).toBe(0);
    expect(cancelled.netSellingRevenue).toBe(0);
    expect(cancelled.productCostTotal).toBe(0);
    expect(cancelled.gstCollected).toBe(0);
    expect(cancelled.netProfit).toBe(0);
  });
});
