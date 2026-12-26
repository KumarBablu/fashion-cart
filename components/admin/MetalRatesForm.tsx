"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/providers/ToastProvider";
import { formatINR } from "@/lib/format";
import type { MetalRatesConfig } from "@/lib/jewellery/metal-rates";

export default function MetalRatesForm({
  initialRates,
  isAutoLiveInitially = true,
}: {
  initialRates: MetalRatesConfig;
  isAutoLiveInitially?: boolean;
}) {
  const router = useRouter();
  const { success, error: toastError } = useToast();

  const [gold24k, setGold24k] = useState(String(initialRates.gold24kPerGram || ""));
  const [gold22k, setGold22k] = useState(String(initialRates.gold22kPerGram || ""));
  const [gold21k, setGold21k] = useState(String(initialRates.gold21kPerGram || ""));
  const [gold20k, setGold20k] = useState(String(initialRates.gold20kPerGram || ""));
  const [gold18k, setGold18k] = useState(String(initialRates.gold18kPerGram || ""));
  const [gold14k, setGold14k] = useState(String(initialRates.gold14kPerGram || ""));
  const [silver999, setSilver999] = useState(String(initialRates.silver999PerGram || ""));
  const [silver925, setSilver925] = useState(String(initialRates.silver925PerGram || ""));
  const [autoDeriveGold, setAutoDeriveGold] = useState(true);
  const [autoDeriveSilver, setAutoDeriveSilver] = useState(true);
  const [isAutoLive, setIsAutoLive] = useState(isAutoLiveInitially);
  const [updatedAt, setUpdatedAt] = useState<string | null>(initialRates.updatedAtIso);
  const [saving, setSaving] = useState(false);
  const [fetchingLive, setFetchingLive] = useState(false);

  function handleGold24kChange(val: string) {
    setGold24k(val);
    if (!autoDeriveGold) return;
    const base = Number(val);
    if (Number.isFinite(base) && base >= 0) {
      setGold22k(String(Math.round((base * 22) / 24)));
      setGold21k(String(Math.round((base * 21) / 24)));
      setGold20k(String(Math.round((base * 20) / 24)));
      setGold18k(String(Math.round((base * 18) / 24)));
      setGold14k(String(Math.round((base * 14) / 24)));
    }
  }

  function handleSilver999Change(val: string) {
    setSilver999(val);
    if (!autoDeriveSilver) return;
    const base = Number(val);
    if (Number.isFinite(base) && base >= 0) {
      setSilver925(String(Math.round(base * 0.925)));
    }
  }

  function applyAutoDeriveAll() {
    const g24 = Number(gold24k);
    if (Number.isFinite(g24) && g24 > 0) {
      setGold22k(String(Math.round((g24 * 22) / 24)));
      setGold21k(String(Math.round((g24 * 21) / 24)));
      setGold20k(String(Math.round((g24 * 20) / 24)));
      setGold18k(String(Math.round((g24 * 18) / 24)));
      setGold14k(String(Math.round((g24 * 14) / 24)));
    }
    const s999 = Number(silver999);
    if (Number.isFinite(s999) && s999 > 0) {
      setSilver925(String(Math.round(s999 * 0.925)));
    }
    setAutoDeriveGold(true);
    setAutoDeriveSilver(true);
  }

  async function handleFetchLiveMarket() {
    setFetchingLive(true);
    try {
      const res = await fetch("/api/admin/settings/metal-rates?action=fetch-live");
      const data = await res.json();
      if (!res.ok) {
        toastError("Market Feed Unavailable", data.error || "Enter your daily bullion rate manually.");
        return;
      }
      const fetched = data.live ?? data.liveRates;
      if (fetched) {
        setGold24k(String(fetched.gold24kPerGram));
        setGold22k(String(Math.round((fetched.gold24kPerGram * 22) / 24)));
        setGold21k(String(Math.round((fetched.gold24kPerGram * 21) / 24)));
        setGold20k(String(Math.round((fetched.gold24kPerGram * 20) / 24)));
        setGold18k(String(Math.round((fetched.gold24kPerGram * 18) / 24)));
        setGold14k(String(Math.round((fetched.gold24kPerGram * 14) / 24)));
        setSilver999(String(fetched.silver999PerGram));
        setSilver925(String(Math.round(fetched.silver999PerGram * 0.925)));
        setAutoDeriveGold(true);
        setAutoDeriveSilver(true);
        success(
          "Live Bullion Spot Fetched ✨",
          `24K Gold: ${formatINR(fetched.gold24kPerGram)}/g · Silver 999: ${formatINR(fetched.silver999PerGram)}/g`
        );
      }
    } catch {
      toastError("Network Error", "Could not reach bullion feed right now.");
    } finally {
      setFetchingLive(false);
    }
  }

  async function handleResetAutoLive() {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings/metal-rates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gold24kPerGram: 0,
          gold22kPerGram: 0,
          gold21kPerGram: 0,
          gold20kPerGram: 0,
          gold18kPerGram: 0,
          gold14kPerGram: 0,
          silver999PerGram: 0,
          silver925PerGram: 0,
        }),
      });
      if (!res.ok) {
        toastError("Reset Failed", "Could not switch back to automatic live market pricing.");
        return;
      }
      setIsAutoLive(true);
      success(
        "Auto Live Market Enabled 🟢",
        "Storefront & product prices now automatically follow current global Gold & Silver spot rates every minute."
      );
      await handleFetchLiveMarket();
      router.refresh();
    } catch {
      toastError("Network Error", "Failed to enable auto-live bullion sync.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings/metal-rates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gold24kPerGram: Number(gold24k) || 0,
          gold22kPerGram: Number(gold22k) || 0,
          gold21kPerGram: Number(gold21k) || 0,
          gold20kPerGram: Number(gold20k) || 0,
          gold18kPerGram: Number(gold18k) || 0,
          gold14kPerGram: Number(gold14k) || 0,
          silver999PerGram: Number(silver999) || 0,
          silver925PerGram: Number(silver925) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toastError("Save Failed", data.error || "Could not update metal rates.");
        return;
      }
      setIsAutoLive((Number(gold24k) || 0) === 0 && (Number(silver999) || 0) === 0);
      setUpdatedAt(data.rates?.updatedAtIso ?? new Date().toISOString());
      success(
        "Fixed Bullion Rates Saved 🪙",
        "All Gold & Silver jewellery prices across catalog, cart, and billing now use your custom saved rates."
      );
      router.refresh();
    } catch {
      toastError("Network Error", "Failed to save metal rates.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSave}
      className="p-6 rounded-3xl border space-y-5 shadow-xs"
      style={{ backgroundColor: "var(--fc-surface)", borderColor: "var(--fc-border)" }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-fc-border">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
              Daily Bullion Pricing Engine (INR per Gram)
            </p>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${
                isAutoLive
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-amber-50 text-amber-900 border-amber-300"
              }`}
            >
              {isAutoLive ? "● Auto-Live Market Sync" : "● Manual Fixed Override"}
            </span>
          </div>
          <p className="text-[11px] text-dim mt-0.5">
            {isAutoLive
              ? "Currently syncing current global Gold & Silver spot rates automatically every 60s. Click Save Fixed Override only if you want to lock a custom price."
              : "Using your custom saved rates instead of automatic spot market updates. Switch back to Auto-Live anytime."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isAutoLive && (
            <button
              type="button"
              disabled={saving}
              onClick={handleResetAutoLive}
              className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold hover:bg-emerald-100 cursor-pointer disabled:opacity-50"
            >
              ↺ Enable Auto-Live Market
            </button>
          )}
          <button
            type="button"
            onClick={applyAutoDeriveAll}
            className="px-3 py-1.5 rounded-xl border border-fc-border text-[11px] font-bold hover:bg-black/5 cursor-pointer"
          >
            Auto-Derive Karats
          </button>
          <button
            type="button"
            disabled={fetchingLive}
            onClick={handleFetchLiveMarket}
            className="px-3.5 py-1.5 rounded-xl bg-amber-100 text-amber-950 border border-amber-300 text-[11px] font-extrabold hover:bg-amber-200 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {fetchingLive ? "Fetching…" : "↻ Fetch Live Spot"}
          </button>
        </div>
      </div>

      {/* Gold Karat Grid */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            🪙 Gold Rates (₹ / gram)
          </span>
          <label className="inline-flex items-center gap-1.5 text-[11px] text-dim cursor-pointer">
            <input
              type="checkbox"
              checked={autoDeriveGold}
              onChange={(e) => setAutoDeriveGold(e.target.checked)}
            />
            Auto-derive from 24K
          </label>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <RateInput label="24K (999)" value={gold24k} onChange={handleGold24kChange} highlight />
          <RateInput label="22K (916)" value={gold22k} onChange={(v) => { setAutoDeriveGold(false); setGold22k(v); }} />
          <RateInput label="21K (875)" value={gold21k} onChange={(v) => { setAutoDeriveGold(false); setGold21k(v); }} />
          <RateInput label="20K (833)" value={gold20k} onChange={(v) => { setAutoDeriveGold(false); setGold20k(v); }} />
          <RateInput label="18K (750)" value={gold18k} onChange={(v) => { setAutoDeriveGold(false); setGold18k(v); }} />
          <RateInput label="14K (585)" value={gold14k} onChange={(v) => { setAutoDeriveGold(false); setGold14k(v); }} />
        </div>
      </div>

      {/* Silver Purity Grid */}
      <div className="space-y-2.5 pt-2 border-t border-fc-border">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            ❄️ Silver Rates (₹ / gram)
          </span>
          <label className="inline-flex items-center gap-1.5 text-[11px] text-dim cursor-pointer">
            <input
              type="checkbox"
              checked={autoDeriveSilver}
              onChange={(e) => setAutoDeriveSilver(e.target.checked)}
            />
            Auto-derive 925 from 999
          </label>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <RateInput label="999 Fine Silver" value={silver999} onChange={handleSilver999Change} highlight />
          <RateInput label="925 Sterling" value={silver925} onChange={(v) => { setAutoDeriveSilver(false); setSilver925(v); }} />
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-fc-border">
        <p className="text-[11px] text-dim">
          {isAutoLive
            ? "Auto-Live Mode: prices update automatically every 60 seconds from live Gold & Silver market feeds."
            : updatedAt
            ? `Manual Override Active · Last updated: ${new Date(updatedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`
            : "Manual fixed rate override active."}
        </p>
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-xl bg-[#C59B27] hover:bg-[#B0881E] text-white text-xs font-extrabold uppercase tracking-wider shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
        >
          {saving ? "Updating Catalog Rates…" : "Save Fixed Override"}
        </button>
      </div>
    </form>
  );
}

function RateInput({
  label,
  value,
  onChange,
  highlight = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  highlight?: boolean;
}) {
  return (
    <label className="block text-[11px]">
      <span className={`font-bold uppercase tracking-wider block mb-1 ${highlight ? "text-amber-800 dark:text-amber-300" : "text-dim"}`}>
        {label}
      </span>
      <div className="relative">
        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-dim font-mono">₹</span>
        <input
          type="number"
          min="0"
          step="1"
          placeholder="0"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`w-full pl-6 pr-8 py-2 rounded-xl border text-xs font-mono font-bold outline-none focus:border-amber-500 ${
            highlight ? "border-amber-300 bg-amber-50/40 dark:bg-amber-950/20" : "border-fc-border bg-white dark:bg-neutral-900"
          }`}
        />
        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-dim">/g</span>
      </div>
    </label>
  );
}
