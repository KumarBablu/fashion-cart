import { PrismaClient } from "@prisma/client";
import { getDb, type StoreType } from "@/lib/db";

export function round2(n: number): number {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

export function resolveDefaultGstRate(
  store: StoreType,
  unitPrice: number,
  explicitRate?: number | null
): number {
  if (
    explicitRate !== null &&
    explicitRate !== undefined &&
    Number.isFinite(Number(explicitRate)) &&
    Number(explicitRate) >= 0
  ) {
    return round2(Number(explicitRate));
  }
  if (store === "jewellery") {
    return 3;
  }
  // Indian Apparel GST slab: 5% up to Rs 1,000 per piece, 12% above Rs 1,000
  return unitPrice <= 1000 ? 5 : 12;
}

export function extractInclusiveGst(inclusiveAmount: number, gstRatePercent: number): number {
  if (inclusiveAmount <= 0 || gstRatePercent <= 0) return 0;
  return round2((inclusiveAmount * gstRatePercent) / (100 + gstRatePercent));
}

export function computeDefaultGatewayFee(paymentMethod: string, totalCollected: number): number {
  if (totalCollected <= 0) return 0;
  if (paymentMethod.includes("ONLINE_GATEWAY")) {
    // Standard 2% MDR + 18% GST on MDR = 2.36%
    return round2(totalCollected * 0.0236);
  }
  return 0;
}

export interface FinanceLineInput {
  id: string;
  quantity: number;
  unitPrice: number;
  total: number;
  unitCost: number;
  hasExplicitCost: boolean;
  gstRate: number;
  unitPackagingCost: number;
}

export interface FinanceCalculationInput {
  store: StoreType;
  orderStatus: string;
  paymentMethod: string;
  discount: number;
  deliveryCharge: number;
  tax: number;
  actualShippingCost: number;
  gatewayFee?: number | null;
  codFee?: number | null;
  packagingCost?: number | null;
  otherCharges?: number | null;
  items: FinanceLineInput[];
}

export interface ComputedItemFinance {
  id: string;
  unitCostSnapshot: number;
  costTotal: number;
  gstRateSnapshot: number;
  gstAmount: number;
  packagingTotal: number;
  netProfitSnapshot: number;
}

export interface ComputedOrderFinance {
  isCancelledOrRefunded: boolean;
  isCostConfigured: boolean;
  unitsSold: number;
  grossSales: number;
  discountTotal: number;
  netSellingRevenue: number;
  shippingCharged: number;
  totalOrderCollected: number;
  productCostTotal: number;
  gstCollected: number;
  actualShippingCost: number;
  gatewayFee: number;
  codFee: number;
  packagingCost: number;
  otherCharges: number;
  grossProfit: number;
  netProfit: number;
  marginPercent: number;
  items: ComputedItemFinance[];
}

const CANCELLED_STATUSES = new Set(["CANCELLED", "REFUNDED", "REFUND_PENDING"]);

export function computeOrderFinanceBreakdown(input: FinanceCalculationInput): ComputedOrderFinance {
  const isCancelled = CANCELLED_STATUSES.has(input.orderStatus);
  const actualShippingCost = round2(Math.max(0, input.actualShippingCost || 0));
  const codFee = round2(Math.max(0, input.codFee || 0));
  const otherCharges = round2(Math.max(0, input.otherCharges || 0));

  if (isCancelled) {
    const cancelledGatewayFee = round2(Math.max(0, input.gatewayFee ?? 0));
    const cancelledPackaging = round2(Math.max(0, input.packagingCost ?? 0));
    const netLoss = round2(0 - actualShippingCost - cancelledGatewayFee - codFee - cancelledPackaging - otherCharges);
    return {
      isCancelledOrRefunded: true,
      isCostConfigured: input.items.length > 0 && input.items.every((it) => it.hasExplicitCost),
      unitsSold: 0,
      grossSales: 0,
      discountTotal: 0,
      netSellingRevenue: 0,
      shippingCharged: 0,
      totalOrderCollected: 0,
      productCostTotal: 0,
      gstCollected: 0,
      actualShippingCost,
      gatewayFee: cancelledGatewayFee,
      codFee,
      packagingCost: cancelledPackaging,
      otherCharges,
      grossProfit: 0,
      netProfit: netLoss,
      marginPercent: 0,
      items: input.items.map((it) => ({
        id: it.id,
        unitCostSnapshot: round2(it.unitCost),
        costTotal: 0,
        gstRateSnapshot: round2(it.gstRate),
        gstAmount: 0,
        packagingTotal: 0,
        netProfitSnapshot: 0,
      })),
    };
  }

  const grossSales = round2(input.items.reduce((sum, it) => sum + Math.max(0, it.total), 0));
  const discountTotal = round2(Math.min(grossSales, Math.max(0, input.discount || 0)));
  const netSellingRevenue = round2(Math.max(0, grossSales - discountTotal));
  const shippingCharged = round2(Math.max(0, input.deliveryCharge || 0));
  const extraTax = round2(Math.max(0, input.tax || 0));
  const totalOrderCollected = round2(netSellingRevenue + shippingCharged + extraTax);

  const unitsSold = input.items.reduce((sum, it) => sum + Math.max(0, it.quantity), 0);
  const isCostConfigured = input.items.length > 0 && input.items.every((it) => it.hasExplicitCost);

  const denominator = grossSales > 0 ? grossSales : 1;
  let runningDiscount = 0;

  const baseItems = input.items.map((it, idx) => {
    const qty = Math.max(0, it.quantity);
    const isLast = idx === input.items.length - 1;
    const itemDiscount = isLast
      ? round2(Math.max(0, discountTotal - runningDiscount))
      : round2((it.total / denominator) * discountTotal);
    runningDiscount = round2(runningDiscount + itemDiscount);

    const netItemCollected = round2(Math.max(0, it.total - itemDiscount));
    const unitCost = round2(Math.max(0, it.unitCost));
    const costTotal = round2(unitCost * qty);
    const gstAmount = extractInclusiveGst(netItemCollected, it.gstRate);
    const packagingTotal = round2(Math.max(0, it.unitPackagingCost) * qty);

    return {
      id: it.id,
      netItemCollected,
      unitCostSnapshot: unitCost,
      costTotal,
      gstRateSnapshot: round2(it.gstRate),
      gstAmount,
      packagingTotal,
    };
  });

  const productCostTotal = round2(baseItems.reduce((sum, it) => sum + it.costTotal, 0));
  const itemsGstTotal = round2(baseItems.reduce((sum, it) => sum + it.gstAmount, 0));
  const deliveryGst =
    shippingCharged > 0
      ? extractInclusiveGst(shippingCharged, input.store === "jewellery" ? 3 : 5)
      : 0;
  const gstCollected = round2(itemsGstTotal + deliveryGst + extraTax);

  const defaultPackaging = round2(baseItems.reduce((sum, it) => sum + it.packagingTotal, 0));
  const packagingCost =
    input.packagingCost !== null && input.packagingCost !== undefined
      ? round2(Math.max(0, input.packagingCost))
      : defaultPackaging;

  const gatewayFee =
    input.gatewayFee !== null && input.gatewayFee !== undefined
      ? round2(Math.max(0, input.gatewayFee))
      : computeDefaultGatewayFee(input.paymentMethod, totalOrderCollected);

  const grossProfit = round2(netSellingRevenue - itemsGstTotal - productCostTotal);
  const netProfit = round2(
    totalOrderCollected -
      productCostTotal -
      gstCollected -
      actualShippingCost -
      gatewayFee -
      codFee -
      packagingCost -
      otherCharges
  );

  const marginBase = netSellingRevenue > 0 ? netSellingRevenue : totalOrderCollected;
  const marginPercent = marginBase > 0 ? round2((netProfit / marginBase) * 100) : 0;

  // Allocate order-level overheads & net shipping P&L across items so item profits reconcile cleanly
  const orderLevelAdjustment = round2(
    shippingCharged - deliveryGst - actualShippingCost - gatewayFee - codFee - otherCharges - (packagingCost - defaultPackaging)
  );
  const netItemPool = baseItems.reduce((sum, it) => sum + it.netItemCollected, 0) || 1;
  let runningNetProfit = 0;

  const items: ComputedItemFinance[] = baseItems.map((it, idx) => {
    const isLast = idx === baseItems.length - 1;
    const shareRatio = it.netItemCollected / netItemPool;
    const rawProfit = round2(
      it.netItemCollected - it.gstAmount - it.costTotal - it.packagingTotal + shareRatio * orderLevelAdjustment
    );
    const itemNetProfit = isLast ? round2(netProfit - runningNetProfit) : rawProfit;
    runningNetProfit = round2(runningNetProfit + itemNetProfit);

    return {
      id: it.id,
      unitCostSnapshot: it.unitCostSnapshot,
      costTotal: it.costTotal,
      gstRateSnapshot: it.gstRateSnapshot,
      gstAmount: it.gstAmount,
      packagingTotal: it.packagingTotal,
      netProfitSnapshot: itemNetProfit,
    };
  });

  return {
    isCancelledOrRefunded: false,
    isCostConfigured,
    unitsSold,
    grossSales,
    discountTotal,
    netSellingRevenue,
    shippingCharged,
    totalOrderCollected,
    productCostTotal,
    gstCollected,
    actualShippingCost,
    gatewayFee,
    codFee,
    packagingCost,
    otherCharges,
    grossProfit,
    netProfit,
    marginPercent,
    items,
  };
}

export interface LedgerOverrides {
  actualShippingCost?: number;
  gatewayFee?: number;
  codFee?: number;
  packagingCost?: number;
  otherCharges?: number;
  otherChargesNotes?: string | null;
  shippingCostOverridden?: boolean;
  forceVariantCostSync?: boolean;
}

export async function recomputeOrderFinanceLedger(
  store: StoreType,
  orderId: string,
  overrides?: LedgerOverrides,
  client?: PrismaClient
) {
  const db = client || getDb(store);

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: {
      items: {
        include: {
          variant: {
            select: {
              costPrice: true,
              gstRate: true,
              packagingCost: true,
            },
          },
        },
      },
      shipment: {
        select: {
          shippingCost: true,
        },
      },
      financeLedger: true,
    },
  });

  if (!order) return null;

  const existing = order.financeLedger;
  const forceSync = Boolean(overrides?.forceVariantCostSync);

  const itemsInput: FinanceLineInput[] = order.items.map((item) => {
    const unitPrice = Number(item.unitPrice) || 0;
    const snapCost = Number(item.unitCostSnapshot) || 0;
    const variantCost = item.variant?.costPrice !== null && item.variant?.costPrice !== undefined
      ? Number(item.variant.costPrice)
      : null;

    const unitCost =
      !forceSync && snapCost > 0
        ? snapCost
        : variantCost !== null
        ? variantCost
        : snapCost;

    const variantGst =
      item.variant?.gstRate !== null && item.variant?.gstRate !== undefined
        ? Number(item.variant.gstRate)
        : null;
    const snapGst = Number(item.gstRateSnapshot) || 0;
    const resolvedGst =
      !forceSync && snapGst > 0
        ? snapGst
        : resolveDefaultGstRate(store, unitPrice, variantGst);

    const qty = Math.max(1, Number(item.quantity) || 1);
    const snapPkgPerUnit = Number(item.packagingTotal) > 0 ? Number(item.packagingTotal) / qty : 0;
    const variantPkg =
      item.variant?.packagingCost !== null && item.variant?.packagingCost !== undefined
        ? Number(item.variant.packagingCost)
        : null;
    const unitPackagingCost =
      !forceSync && snapPkgPerUnit > 0
        ? snapPkgPerUnit
        : variantPkg !== null
        ? variantPkg
        : 0;

    return {
      id: item.id,
      quantity: qty,
      unitPrice,
      total: Number(item.total) || 0,
      unitCost,
      hasExplicitCost: unitCost > 0 || (variantCost !== null && variantCost >= 0),
      gstRate: resolvedGst,
      unitPackagingCost,
    };
  });

  const shippingOverridden =
    overrides?.shippingCostOverridden !== undefined
      ? overrides.shippingCostOverridden
      : Boolean(existing?.shippingCostOverridden);

  let actualShippingCost = 0;
  if (overrides?.actualShippingCost !== undefined) {
    actualShippingCost = overrides.actualShippingCost;
  } else if (shippingOverridden && existing) {
    actualShippingCost = Number(existing.actualShippingCost);
  } else if (order.shipment?.shippingCost !== null && order.shipment?.shippingCost !== undefined) {
    actualShippingCost = Number(order.shipment.shippingCost);
  } else if (existing) {
    actualShippingCost = Number(existing.actualShippingCost);
  }

  const computed = computeOrderFinanceBreakdown({
    store,
    orderStatus: order.status,
    paymentMethod: order.paymentMethod,
    discount: Number(order.discount) || 0,
    deliveryCharge: Number(order.deliveryCharge) || 0,
    tax: Number(order.tax) || 0,
    actualShippingCost,
    gatewayFee:
      overrides?.gatewayFee !== undefined
        ? overrides.gatewayFee
        : existing
        ? Number(existing.gatewayFee)
        : undefined,
    codFee:
      overrides?.codFee !== undefined
        ? overrides.codFee
        : existing
        ? Number(existing.codFee)
        : 0,
    packagingCost:
      overrides?.packagingCost !== undefined
        ? overrides.packagingCost
        : undefined,
    otherCharges:
      overrides?.otherCharges !== undefined
        ? overrides.otherCharges
        : existing
        ? Number(existing.otherCharges)
        : 0,
    items: itemsInput,
  });

  const notesValue =
    overrides?.otherChargesNotes !== undefined
      ? overrides.otherChargesNotes
      : existing?.otherChargesNotes ?? null;

  const txOps = [
    ...computed.items.map((itemCalc) =>
      db.orderItem.update({
        where: { id: itemCalc.id },
        data: {
          unitCostSnapshot: itemCalc.unitCostSnapshot,
          costTotal: itemCalc.costTotal,
          gstRateSnapshot: itemCalc.gstRateSnapshot,
          gstAmount: itemCalc.gstAmount,
          packagingTotal: itemCalc.packagingTotal,
          netProfitSnapshot: itemCalc.netProfitSnapshot,
        },
      })
    ),
    db.orderFinanceLedger.upsert({
      where: { orderId },
      create: {
        orderId,
        store,
        orderStatusSnapshot: order.status,
        paymentMethodSnapshot: order.paymentMethod,
        isCancelledOrRefunded: computed.isCancelledOrRefunded,
        isCostConfigured: computed.isCostConfigured,
        unitsSold: computed.unitsSold,
        grossSales: computed.grossSales,
        discountTotal: computed.discountTotal,
        netSellingRevenue: computed.netSellingRevenue,
        shippingCharged: computed.shippingCharged,
        totalOrderCollected: computed.totalOrderCollected,
        productCostTotal: computed.productCostTotal,
        gstCollected: computed.gstCollected,
        actualShippingCost: computed.actualShippingCost,
        gatewayFee: computed.gatewayFee,
        codFee: computed.codFee,
        packagingCost: computed.packagingCost,
        otherCharges: computed.otherCharges,
        otherChargesNotes: notesValue,
        grossProfit: computed.grossProfit,
        netProfit: computed.netProfit,
        marginPercent: computed.marginPercent,
        shippingCostOverridden: shippingOverridden,
      },
      update: {
        store,
        orderStatusSnapshot: order.status,
        paymentMethodSnapshot: order.paymentMethod,
        isCancelledOrRefunded: computed.isCancelledOrRefunded,
        isCostConfigured: computed.isCostConfigured,
        unitsSold: computed.unitsSold,
        grossSales: computed.grossSales,
        discountTotal: computed.discountTotal,
        netSellingRevenue: computed.netSellingRevenue,
        shippingCharged: computed.shippingCharged,
        totalOrderCollected: computed.totalOrderCollected,
        productCostTotal: computed.productCostTotal,
        gstCollected: computed.gstCollected,
        actualShippingCost: computed.actualShippingCost,
        gatewayFee: computed.gatewayFee,
        codFee: computed.codFee,
        packagingCost: computed.packagingCost,
        otherCharges: computed.otherCharges,
        otherChargesNotes: notesValue,
        grossProfit: computed.grossProfit,
        netProfit: computed.netProfit,
        marginPercent: computed.marginPercent,
        shippingCostOverridden: shippingOverridden,
      },
    }),
  ];

  const results = await db.$transaction(txOps);
  const ledger = results[results.length - 1];

  return ledger;
}

export async function backfillStoreFinanceLedgers(
  store: StoreType,
  options?: { forceVariantCostSync?: boolean }
) {
  const db = getDb(store);
  const orders = await db.order.findMany({
    select: { id: true },
    orderBy: { createdAt: "desc" },
  });

  let synced = 0;
  for (const o of orders) {
    await recomputeOrderFinanceLedger(
      store,
      o.id,
      { forceVariantCostSync: Boolean(options?.forceVariantCostSync) },
      db
    );
    synced++;
  }
  return synced;
}
