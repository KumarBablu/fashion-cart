"use client";

import { useState } from "react";
import InvoiceDocument from "./InvoiceDocument";
import JewelleryInvoiceDocument from "./JewelleryInvoiceDocument";
import ParcelShippingLabel from "./ParcelShippingLabel";

export default function InvoiceViewTabs({
  order,
  business,
  isAdmin = false,
  store = "garments",
}: {
  order: any;
  business: any;
  isAdmin?: boolean;
  store?: "garments" | "jewellery";
}) {
  const [activeTab, setActiveTab] = useState<"invoice" | "parcel">("invoice");
  const isJewellery = store === "jewellery";

  const InvoiceComp = isJewellery ? JewelleryInvoiceDocument : InvoiceDocument;

  // If regular customer, strictly show only their official Tax Invoice
  if (!isAdmin) {
    return <InvoiceComp order={order} business={business} />;
  }

  return (
    <div className="space-y-6">
      {/* Screen Tab Switcher for Admin Only */}
      <div className="flex items-center justify-center print:hidden">
        <div className="inline-flex p-1.5 rounded-full border border-slate-200 bg-white shadow-xs">
          <button
            onClick={() => setActiveTab("invoice")}
            className={`px-5 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === "invoice"
                ? isJewellery
                  ? "bg-[#1E232E] text-[#F2E3BF] border border-[#C5A059]/45 shadow-xs"
                  : "bg-[#0C3B2E] text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <span>📄</span> Official Tax Invoice &amp; Receipt
          </button>
          <button
            onClick={() => setActiveTab("parcel")}
            className={`px-5 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === "parcel"
                ? isJewellery
                  ? "bg-[#1E232E] text-[#F2E3BF] border border-[#C5A059]/45 shadow-xs"
                  : "bg-[#0C3B2E] text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <span>📦</span> Parcel Shipping Label (4×6 Admin Only)
          </button>
        </div>
      </div>

      {/* Render Selected View */}
      {activeTab === "invoice" ? (
        <InvoiceComp order={order} business={business} />
      ) : (
        <ParcelShippingLabel order={order} business={business} />
      )}
    </div>
  );
}
