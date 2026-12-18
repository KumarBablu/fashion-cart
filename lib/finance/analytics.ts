import { getDb, type StoreType } from "@/lib/db";
import { recomputeOrderFinanceLedger, round2 } from "@/lib/finance/ledger";

export interface StoreFinanceTotals {
  store: StoreType;
  label: string;
  ordersCount: number;
  activeOrdersCount: number;
  cancelledOrdersCount: number;
  unitsSold: number;
  grossSales: number;
  discountTotal: number;
  netSellingRevenue: number;
  shippingCharged: number;
  totalOrderCollected: number;
  productCostTotal: number;
  gstCollected: number;
  actualShippingCost: number;
  shippingNet: number;
  gatewayFee: number;
  codFee: number;
  packagingCost: number;
  otherCharges: number;
  totalOperatingDeductions: number;
  grossProfit: number;
  netProfit: number;
  marginPercent: number;
  avgOrderValue: number;
  unpricedOrdersCount: number;
  unpricedProductsCount: number;
}

export interface ProductProfitRow {
  key: string;
  store: StoreType;
  productId: string | null;
  productName: string;
  sku: string;
  variantCount: number;
  unitsSold: number;
  avgSellingPrice: number;
  avgUnitCost: number;
  costConfigured: boolean;
  sellingRevenue: number;
  productCostTotal: number;
  gstTotal: number;
  allocatedOverheads: number;
  netProfit: number;
  marginPercent: number;
  stockRemaining: number;
}

export interface OrderProfitRow {
  orderId: string;
  orderNumber: string;
  store: StoreType;
  createdAt: string;
  status: string;
  paymentMethod: string;
  customerName: string;
  unitsSold: number;
  grossSales: number;
  discountTotal: number;
  netSellingRevenue: number;
  shippingCharged: number;
  actualShippingCost: number;
  gstCollected: number;
  gatewayFee: number;
  codFee: number;
  packagingCost: number;
  otherCharges: number;
  otherChargesNotes: string | null;
  productCostTotal: number;
  grossProfit: number;
  netProfit: number;
  marginPercent: number;
  isCostConfigured: boolean;
  isCancelledOrRefunded: boolean;
  courierName: string | null;
  awbNumber: string | null;
}

export interface StoreFinanceData {
  totals: StoreFinanceTotals;
  products: ProductProfitRow[];
  orders: OrderProfitRow[];
  unconfiguredSkus: Array<{
    store: StoreType;
    productId: string;
    productName: string;
    variantId: string;
    sku: string;
    size: string;
    colour: string;
    price: number;
    costPrice: number | null;
    gstRate: number | null;
    packagingCost: number | null;
    stockQuantity: number;
    unitsSold: number;
  }>;
}

export interface CombinedFinanceDashboard {
  rangeDays: number | null;
  garments: StoreFinanceData;
  jewellery: StoreFinanceData;
  combinedTotals: StoreFinanceTotals;
}

export async function getStoreFinanceAnalytics(
  store: StoreType,
  rangeDays: number | null = null
): Promise<StoreFinanceData> {
  const db = getDb(store);
  const label = store === "jewellery" ? "Jewellery Store" : "Garments Store";

  const createdFilter =
    rangeDays && rangeDays > 0
      ? { gte: new Date(Date.now() - rangeDays * 24 * 60 * 60 * 1000) }
      : undefined;

  // Check if any orders in this store do not yet have a ledger row; self-heal automatically.
  const missingOrders = await db.order.findMany({
    where: {
      ...(createdFilter ? { createdAt: createdFilter } : {}),
      financeLedger: { is: null },
    },
    select: { id: true },
    take: 50,
  });

  if (missingOrders.length > 0) {
    for (const mo of missingOrders) {
      await recomputeOrderFinanceLedger(store, mo.id, undefined, db).catch(() => null);
    }
  }

  const [orders, variants] = await Promise.all([
    db.order.findMany({
      where: createdFilter ? { createdAt: createdFilter } : undefined,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { name: true, email: true } },
        shipment: { select: { carrierName: true, awbNumber: true, shippingCost: true } },
        financeLedger: true,
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
              },
            },
            variant: {
              select: {
                id: true,
                costPrice: true,
                gstRate: true,
                packagingCost: true,
                stockQuantity: true,
              },
            },
          },
        },
      },
    }),
    db.productVariant.findMany({
      where: { isActive: true },
      include: {
        product: { select: { id: true, name: true, status: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 300,
    }),
  ]);

  let activeOrdersCount = 0;
  let cancelledOrdersCount = 0;
  let unitsSold = 0;
  let grossSales = 0;
  let discountTotal = 0;
  let netSellingRevenue = 0;
  let shippingCharged = 0;
  let totalOrderCollected = 0;
  let productCostTotal = 0;
  let gstCollected = 0;
  let actualShippingCost = 0;
  let gatewayFee = 0;
  let codFee = 0;
  let packagingCost = 0;
  let otherCharges = 0;
  let grossProfit = 0;
  let netProfit = 0;
  let unpricedOrdersCount = 0;

  const productMap = new Map<
    string,
    {
      productId: string | null;
      productName: string;
      sku: string;
      variants: Set<string>;
      unitsSold: number;
      sellingRevenue: number;
      productCostTotal: number;
      gstTotal: number;
      netProfit: number;
      costConfigured: boolean;
      stockRemaining: number;
    }
  >();

  const soldQtyByVariant = new Map<string, number>();

  const orderRows: OrderProfitRow[] = orders.map((order) => {
    const ledger = order.financeLedger;
    const isCancelled = ledger
      ? ledger.isCancelledOrRefunded
      : ["CANCELLED", "REFUNDED", "REFUND_PENDING"].includes(order.status);

    const row: OrderProfitRow = {
      orderId: order.id,
      orderNumber: order.orderNumber,
      store,
      createdAt: order.createdAt.toISOString(),
      status: order.status,
      paymentMethod: order.paymentMethod,
      customerName: order.user?.name || order.user?.email || "Customer",
      unitsSold: ledger ? ledger.unitsSold : isCancelled ? 0 : order.items.reduce((s, i) => s + i.quantity, 0),
      grossSales: ledger ? Number(ledger.grossSales) : isCancelled ? 0 : Number(order.subtotal),
      discountTotal: ledger ? Number(ledger.discountTotal) : isCancelled ? 0 : Number(order.discount),
      netSellingRevenue: ledger
        ? Number(ledger.netSellingRevenue)
        : isCancelled
        ? 0
        : Math.max(0, Number(order.subtotal) - Number(order.discount)),
      shippingCharged: ledger ? Number(ledger.shippingCharged) : isCancelled ? 0 : Number(order.deliveryCharge),
      actualShippingCost: ledger ? Number(ledger.actualShippingCost) : Number(order.shipment?.shippingCost || 0),
      gstCollected: ledger ? Number(ledger.gstCollected) : 0,
      gatewayFee: ledger ? Number(ledger.gatewayFee) : 0,
      codFee: ledger ? Number(ledger.codFee) : 0,
      packagingCost: ledger ? Number(ledger.packagingCost) : 0,
      otherCharges: ledger ? Number(ledger.otherCharges) : 0,
      otherChargesNotes: ledger?.otherChargesNotes || null,
      productCostTotal: ledger ? Number(ledger.productCostTotal) : 0,
      grossProfit: ledger ? Number(ledger.grossProfit) : 0,
      netProfit: ledger ? Number(ledger.netProfit) : 0,
      marginPercent: ledger ? Number(ledger.marginPercent) : 0,
      isCostConfigured: ledger ? ledger.isCostConfigured : false,
      isCancelledOrRefunded: isCancelled,
      courierName: order.shipment?.carrierName || order.carrierName || null,
      awbNumber: order.shipment?.awbNumber || order.trackingNumber || null,
    };

    if (isCancelled) {
      cancelledOrdersCount += 1;
      actualShippingCost = round2(actualShippingCost + row.actualShippingCost);
      gatewayFee = round2(gatewayFee + row.gatewayFee);
      codFee = round2(codFee + row.codFee);
      packagingCost = round2(packagingCost + row.packagingCost);
      otherCharges = round2(otherCharges + row.otherCharges);
      netProfit = round2(netProfit + row.netProfit);
    } else {
      activeOrdersCount += 1;
      if (!row.isCostConfigured) unpricedOrdersCount += 1;

      unitsSold += row.unitsSold;
      grossSales = round2(grossSales + row.grossSales);
      discountTotal = round2(discountTotal + row.discountTotal);
      netSellingRevenue = round2(netSellingRevenue + row.netSellingRevenue);
      shippingCharged = round2(shippingCharged + row.shippingCharged);
      totalOrderCollected = round2(
        totalOrderCollected + (ledger ? Number(ledger.totalOrderCollected) : Number(order.total))
      );
      productCostTotal = round2(productCostTotal + row.productCostTotal);
      gstCollected = round2(gstCollected + row.gstCollected);
      actualShippingCost = round2(actualShippingCost + row.actualShippingCost);
      gatewayFee = round2(gatewayFee + row.gatewayFee);
      codFee = round2(codFee + row.codFee);
      packagingCost = round2(packagingCost + row.packagingCost);
      otherCharges = round2(otherCharges + row.otherCharges);
      grossProfit = round2(grossProfit + row.grossProfit);
      netProfit = round2(netProfit + row.netProfit);

      const totalOrderItemsGross = order.items.reduce((s, it) => s + Number(it.total || 0), 0) || 1;
      for (const item of order.items) {
        if (item.variantId) {
          soldQtyByVariant.set(item.variantId, (soldQtyByVariant.get(item.variantId) || 0) + item.quantity);
        }

        const key = item.productId || item.productNameSnapshot;
        const share = Number(item.total || 0) / totalOrderItemsGross;
        const itemNetRev = round2(Math.max(0, Number(item.total || 0) - share * row.discountTotal));
        const itemCost = Number(item.costTotal || 0);
        const itemGst = Number(item.gstAmount || 0);
        const itemProfit = Number(item.netProfitSnapshot || 0);
        const itemHasCost =
          Number(item.unitCostSnapshot || 0) > 0 ||
          (item.variant?.costPrice !== null && item.variant?.costPrice !== undefined);

        const existingProd = productMap.get(key);
        if (existingProd) {
          existingProd.unitsSold += item.quantity;
          existingProd.sellingRevenue = round2(existingProd.sellingRevenue + itemNetRev);
          existingProd.productCostTotal = round2(existingProd.productCostTotal + itemCost);
          existingProd.gstTotal = round2(existingProd.gstTotal + itemGst);
          existingProd.netProfit = round2(existingProd.netProfit + itemProfit);
          if (item.skuSnapshot) existingProd.variants.add(item.skuSnapshot);
          existingProd.costConfigured = existingProd.costConfigured && itemHasCost;
        } else {
          productMap.set(key, {
            productId: item.productId,
            productName: item.product?.name || item.productNameSnapshot,
            sku: item.skuSnapshot,
            variants: new Set(item.skuSnapshot ? [item.skuSnapshot] : []),
            unitsSold: item.quantity,
            sellingRevenue: itemNetRev,
            productCostTotal: itemCost,
            gstTotal: itemGst,
            netProfit: itemProfit,
            costConfigured: itemHasCost,
            stockRemaining: 0,
          });
        }
      }
    }

    return row;
  });

  // Populate live stock remaining by productId
  const stockByProductId = new Map<string, number>();
  let unpricedProductsCount = 0;
  const unconfiguredSkus = variants
    .filter((v) => v.product?.status === "ACTIVE")
    .map((v) => {
      stockByProductId.set(v.productId, (stockByProductId.get(v.productId) || 0) + v.stockQuantity);
      if (v.costPrice === null || v.costPrice === undefined) {
        unpricedProductsCount += 1;
      }
      return {
        store,
        productId: v.productId,
        productName: v.product.name,
        variantId: v.id,
        sku: v.sku,
        size: v.size,
        colour: v.colour,
        price: Number(v.price),
        costPrice: v.costPrice !== null && v.costPrice !== undefined ? Number(v.costPrice) : null,
        gstRate: v.gstRate !== null && v.gstRate !== undefined ? Number(v.gstRate) : null,
        packagingCost: v.packagingCost !== null && v.packagingCost !== undefined ? Number(v.packagingCost) : null,
        stockQuantity: v.stockQuantity,
        unitsSold: soldQtyByVariant.get(v.id) || 0,
      };
    })
    .sort((a, b) => {
      // Put sold SKUs without cost price right at the top for quick cost entry
      const aMissing = a.costPrice === null ? 0 : 1;
      const bMissing = b.costPrice === null ? 0 : 1;
      if (aMissing !== bMissing) return aMissing - bMissing;
      return b.unitsSold - a.unitsSold;
    });

  const products: ProductProfitRow[] = Array.from(productMap.entries())
    .map(([key, p]) => {
      const avgSellingPrice = p.unitsSold > 0 ? round2(p.sellingRevenue / p.unitsSold) : 0;
      const avgUnitCost = p.unitsSold > 0 ? round2(p.productCostTotal / p.unitsSold) : 0;
      const allocatedOverheads = round2(
        p.sellingRevenue - p.productCostTotal - p.gstTotal - p.netProfit
      );
      const marginPercent = p.sellingRevenue > 0 ? round2((p.netProfit / p.sellingRevenue) * 100) : 0;
      return {
        key: `${store}:${key}`,
        store,
        productId: p.productId,
        productName: p.productName,
        sku: p.sku,
        variantCount: p.variants.size,
        unitsSold: p.unitsSold,
        avgSellingPrice,
        avgUnitCost,
        costConfigured: p.costConfigured,
        sellingRevenue: p.sellingRevenue,
        productCostTotal: p.productCostTotal,
        gstTotal: p.gstTotal,
        allocatedOverheads,
        netProfit: p.netProfit,
        marginPercent,
        stockRemaining: p.productId ? stockByProductId.get(p.productId) || 0 : 0,
      };
    })
    .sort((a, b) => b.sellingRevenue - a.sellingRevenue);

  const totalOperatingDeductions = round2(
    productCostTotal + gstCollected + actualShippingCost + gatewayFee + codFee + packagingCost + otherCharges
  );
  const shippingNet = round2(shippingCharged - actualShippingCost);
  const marginPercent = netSellingRevenue > 0 ? round2((netProfit / netSellingRevenue) * 100) : 0;
  const avgOrderValue = activeOrdersCount > 0 ? round2(totalOrderCollected / activeOrdersCount) : 0;

  return {
    totals: {
      store,
      label,
      ordersCount: orders.length,
      activeOrdersCount,
      cancelledOrdersCount,
      unitsSold,
      grossSales,
      discountTotal,
      netSellingRevenue,
      shippingCharged,
      totalOrderCollected,
      productCostTotal,
      gstCollected,
      actualShippingCost,
      shippingNet,
      gatewayFee,
      codFee,
      packagingCost,
      otherCharges,
      totalOperatingDeductions,
      grossProfit,
      netProfit,
      marginPercent,
      avgOrderValue,
      unpricedOrdersCount,
      unpricedProductsCount,
    },
    products,
    orders: orderRows,
    unconfiguredSkus,
  };
}

export async function getCombinedFinanceDashboard(
  rangeDays: number | null = 30
): Promise<CombinedFinanceDashboard> {
  const [garments, jewellery] = await Promise.all([
    getStoreFinanceAnalytics("garments", rangeDays),
    getStoreFinanceAnalytics("jewellery", rangeDays),
  ]);

  const g = garments.totals;
  const j = jewellery.totals;

  const netSellingRevenue = round2(g.netSellingRevenue + j.netSellingRevenue);
  const totalOrderCollected = round2(g.totalOrderCollected + j.totalOrderCollected);
  const activeOrdersCount = g.activeOrdersCount + j.activeOrdersCount;
  const netProfit = round2(g.netProfit + j.netProfit);
  const shippingCharged = round2(g.shippingCharged + j.shippingCharged);
  const actualShippingCost = round2(g.actualShippingCost + j.actualShippingCost);

  const combinedTotals: StoreFinanceTotals = {
    store: "garments",
    label: "All Stores Combined (Garments + Jewellery)",
    ordersCount: g.ordersCount + j.ordersCount,
    activeOrdersCount,
    cancelledOrdersCount: g.cancelledOrdersCount + j.cancelledOrdersCount,
    unitsSold: g.unitsSold + j.unitsSold,
    grossSales: round2(g.grossSales + j.grossSales),
    discountTotal: round2(g.discountTotal + j.discountTotal),
    netSellingRevenue,
    shippingCharged,
    totalOrderCollected,
    productCostTotal: round2(g.productCostTotal + j.productCostTotal),
    gstCollected: round2(g.gstCollected + j.gstCollected),
    actualShippingCost,
    shippingNet: round2(shippingCharged - actualShippingCost),
    gatewayFee: round2(g.gatewayFee + j.gatewayFee),
    codFee: round2(g.codFee + j.codFee),
    packagingCost: round2(g.packagingCost + j.packagingCost),
    otherCharges: round2(g.otherCharges + j.otherCharges),
    totalOperatingDeductions: round2(g.totalOperatingDeductions + j.totalOperatingDeductions),
    grossProfit: round2(g.grossProfit + j.grossProfit),
    netProfit,
    marginPercent: netSellingRevenue > 0 ? round2((netProfit / netSellingRevenue) * 100) : 0,
    avgOrderValue: activeOrdersCount > 0 ? round2(totalOrderCollected / activeOrdersCount) : 0,
    unpricedOrdersCount: g.unpricedOrdersCount + j.unpricedOrdersCount,
    unpricedProductsCount: g.unpricedProductsCount + j.unpricedProductsCount,
  };

  return {
    rangeDays,
    garments,
    jewellery,
    combinedTotals,
  };
}
