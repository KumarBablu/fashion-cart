"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatINR } from "@/lib/format";
import { useToast } from "@/components/providers/ToastProvider";
import type {
  CombinedFinanceDashboard,
  OrderProfitRow,
  ProductProfitRow,
  StoreFinanceTotals,
} from "@/lib/finance/analytics";

type StoreFilter = "all" | "garments" | "jewellery";
type TabKey = "products" | "orders" | "costs" | "operations";

export interface OperationsSnapshot {
  pendingPayments: number;
  lowStockCount: number;
  customersCount: number;
  trendData: { label: string; date: number; value: number }[];
  recentOrders: {
    id: string;
    orderNumber: string;
    customerName: string;
    createdAt: string;
    total: number;
    status: string;
  }[];
}

export default function ProfitAnalyticsDashboard({
  initialData,
  activeAdminStore,
  operations,
}: {
  initialData: CombinedFinanceDashboard;
  activeAdminStore: "garments" | "jewellery";
  operations: OperationsSnapshot;
}) {
  const router = useRouter();
  const { success, error: toastError } = useToast();

  const [data, setData] = useState<CombinedFinanceDashboard>(initialData);
  const [storeFilter, setStoreFilter] = useState<StoreFilter>("all");
  const [rangeDays, setRangeDays] = useState<string>(
    initialData.rangeDays === null ? "all" : String(initialData.rangeDays)
  );
  const [activeTab, setActiveTab] = useState<TabKey>("products");
  const [loadingRange, setLoadingRange] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Order Edit Modal state
  const [editingOrder, setEditingOrder] = useState<OrderProfitRow | null>(null);
  const [orderForm, setOrderForm] = useState({
    actualShippingCost: "",
    gatewayFee: "",
    codFee: "",
    packagingCost: "",
    otherCharges: "",
    otherChargesNotes: "",
  });
  const [savingOrder, setSavingOrder] = useState(false);

  // SKU Cost inline edits keyed by `${store}:${variantId}`
  const [skuEdits, setSkuEdits] = useState<
    Record<string, { costPrice: string; gstRate: string; packagingCost: string }>
  >({});
  const [savingSkuKey, setSavingSkuKey] = useState<string | null>(null);

  async function changeRange(nextRange: string) {
    setRangeDays(nextRange);
    setLoadingRange(true);
    try {
      const res = await fetch(`/api/admin/finance?days=${nextRange}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load analytics");
      const json: CombinedFinanceDashboard = await res.json();
      setData(json);
    } catch {
      toastError("Failed", "Could not refresh finance metrics for selected range.");
    } finally {
      setLoadingRange(false);
    }
  }

  async function resyncAllLedgers() {
    setSyncingAll(true);
    try {
      const res = await fetch("/api/admin/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forceVariantCostSync: true }),
      });
      if (!res.ok) throw new Error("Sync failed");
      const syncJson = await res.json();
      await changeRange(rangeDays);
      success(
        "Ledgers Synchronized",
        `Recomputed ${syncJson.garmentsSynced} Garments + ${syncJson.jewellerySynced} Jewellery orders.`
      );
      router.refresh();
    } catch {
      toastError("Sync Error", "Could not recalculate store ledgers.");
    } finally {
      setSyncingAll(false);
    }
  }

  function openOrderEditor(row: OrderProfitRow) {
    setEditingOrder(row);
    setOrderForm({
      actualShippingCost: String(row.actualShippingCost),
      gatewayFee: String(row.gatewayFee),
      codFee: String(row.codFee),
      packagingCost: String(row.packagingCost),
      otherCharges: String(row.otherCharges),
      otherChargesNotes: row.otherChargesNotes || "",
    });
  }

  async function saveOrderCharges(e: React.FormEvent) {
    e.preventDefault();
    if (!editingOrder) return;
    setSavingOrder(true);
    try {
      const res = await fetch("/api/admin/finance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update-order-ledger",
          store: editingOrder.store,
          orderId: editingOrder.orderId,
          actualShippingCost: Number(orderForm.actualShippingCost || 0),
          gatewayFee: Number(orderForm.gatewayFee || 0),
          codFee: Number(orderForm.codFee || 0),
          packagingCost: Number(orderForm.packagingCost || 0),
          otherCharges: Number(orderForm.otherCharges || 0),
          otherChargesNotes: orderForm.otherChargesNotes.trim() || null,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Update failed");
      }
      setEditingOrder(null);
      await changeRange(rangeDays);
      success("Order Ledger Updated", `P&L recalculated for #${editingOrder.orderNumber}.`);
    } catch (err: any) {
      toastError("Save Failed", err?.message || "Could not update order charges.");
    } finally {
      setSavingOrder(false);
    }
  }

  async function saveSkuCost(item: {
    store: "garments" | "jewellery";
    variantId: string;
    sku: string;
    costPrice: number | null;
    gstRate: number | null;
    packagingCost: number | null;
  }) {
    const key = `${item.store}:${item.variantId}`;
    const draft = skuEdits[key];
    const costStr = draft ? draft.costPrice : item.costPrice !== null ? String(item.costPrice) : "";
    const gstStr = draft ? draft.gstRate : item.gstRate !== null ? String(item.gstRate) : "";
    const pkgStr = draft ? draft.packagingCost : item.packagingCost !== null ? String(item.packagingCost) : "";

    setSavingSkuKey(key);
    try {
      const res = await fetch("/api/admin/finance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update-variant-cost",
          store: item.store,
          variantId: item.variantId,
          costPrice: costStr.trim() === "" ? null : Number(costStr),
          gstRate: gstStr.trim() === "" ? null : Number(gstStr),
          packagingCost: pkgStr.trim() === "" ? null : Number(pkgStr),
          syncHistoricalOrders: true,
        }),
      });
      if (!res.ok) throw new Error("Failed to save SKU cost");
      const out = await res.json();
      await changeRange(rangeDays);
      success(
        "SKU Cost Saved",
        `${item.sku} updated (${out.syncedOrders} historical order(s) recalculated).`
      );
    } catch {
      toastError("Error", "Could not save SKU cost.");
    } finally {
      setSavingSkuKey(null);
    }
  }

  const totals: StoreFinanceTotals = useMemo(() => {
    if (storeFilter === "garments") return data.garments.totals;
    if (storeFilter === "jewellery") return data.jewellery.totals;
    return data.combinedTotals;
  }, [data, storeFilter]);

  const products: ProductProfitRow[] = useMemo(() => {
    const list =
      storeFilter === "garments"
        ? data.garments.products
        : storeFilter === "jewellery"
        ? data.jewellery.products
        : [...data.garments.products, ...data.jewellery.products].sort(
            (a, b) => b.sellingRevenue - a.sellingRevenue
          );
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(
      (p) => p.productName.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
    );
  }, [data, storeFilter, searchQuery]);

  const orders: OrderProfitRow[] = useMemo(() => {
    const list =
      storeFilter === "garments"
        ? data.garments.orders
        : storeFilter === "jewellery"
        ? data.jewellery.orders
        : [...data.garments.orders, ...data.jewellery.orders].sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.status.toLowerCase().includes(q)
    );
  }, [data, storeFilter, searchQuery]);

  const skusList = useMemo(() => {
    const list =
      storeFilter === "garments"
        ? data.garments.unconfiguredSkus
        : storeFilter === "jewellery"
        ? data.jewellery.unconfiguredSkus
        : [...data.garments.unconfiguredSkus, ...data.jewellery.unconfiguredSkus].sort((a, b) => {
            const aMissing = a.costPrice === null ? 0 : 1;
            const bMissing = b.costPrice === null ? 0 : 1;
            if (aMissing !== bMissing) return aMissing - bMissing;
            return b.unitsSold - a.unitsSold;
          });
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(
      (s) => s.productName.toLowerCase().includes(q) || s.sku.toLowerCase().includes(q)
    );
  }, [data, storeFilter, searchQuery]);

  const maxTrend = Math.max(...operations.trendData.map((t) => t.value), 1000);

  return (
    <div className="h-full overflow-y-auto min-h-0 space-y-6 pr-1 pb-12">
      {/* Top Executive Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display text-2xl sm:text-3xl font-bold">
              Executive Analytics &amp; Profit Ledger
            </h1>
            {loadingRange && (
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                Refreshing…
              </span>
            )}
          </div>
          <p className="text-xs text-dim mt-0.5">
            Track products sold, COGS purchase cost, selling revenue, GST, shipping, gateway fees, other charges &amp; net margin across both stores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={resyncAllLedgers}
            disabled={syncingAll}
            className="px-3.5 py-2 rounded-full border text-xs font-bold hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-50"
            style={{ borderColor: "var(--fc-border)" }}
          >
            {syncingAll ? "Syncing…" : "↻ Sync Both DB Ledgers"}
          </button>
          <a
            href={`/api/admin/export?type=finance-pnl&store=${storeFilter}`}
            download
            className="px-4 py-2 rounded-full border text-xs font-bold uppercase tracking-wider hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            style={{ borderColor: "var(--fc-border)" }}
          >
            Export P&amp;L CSV
          </a>
          <Link
            href="/admin/products/new"
            className="px-4 py-2 rounded-full font-bold text-xs uppercase tracking-wider text-white shadow-sm"
            style={{ backgroundColor: "var(--fc-primary)" }}
          >
            + Add Product
          </Link>
        </div>
      </div>

      {/* Store Filter + Date Range Filter Bar */}
      <div
        className="p-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={{ backgroundColor: "var(--fc-surface)", borderColor: "var(--fc-border)" }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: "Both Shops Combined (Garments + Jewellery)" },
              { id: "garments", label: "Garments Store" },
              { id: "jewellery", label: "Jewellery Store" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStoreFilter(opt.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                storeFilter === opt.id
                  ? "text-white shadow-xs"
                  : "border hover:bg-black/5 dark:hover:bg-white/5 text-dim"
              }`}
              style={
                storeFilter === opt.id
                  ? { backgroundColor: "var(--fc-primary)" }
                  : { borderColor: "var(--fc-border)" }
              }
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {[
            { id: "7", label: "7 Days" },
            { id: "30", label: "30 Days" },
            { id: "90", label: "90 Days" },
            { id: "all", label: "Lifetime" },
          ].map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => changeRange(r.id)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                rangeDays === r.id
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                  : "border hover:bg-black/5 dark:hover:bg-white/5 text-dim"
              }`}
              style={rangeDays !== r.id ? { borderColor: "var(--fc-border)" } : undefined}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Warning Banner if any active SKUs or Sold Orders are missing Purchase Cost */}
      {totals.unpricedProductsCount > 0 && (
        <div className="p-4 rounded-2xl border border-amber-400/60 bg-amber-50/80 dark:bg-amber-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="text-amber-900 dark:text-amber-200">
            <strong>Action Needed for 100% Accurate Net Profit:</strong>{" "}
            {totals.unpricedProductsCount} active SKU(s) across {storeFilter === "all" ? "your stores" : totals.label} do not have a{" "}
            <strong>Product Cost (COGS)</strong> configured yet (
            {totals.unpricedOrdersCount} active order(s) currently count COGS as ₹0).
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("costs")}
            className="shrink-0 px-4 py-2 rounded-xl bg-amber-600 text-white font-bold hover:bg-amber-700 transition-colors cursor-pointer"
          >
            Enter Missing Product Costs →
          </button>
        </div>
      )}

      {/* Primary P&L Headline KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title="Units Sold"
          value={String(totals.unitsSold)}
          sub={`${totals.activeOrdersCount} active orders · ${totals.cancelledOrdersCount} cancelled`}
          badge={`${formatINR(totals.avgOrderValue)} AOV`}
        />
        <KpiCard
          title="Net Selling Revenue"
          value={formatINR(totals.netSellingRevenue)}
          sub={`Gross ${formatINR(totals.grossSales)} − Disc ${formatINR(totals.discountTotal)}`}
          badge={`Total Collected ${formatINR(totals.totalOrderCollected)}`}
        />
        <KpiCard
          title="Product Cost (COGS)"
          value={formatINR(totals.productCostTotal)}
          sub={`Gross Profit (ex-GST) ${formatINR(totals.grossProfit)}`}
          badge={
            totals.unpricedOrdersCount > 0
              ? `${totals.unpricedOrdersCount} orders missing COGS`
              : "100% COGS tracked"
          }
          tone={totals.unpricedOrdersCount > 0 ? "amber" : "neutral"}
        />
        <KpiCard
          title="Net Profit & Margin"
          value={formatINR(totals.netProfit)}
          sub={`After COGS, GST, Shipping, Gateway & Other Charges`}
          badge={`${totals.marginPercent.toFixed(1)}% Net Margin`}
          tone={totals.netProfit >= 0 ? "emerald" : "rose"}
        />
      </div>

      {/* Detailed Charges Breakdown Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          className="p-4 rounded-2xl border space-y-1"
          style={{ backgroundColor: "var(--fc-surface)", borderColor: "var(--fc-border)" }}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-dim">Shipping P&amp;L</p>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-lg font-extrabold">{formatINR(totals.actualShippingCost)}</span>
            <span
              className={`text-[11px] font-bold ${
                totals.shippingNet >= 0 ? "text-emerald-600" : "text-rose-600"
              }`}
            >
              {totals.shippingNet >= 0 ? `+${formatINR(totals.shippingNet)}` : formatINR(totals.shippingNet)} net
            </span>
          </div>
          <p className="text-[11px] text-dim">
            Charged customer: {formatINR(totals.shippingCharged)} · Courier paid: {formatINR(totals.actualShippingCost)}
          </p>
        </div>

        <div
          className="p-4 rounded-2xl border space-y-1"
          style={{ backgroundColor: "var(--fc-surface)", borderColor: "var(--fc-border)" }}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-dim">GST &amp; Tax Collected</p>
          <p className="text-lg font-extrabold">{formatINR(totals.gstCollected)}</p>
          <p className="text-[11px] text-dim">Inclusive output GST Liability across sold items &amp; freight</p>
        </div>

        <div
          className="p-4 rounded-2xl border space-y-1"
          style={{ backgroundColor: "var(--fc-surface)", borderColor: "var(--fc-border)" }}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-dim">Gateway &amp; COD Fees</p>
          <p className="text-lg font-extrabold">{formatINR(totals.gatewayFee + totals.codFee)}</p>
          <p className="text-[11px] text-dim">
            Gateway: {formatINR(totals.gatewayFee)} · COD Remittance: {formatINR(totals.codFee)}
          </p>
        </div>

        <div
          className="p-4 rounded-2xl border space-y-1"
          style={{ backgroundColor: "var(--fc-surface)", borderColor: "var(--fc-border)" }}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-dim">Packaging &amp; Other Charges</p>
          <p className="text-lg font-extrabold">{formatINR(totals.packagingCost + totals.otherCharges)}</p>
          <p className="text-[11px] text-dim">
            Packaging: {formatINR(totals.packagingCost)} · Other: {formatINR(totals.otherCharges)}
          </p>
        </div>
      </div>

      {/* Store-by-Store Side-by-Side Comparison when viewing Both Shops */}
      {storeFilter === "all" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[data.garments.totals, data.jewellery.totals].map((st) => (
            <div
              key={st.store}
              className="p-5 rounded-2xl border space-y-3"
              style={{ backgroundColor: "var(--fc-surface)", borderColor: "var(--fc-border)" }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{st.store === "jewellery" ? "💍" : "👗"}</span>
                  <div>
                    <h3 className="font-display text-base font-bold">{st.label}</h3>
                    <p className="text-[11px] text-dim">
                      {st.unitsSold} units sold · {st.activeOrdersCount} active order(s)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStoreFilter(st.store)}
                  className="px-3 py-1 rounded-lg border text-[11px] font-bold hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                  style={{ borderColor: "var(--fc-border)" }}
                >
                  Inspect Only {st.store === "jewellery" ? "Jewellery" : "Garments"} →
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2 pt-2 border-t text-xs" style={{ borderColor: "var(--fc-border)" }}>
                <div>
                  <p className="text-[10px] text-dim uppercase font-bold">Revenue</p>
                  <p className="font-bold mt-0.5">{formatINR(st.netSellingRevenue)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-dim uppercase font-bold">COGS</p>
                  <p className="font-bold mt-0.5">{formatINR(st.productCostTotal)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-dim uppercase font-bold">Charges+GST</p>
                  <p className="font-bold mt-0.5">
                    {formatINR(
                      st.gstCollected + st.actualShippingCost + st.gatewayFee + st.codFee + st.packagingCost + st.otherCharges
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-dim uppercase font-bold">Net Profit</p>
                  <p className={`font-extrabold mt-0.5 ${st.netProfit >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                    {formatINR(st.netProfit)} ({st.marginPercent.toFixed(1)}%)
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Navigation Tabs + Filter Input */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "products", label: `Products Sold & Margin (${products.length})` },
              { id: "orders", label: `Order Profit Ledger (${orders.length})` },
              { id: "costs", label: `SKU Cost Setup (${skusList.length})` },
              { id: "operations", label: `Trend & Ops Alerts (${operations.pendingPayments + operations.lowStockCount})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === t.id
                  ? "text-white shadow-xs"
                  : "border text-dim hover:bg-black/5 dark:hover:bg-white/5"
              }`}
              style={
                activeTab === t.id
                  ? { backgroundColor: "var(--fc-primary)" }
                  : { backgroundColor: "var(--fc-surface)", borderColor: "var(--fc-border)" }
              }
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab !== "operations" && (
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by product, SKU, order #, or status…"
            className="w-full sm:w-64 rounded-xl border px-3.5 py-2 text-xs focus:outline-hidden"
            style={{ backgroundColor: "var(--fc-surface)", borderColor: "var(--fc-border)" }}
          />
        )}
      </div>

      {/* TAB 1: Product Sold & Margin Breakdown */}
      {activeTab === "products" && (
        <div
          className="rounded-2xl border overflow-hidden"
          style={{ backgroundColor: "var(--fc-surface)", borderColor: "var(--fc-border)" }}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b uppercase text-[10px] tracking-wider text-dim" style={{ borderColor: "var(--fc-border)" }}>
                  <th className="px-4 py-3">Store</th>
                  <th className="px-3 py-3">Product</th>
                  <th className="px-3 py-3 text-right">Units Sold</th>
                  <th className="px-3 py-3 text-right">Avg Sell</th>
                  <th className="px-3 py-3 text-right">Avg Cost</th>
                  <th className="px-3 py-3 text-right">Selling Rev</th>
                  <th className="px-3 py-3 text-right">Total COGS</th>
                  <th className="px-3 py-3 text-right">GST</th>
                  <th className="px-3 py-3 text-right">Charges / Frt</th>
                  <th className="px-3 py-3 text-right">Net Profit</th>
                  <th className="px-3 py-3 text-right">Margin %</th>
                  <th className="px-4 py-3 text-right">Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--fc-border)" }}>
                {products.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="px-4 py-10 text-center text-dim">
                      No product sales found in the selected store/period.
                    </td>
                  </tr>
                ) : (
                  products.map((p) => (
                    <tr key={p.key} className="hover:bg-black/2 dark:hover:bg-white/2">
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            p.store === "jewellery"
                              ? "bg-amber-100 text-amber-900"
                              : "bg-slate-200 text-slate-800"
                          }`}
                        >
                          {p.store}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        {p.productId ? (
                          <Link
                            href={`/admin/products/${p.productId}`}
                            className="font-bold hover:underline block max-w-[210px] truncate"
                          >
                            {p.productName}
                          </Link>
                        ) : (
                          <span className="font-bold block max-w-[210px] truncate">{p.productName}</span>
                        )}
                        <span className="text-[10px] font-mono text-dim">{p.sku}</span>
                      </td>
                      <td className="px-3 py-3 text-right font-extrabold">{p.unitsSold}</td>
                      <td className="px-3 py-3 text-right">{formatINR(p.avgSellingPrice)}</td>
                      <td className="px-3 py-3 text-right">
                        {p.costConfigured ? (
                          formatINR(p.avgUnitCost)
                        ) : (
                          <span className="text-[10px] font-bold text-amber-600">Missing</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-bold">{formatINR(p.sellingRevenue)}</td>
                      <td className="px-3 py-3 text-right">{formatINR(p.productCostTotal)}</td>
                      <td className="px-3 py-3 text-right">{formatINR(p.gstTotal)}</td>
                      <td className="px-3 py-3 text-right text-dim">{formatINR(p.allocatedOverheads)}</td>
                      <td
                        className={`px-3 py-3 text-right font-extrabold ${
                          p.netProfit >= 0 ? "text-emerald-600" : "text-rose-600"
                        }`}
                      >
                        {formatINR(p.netProfit)}
                      </td>
                      <td className="px-3 py-3 text-right font-bold">{p.marginPercent.toFixed(1)}%</td>
                      <td className="px-4 py-3 text-right font-mono">{p.stockRemaining}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Order-Wise P&L Ledger */}
      {activeTab === "orders" && (
        <div
          className="rounded-2xl border overflow-hidden"
          style={{ backgroundColor: "var(--fc-surface)", borderColor: "var(--fc-border)" }}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b uppercase text-[10px] tracking-wider text-dim" style={{ borderColor: "var(--fc-border)" }}>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Units</th>
                  <th className="px-3 py-3 text-right">Net Rev</th>
                  <th className="px-3 py-3 text-right">COGS</th>
                  <th className="px-3 py-3 text-right">GST</th>
                  <th className="px-3 py-3 text-right">Ship (Chg / Paid)</th>
                  <th className="px-3 py-3 text-right">Fees / Pkg / Other</th>
                  <th className="px-3 py-3 text-right">Net Profit</th>
                  <th className="px-4 py-3 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--fc-border)" }}>
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-10 text-center text-dim">
                      No orders found in the selected store/period.
                    </td>
                  </tr>
                ) : (
                  orders.map((o) => {
                    const otherTotal = o.gatewayFee + o.codFee + o.packagingCost + o.otherCharges;
                    return (
                      <tr key={`${o.store}:${o.orderId}`} className="hover:bg-black/2 dark:hover:bg-white/2">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                o.store === "jewellery"
                                  ? "bg-amber-100 text-amber-900"
                                  : "bg-slate-200 text-slate-800"
                              }`}
                            >
                              {o.store === "jewellery" ? "JW" : "GM"}
                            </span>
                            <Link href={`/admin/orders/${o.orderId}`} className="font-bold hover:underline">
                              {o.orderNumber}
                            </Link>
                          </div>
                          <p className="text-[10px] text-dim mt-0.5">
                            {o.customerName} · {new Date(o.createdAt).toLocaleDateString("en-IN")}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <span className="text-[10px] font-bold uppercase">
                            {o.status.replace(/_/g, " ")}
                          </span>
                          <span className="block text-[10px] text-dim">
                            {o.paymentMethod.replace(/_/g, " ")}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right font-bold">{o.unitsSold}</td>
                        <td className="px-3 py-3 text-right font-bold">{formatINR(o.netSellingRevenue)}</td>
                        <td className="px-3 py-3 text-right">
                          {o.isCostConfigured || o.isCancelledOrRefunded ? (
                            formatINR(o.productCostTotal)
                          ) : (
                            <span className="text-amber-600 font-bold" title="Some variants missing costPrice">
                              {formatINR(o.productCostTotal)}*
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right">{formatINR(o.gstCollected)}</td>
                        <td className="px-3 py-3 text-right text-[11px]">
                          {formatINR(o.shippingCharged)} / {formatINR(o.actualShippingCost)}
                        </td>
                        <td className="px-3 py-3 text-right">
                          {formatINR(otherTotal)}
                          {o.otherChargesNotes && (
                            <span className="block text-[10px] text-dim truncate max-w-[120px] ml-auto">
                              {o.otherChargesNotes}
                            </span>
                          )}
                        </td>
                        <td
                          className={`px-3 py-3 text-right font-extrabold ${
                            o.netProfit >= 0 ? "text-emerald-600" : "text-rose-600"
                          }`}
                        >
                          {formatINR(o.netProfit)}
                          <span className="block text-[10px] font-normal text-dim">
                            {o.marginPercent.toFixed(1)}%
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openOrderEditor(o)}
                            className="px-2.5 py-1 rounded-lg border text-[11px] font-bold hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                            style={{ borderColor: "var(--fc-border)" }}
                          >
                            Edit Charges
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Quick Cost Setup (COGS / GST / Packaging) across both stores */}
      {activeTab === "costs" && (
        <div
          className="rounded-2xl border overflow-hidden"
          style={{ backgroundColor: "var(--fc-surface)", borderColor: "var(--fc-border)" }}
        >
          <div className="p-4 border-b text-xs text-dim flex flex-wrap items-center justify-between gap-2" style={{ borderColor: "var(--fc-border)" }}>
            <span>
              Set purchase/manufacturing cost (<strong>COGS</strong>), custom <strong>GST %</strong>, and <strong>Packaging Cost</strong> per SKU. Saving automatically updates all matching orders in your Profit Ledger.
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b uppercase text-[10px] tracking-wider text-dim" style={{ borderColor: "var(--fc-border)" }}>
                  <th className="px-4 py-3">Store</th>
                  <th className="px-3 py-3">SKU &amp; Product</th>
                  <th className="px-3 py-3 text-right">Sold</th>
                  <th className="px-3 py-3 text-right">Sell Price</th>
                  <th className="px-3 py-3">Purchase Cost (₹)</th>
                  <th className="px-3 py-3">GST %</th>
                  <th className="px-3 py-3">Pkg Cost (₹)</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--fc-border)" }}>
                {skusList.map((item) => {
                  const key = `${item.store}:${item.variantId}`;
                  const draft = skuEdits[key] || {
                    costPrice: item.costPrice !== null ? String(item.costPrice) : "",
                    gstRate: item.gstRate !== null ? String(item.gstRate) : "",
                    packagingCost: item.packagingCost !== null ? String(item.packagingCost) : "",
                  };

                  return (
                    <tr key={key} className="hover:bg-black/2 dark:hover:bg-white/2">
                      <td className="px-4 py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            item.store === "jewellery"
                              ? "bg-amber-100 text-amber-900"
                              : "bg-slate-200 text-slate-800"
                          }`}
                        >
                          {item.store}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <Link href={`/admin/products/${item.productId}`} className="font-bold hover:underline block max-w-[230px] truncate">
                          {item.productName}
                        </Link>
                        <span className="text-[10px] font-mono text-dim">
                          {item.sku} · {item.colour} / {item.size}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold">{item.unitsSold}</td>
                      <td className="px-3 py-2.5 text-right font-bold">{formatINR(item.price)}</td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          step="0.01"
                          min={0}
                          placeholder="Enter cost"
                          value={draft.costPrice}
                          onChange={(e) =>
                            setSkuEdits((prev) => ({
                              ...prev,
                              [key]: { ...draft, costPrice: e.target.value },
                            }))
                          }
                          className="w-24 rounded-lg border px-2 py-1 text-xs font-mono"
                          style={{ borderColor: "var(--fc-border)", backgroundColor: "transparent" }}
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          step="0.1"
                          min={0}
                          max={28}
                          placeholder={item.store === "jewellery" ? "3" : item.price <= 1000 ? "5" : "12"}
                          value={draft.gstRate}
                          onChange={(e) =>
                            setSkuEdits((prev) => ({
                              ...prev,
                              [key]: { ...draft, gstRate: e.target.value },
                            }))
                          }
                          className="w-16 rounded-lg border px-2 py-1 text-xs font-mono"
                          style={{ borderColor: "var(--fc-border)", backgroundColor: "transparent" }}
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          step="0.01"
                          min={0}
                          placeholder="0"
                          value={draft.packagingCost}
                          onChange={(e) =>
                            setSkuEdits((prev) => ({
                              ...prev,
                              [key]: { ...draft, packagingCost: e.target.value },
                            }))
                          }
                          className="w-20 rounded-lg border px-2 py-1 text-xs font-mono"
                          style={{ borderColor: "var(--fc-border)", backgroundColor: "transparent" }}
                        />
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={savingSkuKey === key}
                          onClick={() => saveSkuCost(item)}
                          className="px-3 py-1 rounded-lg text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                          style={{ backgroundColor: "var(--fc-primary)" }}
                        >
                          {savingSkuKey === key ? "Saving…" : "Save & Sync"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Sales Trend & Operations Alerts */}
      {activeTab === "operations" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div
              className={`p-5 rounded-2xl border flex items-center justify-between ${
                operations.pendingPayments > 0 ? "border-amber-500/50 bg-amber-500/5" : ""
              }`}
              style={{
                backgroundColor: operations.pendingPayments > 0 ? undefined : "var(--fc-surface)",
                borderColor: operations.pendingPayments > 0 ? undefined : "var(--fc-border)",
              }}
            >
              <div>
                <p className="text-xs font-bold uppercase text-dim">
                  Pending Payment Reviews ({activeAdminStore})
                </p>
                <p className="text-2xl font-bold text-primary mt-1">{operations.pendingPayments}</p>
                <p className="text-[11px] text-dim mt-0.5">UPI screenshot verifications waiting</p>
              </div>
              <Link
                href="/admin/payments"
                className="px-4 py-2 rounded-xl text-xs font-bold uppercase text-white shadow-xs"
                style={{ backgroundColor: "var(--fc-primary)" }}
              >
                Verify Now →
              </Link>
            </div>

            <div
              className={`p-5 rounded-2xl border flex items-center justify-between ${
                operations.lowStockCount > 0 ? "border-rose-500/50 bg-rose-500/5" : ""
              }`}
              style={{
                backgroundColor: operations.lowStockCount > 0 ? undefined : "var(--fc-surface)",
                borderColor: operations.lowStockCount > 0 ? undefined : "var(--fc-border)",
              }}
            >
              <div>
                <p className="text-xs font-bold uppercase text-dim">
                  Critical Stock Alerts ({activeAdminStore})
                </p>
                <p className="text-2xl font-bold text-rose-500 mt-1">{operations.lowStockCount}</p>
                <p className="text-[11px] text-dim mt-0.5">Variants with ≤ 5 units remaining</p>
              </div>
              <Link
                href="/admin/inventory?status=LOW_STOCK"
                className="px-4 py-2 rounded-xl text-xs font-bold uppercase border hover:bg-black/5 dark:hover:bg-white/5"
                style={{ borderColor: "var(--fc-border)" }}
              >
                Manage Stock →
              </Link>
            </div>
          </div>

          {/* 7-Day Sales Trend Visualizer */}
          <div
            className="p-6 rounded-3xl border space-y-4"
            style={{ backgroundColor: "var(--fc-surface)", borderColor: "var(--fc-border)" }}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold">
                  7-Day Sales Trend ({activeAdminStore === "jewellery" ? "Jewellery" : "Garments"})
                </h2>
                <p className="text-xs text-dim">Daily gross volume across active orders.</p>
              </div>
              <span className="text-xs font-bold text-primary">{operations.customersCount} Customers</span>
            </div>

            <div
              className="h-44 flex items-end justify-between gap-2 pt-6 pb-2 border-b"
              style={{ borderColor: "var(--fc-border)" }}
            >
              {operations.trendData.map((d, i) => {
                const heightPct = Math.max(8, Math.round((d.value / maxTrend) * 100));
                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                    <span className="text-[10px] font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                      {formatINR(d.value)}
                    </span>
                    <div
                      className="w-full max-w-[48px] rounded-t-xl transition-all group-hover:brightness-110"
                      style={{ height: `${heightPct}%`, backgroundColor: "var(--fc-primary)" }}
                    />
                    <span className="text-[11px] font-semibold text-dim">
                      {d.label} {d.date}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recent Orders Quick List */}
          <div
            className="p-6 rounded-3xl border space-y-3"
            style={{ backgroundColor: "var(--fc-surface)", borderColor: "var(--fc-border)" }}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold">Recent Orders ({activeAdminStore})</h2>
              <Link href="/admin/orders" className="text-xs font-bold text-primary hover:underline">
                View All Orders →
              </Link>
            </div>
            <div className="divide-y text-xs" style={{ borderColor: "var(--fc-border)" }}>
              {operations.recentOrders.map((o) => (
                <Link
                  key={o.id}
                  href={`/admin/orders/${o.id}`}
                  className="flex items-center justify-between py-2.5 hover:text-primary transition-colors"
                >
                  <div>
                    <p className="font-bold text-sm">{o.orderNumber}</p>
                    <p className="text-dim">
                      {o.customerName} · {new Date(o.createdAt).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-sm">{formatINR(o.total)}</p>
                    <span className="text-[10px] text-dim uppercase">{o.status.replace(/_/g, " ")}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Edit Shipping, Gateway, Packaging & Other Charges for an Order */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            className="w-full max-w-md rounded-2xl border p-6 space-y-4 shadow-xl"
            style={{ backgroundColor: "var(--fc-surface)", borderColor: "var(--fc-border)" }}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold">
                  Edit Costs &amp; Charges · #{editingOrder.orderNumber}
                </h3>
                <p className="text-xs text-dim">
                  Store: {editingOrder.store.toUpperCase()} · Revenue: {formatINR(editingOrder.netSellingRevenue)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="text-sm font-bold text-dim hover:text-primary cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={saveOrderCharges} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-dim mb-1">
                    Actual Courier Paid (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={orderForm.actualShippingCost}
                    onChange={(e) => setOrderForm({ ...orderForm, actualShippingCost: e.target.value })}
                    className="w-full rounded-xl border px-3 py-2 font-mono"
                    style={{ borderColor: "var(--fc-border)" }}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-dim mb-1">
                    Gateway MDR Fee (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={orderForm.gatewayFee}
                    onChange={(e) => setOrderForm({ ...orderForm, gatewayFee: e.target.value })}
                    className="w-full rounded-xl border px-3 py-2 font-mono"
                    style={{ borderColor: "var(--fc-border)" }}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-dim mb-1">
                    Courier COD Fee (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={orderForm.codFee}
                    onChange={(e) => setOrderForm({ ...orderForm, codFee: e.target.value })}
                    className="w-full rounded-xl border px-3 py-2 font-mono"
                    style={{ borderColor: "var(--fc-border)" }}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-dim mb-1">
                    Packaging Cost (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={orderForm.packagingCost}
                    onChange={(e) => setOrderForm({ ...orderForm, packagingCost: e.target.value })}
                    className="w-full rounded-xl border px-3 py-2 font-mono"
                    style={{ borderColor: "var(--fc-border)" }}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-dim mb-1">
                  Other Charges / Alteration / RTO Loss (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={orderForm.otherCharges}
                  onChange={(e) => setOrderForm({ ...orderForm, otherCharges: e.target.value })}
                  className="w-full rounded-xl border px-3 py-2 font-mono"
                  style={{ borderColor: "var(--fc-border)" }}
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-dim mb-1">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Gift box + Shiprocket weight surcharge"
                  value={orderForm.otherChargesNotes}
                  onChange={(e) => setOrderForm({ ...orderForm, otherChargesNotes: e.target.value })}
                  className="w-full rounded-xl border px-3 py-2"
                  style={{ borderColor: "var(--fc-border)" }}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="px-4 py-2 rounded-xl border font-bold cursor-pointer"
                  style={{ borderColor: "var(--fc-border)" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingOrder}
                  className="px-5 py-2 rounded-xl text-white font-bold cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: "var(--fc-primary)" }}
                >
                  {savingOrder ? "Saving…" : "Save & Recalculate Profit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({
  title,
  value,
  sub,
  badge,
  tone = "neutral",
}: {
  title: string;
  value: string;
  sub: string;
  badge: string;
  tone?: "neutral" | "emerald" | "rose" | "amber";
}) {
  const badgeClasses =
    tone === "emerald"
      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
      : tone === "rose"
      ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
      : tone === "amber"
      ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
      : "bg-black/5 dark:bg-white/10 text-dim";

  return (
    <div
      className="p-5 rounded-2xl border space-y-2"
      style={{ backgroundColor: "var(--fc-surface)", borderColor: "var(--fc-border)" }}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-dim">{title}</p>
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${badgeClasses}`}>{badge}</span>
      </div>
      <p
        className={`text-2xl font-black ${
          tone === "emerald" ? "text-emerald-600" : tone === "rose" ? "text-rose-600" : ""
        }`}
      >
        {value}
      </p>
      <p className="text-[11px] text-dim leading-snug">{sub}</p>
    </div>
  );
}
