"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatINR } from "@/lib/format";
import { useToast } from "@/components/providers/ToastProvider";

type Variant = {
  id: string;
  sku: string;
  colour: string;
  size: string;
  price: number | string;
  compareAtPrice: number | string | null;
  costPrice?: number | string | null;
  gstRate?: number | string | null;
  packagingCost?: number | string | null;
  stockQuantity: number;
  isActive: boolean;
};

const emptyForm = {
  sku: "",
  colour: "",
  size: "",
  price: "",
  compareAtPrice: "",
  costPrice: "",
  gstRate: "",
  packagingCost: "",
  stockQuantity: "10",
};

function computeEstUnitProfit(
  store: "garments" | "jewellery",
  price: number,
  costPrice: number | null,
  gstRate: number | null,
  packagingCost: number | null
) {
  if (costPrice === null || costPrice === undefined || Number.isNaN(costPrice)) return null;
  const resolvedGst =
    gstRate !== null && gstRate !== undefined && !Number.isNaN(gstRate)
      ? gstRate
      : store === "jewellery"
      ? 3
      : price <= 1000
      ? 5
      : 12;
  const gstAmount = (price * resolvedGst) / (100 + resolvedGst);
  const pkg = packagingCost && !Number.isNaN(packagingCost) ? packagingCost : 0;
  const profit = price - gstAmount - costPrice - pkg;
  const marginPct = price > 0 ? (profit / price) * 100 : 0;
  return { profit, marginPct, resolvedGst };
}

export default function VariantManager({
  productId,
  store = "garments",
  variants,
}: {
  productId: string;
  store?: "garments" | "jewellery";
  variants: Variant[];
}) {
  const router = useRouter();
  const { success, error: toastError } = useToast();
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  async function addVariant(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setAdding(true);
    try {
      const res = await fetch(`/api/admin/products/${productId}/variants?store=${store}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: form.sku.trim(),
          colour: form.colour.trim(),
          size: form.size.trim(),
          price: Number(form.price),
          compareAtPrice: form.compareAtPrice ? Number(form.compareAtPrice) : undefined,
          costPrice: form.costPrice !== "" ? Number(form.costPrice) : null,
          gstRate: form.gstRate !== "" ? Number(form.gstRate) : null,
          packagingCost: form.packagingCost !== "" ? Number(form.packagingCost) : null,
          stockQuantity: Number(form.stockQuantity),
        }),
      });
      const data = await res.json();
      setAdding(false);
      if (!res.ok) {
        setError(data.error || "Failed to add variant");
        return;
      }
      setForm(emptyForm);
      success("Variant Added", `Added SKU ${form.sku}`);
      router.refresh();
    } catch {
      setAdding(false);
      setError("Network error while adding variant");
    }
  }

  async function updateVariantField(
    variantId: string,
    payload: Record<string, number | boolean | null>,
    label: string
  ) {
    try {
      const res = await fetch(`/api/admin/products/${productId}/variants/${variantId}?store=${store}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Update failed");
      }
      success("Variant Updated", label);
      router.refresh();
    } catch (err: any) {
      toastError("Update Failed", err?.message || "Could not update variant.");
    }
  }

  async function toggleActive(variant: Variant) {
    const nextStatus = !variant.isActive;
    setActionLoading(variant.id);
    try {
      const res = await fetch(`/api/admin/products/${productId}/variants/${variant.id}?store=${store}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextStatus }),
      });
      setActionLoading(null);
      if (!res.ok) throw new Error("Update failed");

      if (nextStatus) {
        success("Variant Activated", `SKU "${variant.sku}" is now active and purchasable.`);
      } else {
        success("Variant Deactivated", `SKU "${variant.sku}" is now deactivated.`);
      }
      router.refresh();
    } catch {
      setActionLoading(null);
      toastError("Error", "Could not toggle variant status.");
    }
  }

  const formPriceNum = Number(form.price || 0);
  const formCostNum = form.costPrice !== "" ? Number(form.costPrice) : null;
  const formGstNum = form.gstRate !== "" ? Number(form.gstRate) : null;
  const formPkgNum = form.packagingCost !== "" ? Number(form.packagingCost) : null;
  const formPreview =
    formPriceNum > 0
      ? computeEstUnitProfit(store, formPriceNum, formCostNum, formGstNum, formPkgNum)
      : null;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-[11px] text-emerald-900 flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong>Live Margin &amp; P&amp;L Sync:</strong> Enter <strong>Cost Price (COGS)</strong>,{" "}
          <strong>GST %</strong> (auto defaults to {store === "jewellery" ? "3%" : "5% ≤ ₹1,000 / 12% > ₹1,000"} if left blank), and{" "}
          <strong>Pkg Cost</strong>. Changes auto-sync to your Analytics P&amp;L Ledger.
        </span>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-line bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-line bg-ivory-deep font-bold uppercase text-[10px] tracking-wider text-ink-soft">
              <th className="px-4 py-3">SKU</th>
              <th className="px-3 py-3">Colour / Size</th>
              <th className="px-3 py-3">Selling Price</th>
              <th className="px-3 py-3">Cost Price (₹)</th>
              <th className="px-3 py-3">GST %</th>
              <th className="px-3 py-3">Pkg Cost (₹)</th>
              <th className="px-3 py-3">Est. Unit Profit</th>
              <th className="px-3 py-3">Stock Qty</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {variants.map((v) => {
              const priceNum = Number(v.price);
              const costNum =
                v.costPrice !== null && v.costPrice !== undefined ? Number(v.costPrice) : null;
              const gstNum = v.gstRate !== null && v.gstRate !== undefined ? Number(v.gstRate) : null;
              const pkgNum =
                v.packagingCost !== null && v.packagingCost !== undefined ? Number(v.packagingCost) : null;
              const unitMargin = computeEstUnitProfit(store, priceNum, costNum, gstNum, pkgNum);

              return (
                <tr key={v.id} className={`hover:bg-slate-50/50 transition-colors ${!v.isActive ? "bg-slate-50/70" : ""}`}>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">{v.sku}</td>
                  <td className="px-3 py-3">
                    <span className="font-medium text-slate-700">{v.colour}</span>
                    <span className="mx-1 text-slate-300">·</span>
                    <span className="font-bold text-slate-900">{v.size}</span>
                  </td>
                  <td className="px-3 py-3">
                    <span className="font-bold text-slate-900">{formatINR(v.price)}</span>
                    {v.compareAtPrice && (
                      <span className="block text-[10px] text-slate-400 line-through">
                        MRP {formatINR(v.compareAtPrice)}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      placeholder="Set COGS"
                      defaultValue={costNum ?? ""}
                      className="w-24 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-mono font-bold focus:outline-hidden focus:border-slate-900"
                      onBlur={(e) => {
                        const raw = e.target.value.trim();
                        const nextVal = raw === "" ? null : Number(raw);
                        if (nextVal !== costNum) {
                          updateVariantField(
                            v.id,
                            { costPrice: nextVal },
                            `Updated COGS for ${v.sku} and synced order ledgers.`
                          );
                        }
                      }}
                    />
                  </td>
                  <td className="px-3 py-3">
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      max={28}
                      placeholder={store === "jewellery" ? "3" : priceNum <= 1000 ? "5" : "12"}
                      defaultValue={gstNum ?? ""}
                      className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-xs font-mono focus:outline-hidden focus:border-slate-900"
                      onBlur={(e) => {
                        const raw = e.target.value.trim();
                        const nextVal = raw === "" ? null : Number(raw);
                        if (nextVal !== gstNum) {
                          updateVariantField(v.id, { gstRate: nextVal }, `Updated GST % for ${v.sku}.`);
                        }
                      }}
                    />
                  </td>
                  <td className="px-3 py-3">
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      placeholder="0"
                      defaultValue={pkgNum ?? ""}
                      className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs font-mono focus:outline-hidden focus:border-slate-900"
                      onBlur={(e) => {
                        const raw = e.target.value.trim();
                        const nextVal = raw === "" ? null : Number(raw);
                        if (nextVal !== pkgNum) {
                          updateVariantField(
                            v.id,
                            { packagingCost: nextVal },
                            `Updated packaging cost for ${v.sku}.`
                          );
                        }
                      }}
                    />
                  </td>
                  <td className="px-3 py-3">
                    {unitMargin ? (
                      <div>
                        <span
                          className={`font-bold ${
                            unitMargin.profit >= 0 ? "text-emerald-700" : "text-rose-600"
                          }`}
                        >
                          {formatINR(unitMargin.profit)}
                        </span>
                        <span className="block text-[10px] text-slate-500">
                          {unitMargin.marginPct.toFixed(1)}% (GST {unitMargin.resolvedGst}%)
                        </span>
                      </div>
                    ) : (
                      <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                        Set Cost
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <input
                      type="number"
                      defaultValue={v.stockQuantity}
                      min={0}
                      className="w-20 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-mono font-bold focus:outline-hidden focus:border-slate-900"
                      onBlur={(e) => {
                        const val = Number(e.target.value);
                        if (val !== v.stockQuantity) {
                          updateVariantField(v.id, { stockQuantity: val }, `Stock set to ${val} units.`);
                        }
                      }}
                    />
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        v.isActive
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-amber-50 text-amber-800 border-amber-300"
                      }`}
                    >
                      {v.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleActive(v)}
                      disabled={actionLoading === v.id}
                      className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer shadow-2xs ${
                        v.isActive
                          ? "bg-white text-rose-600 border-rose-200 hover:bg-rose-50"
                          : "bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700 shadow-xs"
                      }`}
                    >
                      {actionLoading === v.id ? "Updating…" : v.isActive ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              );
            })}
            {variants.length === 0 && (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center text-slate-400 text-xs">
                  No variants added yet. Use the form below to create your first SKU.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add Variant Form */}
      <div className="p-4 rounded-2xl border border-line bg-slate-50 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
            + Add New SKU / Size Variant
          </p>
          {formPreview && (
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                formPreview.profit >= 0 ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-700"
              }`}
            >
              Est. Unit Profit: {formatINR(formPreview.profit)} ({formPreview.marginPct.toFixed(1)}% ex-{formPreview.resolvedGst}% GST)
            </span>
          )}
        </div>
        <form onSubmit={addVariant} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-9">
          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">SKU Code *</label>
            <input
              required
              placeholder="e.g. FC-PRD-01-M"
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono focus:outline-hidden focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Colour *</label>
            <input
              required
              placeholder="e.g. Navy Blue"
              value={form.colour}
              onChange={(e) => setForm({ ...form, colour: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-hidden focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Size *</label>
            <input
              required
              placeholder="e.g. M, L"
              value={form.size}
              onChange={(e) => setForm({ ...form, size: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold focus:outline-hidden focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Selling Price (₹) *</label>
            <input
              required
              type="number"
              step="0.01"
              placeholder="649"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold focus:outline-hidden focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">MRP (₹)</label>
            <input
              type="number"
              step="0.01"
              placeholder="1099"
              value={form.compareAtPrice}
              onChange={(e) => setForm({ ...form, compareAtPrice: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-hidden focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Cost / COGS (₹)</label>
            <input
              type="number"
              step="0.01"
              min={0}
              placeholder="350"
              value={form.costPrice}
              onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold focus:outline-hidden focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">GST %</label>
            <input
              type="number"
              step="0.1"
              min={0}
              max={28}
              placeholder={store === "jewellery" ? "3" : "5"}
              value={form.gstRate}
              onChange={(e) => setForm({ ...form, gstRate: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-hidden focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Pkg Cost (₹)</label>
            <input
              type="number"
              step="0.01"
              min={0}
              placeholder="20"
              value={form.packagingCost}
              onChange={(e) => setForm({ ...form, packagingCost: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-hidden focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Initial Stock *</label>
            <input
              required
              type="number"
              placeholder="20"
              value={form.stockQuantity}
              onChange={(e) => setForm({ ...form, stockQuantity: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold focus:outline-hidden focus:border-slate-900"
            />
          </div>

          <div className="col-span-2 sm:col-span-3 lg:col-span-9 flex justify-end">
            <button
              type="submit"
              disabled={adding}
              className="rounded-xl bg-[#141416] text-white px-6 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-[#25262B] disabled:opacity-50 transition-all cursor-pointer shadow-sm active:scale-95"
            >
              {adding ? "Adding Variant…" : "Add SKU Variant"}
            </button>
          </div>
        </form>
        {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
      </div>
    </div>
  );
}
