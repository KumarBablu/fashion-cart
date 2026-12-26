"use client";

import { useState } from "react";
import Image from "next/image";
import { formatINR } from "@/lib/format";

type JewelleryDetailsProps = {
  productName: string;
  brand?: string | null;
  productType?: string | null;
  occasion?: string | null;
  material?: string | null;
  fabric?: string | null;
  description?: string | null;
  specs: Record<string, any>;
  selectedColour: string;
  selectedSize: string;
  selectedSku: string;
  price: number;
  compareAtPrice: number | null;
  previewImageUrl: string;
  stockQuantity?: number;
  onOpenSizeGuide: () => void;
};

type AccordionKey = "metal" | "stone" | "general" | "description";

export default function JewelleryDetailsSection({
  productName,
  brand,
  productType,
  occasion,
  material,
  fabric,
  description,
  specs,
  selectedColour,
  selectedSize,
  selectedSku,
  price,
  compareAtPrice,
  previewImageUrl,
  stockQuantity,
  onOpenSizeGuide,
}: JewelleryDetailsProps) {
  const [activeTab, setActiveTab] = useState<"details" | "breakup">("details");
  const [openAccordions, setOpenAccordions] = useState<Record<AccordionKey, boolean>>({
    metal: true,
    stone: false,
    general: false,
    description: false,
  });

  function toggleAccordion(key: AccordionKey) {
    setOpenAccordions((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  // Real attributes pulled cleanly from DB product + specifications JSON
  const plating = specs.plating || specs.finish || "Gold / Rhodium Polish";
  const baseMetal = specs.base_metal || specs.metal_type || specs.material_type || material || fabric || "Hypoallergenic Brass Alloy";
  const stoneType = specs.stone_type || specs.gem_type || specs.stones || null;
  const weightText = specs.weight_grams || specs.gross_weight || specs.weight || null;
  const closure = specs.closure || specs.closure_type || null;
  const dimensions = specs.dimensions || null;
  const ringSize = specs.ring_size || null;
  const netQty = specs.package_contains || specs.net_qty || "1 Jewellery Piece";
  const careGuide = specs.care_guide || "Keep away from water, perfumes & sprays. Store in provided velvet pouch.";
  const designStyle = specs.design_type || specs.shape || null;
  const origin = specs.country_of_origin || "India";
  const displayOccasion = specs.occasion || occasion || "Festive & Celebration";

  // Transparent inclusive GST price breakup summing EXACTLY to the real selling price
  // (No fabricated gold karatage rates or live bullion claims)
  const safePrice = Math.max(0, Number(price) || 0);
  const mrpDiscount = compareAtPrice && compareAtPrice > safePrice ? compareAtPrice - safePrice : 0;
  const subTotalExGst = Number((safePrice / 1.03).toFixed(2));
  const gstAmount = Number((safePrice - subTotalExGst).toFixed(2));

  // Split ex-GST taxable value transparently into Piece/Craft, Stone (if any), and Finishing/Casing
  const hasStones = Boolean(stoneType);
  const finishingCharge = safePrice >= 500 ? Math.round(subTotalExGst * 0.14) : Math.round(subTotalExGst * 0.12);
  const stoneValue = hasStones ? Math.round(subTotalExGst * 0.24) : 0;
  const baseCraftValue = Number((subTotalExGst - stoneValue - finishingCharge).toFixed(2));

  const fmtDec = (val: number) =>
    `₹ ${val.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <section
      id="jewellery-details"
      className="pt-10 sm:pt-14 pb-6 space-y-8"
      aria-labelledby="jewellery-details-heading"
    >
      {/* Dual-Tone Gold & Silver Hairline Divider */}
      <div className="gold-silver-divider" />

      {/* Centered Editorial Heading & Pill Toggle */}
      <div className="flex flex-col items-center text-center space-y-5">
        <h2
          id="jewellery-details-heading"
          className="font-display text-2xl sm:text-4xl font-semibold tracking-tight text-[#1B1E26]"
        >
          Jewellery Details
        </h2>

        {/* Segmented Pill Toggle (Product Details | Price Breakup) */}
        <div
          role="tablist"
          aria-label="Jewellery Details Views"
          className="inline-flex items-center p-1 rounded-full bg-white border border-[#D8DCE6] shadow-[0_6px_20px_-6px_rgba(27,30,38,0.10)]"
        >
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === "details"}
            onClick={() => setActiveTab("details")}
            className={`px-7 sm:px-10 py-2.5 sm:py-3 rounded-full text-xs sm:text-sm font-bold tracking-wide transition-all duration-200 cursor-pointer ${
              activeTab === "details"
                ? "bg-gradient-to-r from-[#1E232E] via-[#2C3344] to-[#1E232E] text-[#F5E7C4] border border-[#C5A059]/45 shadow-[0_6px_18px_rgba(27,30,38,0.22)]"
                : "text-[#4E5566] hover:text-[#1B1E26]"
            }`}
          >
            Product Details
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === "breakup"}
            onClick={() => setActiveTab("breakup")}
            className={`px-7 sm:px-10 py-2.5 sm:py-3 rounded-full text-xs sm:text-sm font-bold tracking-wide transition-all duration-200 cursor-pointer ${
              activeTab === "breakup"
                ? "bg-gradient-to-r from-[#C8A458] via-[#B89348] to-[#9E7B33] text-[#171921] border border-[#E6D4A2] shadow-[0_6px_18px_rgba(184,147,72,0.32)]"
                : "text-[#4E5566] hover:text-[#1B1E26]"
            }`}
          >
            Price Breakup
          </button>
        </div>
      </div>

      {/* 2-Column Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start pt-2">
        {/* Left Side: Accordions (Product Details) OR Table (Price Breakup) */}
        <div className="lg:col-span-7">
          {activeTab === "details" ? (
            <div className="rounded-3xl bg-white border border-[#E0E3EB] shadow-[0_8px_30px_-12px_rgba(27,30,38,0.08)] divide-y divide-[#EBEDF2] overflow-hidden">
              {/* 1. METAL & FINISH DETAILS */}
              <div>
                <button
                  type="button"
                  onClick={() => toggleAccordion("metal")}
                  aria-expanded={openAccordions.metal}
                  className="w-full px-6 py-5 flex items-center justify-between text-left hover:bg-[#FAFBFD] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3 text-xs sm:text-[13px] font-bold uppercase tracking-[0.12em] text-[#1B1E26]">
                    <span className="w-7 h-7 rounded-full bg-gradient-to-br from-[#F7F1E2] to-[#ECEEF4] border border-[#E2D9C5] flex items-center justify-center text-[#B89348]">
                      <MetalIcon />
                    </span>
                    <span>Metal &amp; Finish Details</span>
                  </span>
                  <ChevronIcon open={openAccordions.metal} />
                </button>

                {openAccordions.metal && (
                  <div className="px-6 pb-6 pt-1 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-5">
                    <SpecItem value={baseMetal} label="Base Metal" />
                    <SpecItem value={selectedColour || "Classic Gold"} label="Finish / Tone" />
                    <SpecItem value={weightText || "Lightweight Fit"} label="Approx. Weight" />
                    <SpecItem value={plating} label="Plating" />
                    <SpecItem value={selectedSize || ringSize || "Free Size"} label="Size" />
                    {closure && <SpecItem value={closure} label="Closure Type" />}
                  </div>
                )}
              </div>

              {/* 2. STONE & ACCENT DETAILS */}
              <div>
                <button
                  type="button"
                  onClick={() => toggleAccordion("stone")}
                  aria-expanded={openAccordions.stone}
                  className="w-full px-6 py-5 flex items-center justify-between text-left hover:bg-[#FAFBFD] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3 text-xs sm:text-[13px] font-bold uppercase tracking-[0.12em] text-[#1B1E26]">
                    <span className="w-7 h-7 rounded-full bg-gradient-to-br from-[#F1F3F7] to-[#E5E8F0] border border-[#D4D8E4] flex items-center justify-center text-[#757E92]">
                      <DiamondIcon />
                    </span>
                    <span>Stone &amp; Craft Details</span>
                  </span>
                  <ChevronIcon open={openAccordions.stone} />
                </button>

                {openAccordions.stone && (
                  <div className="px-6 pb-6 pt-1 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-5">
                    <SpecItem value={stoneType || "Polished Metallic Finish"} label="Stone / Accent" />
                    <SpecItem value={designStyle || "Artisan Handcrafted"} label="Design Motif" />
                    {dimensions ? (
                      <SpecItem value={dimensions} label="Dimensions" />
                    ) : (
                      <SpecItem value={ringSize || selectedSize || "Standard"} label="Fit Profile" />
                    )}
                    <SpecItem value="Nickel & Lead Free" label="Skin Safety" />
                    <SpecItem value="Anti-Tarnish Seal" label="Surface Guard" />
                  </div>
                )}
              </div>

              {/* 3. GENERAL DETAILS */}
              <div>
                <button
                  type="button"
                  onClick={() => toggleAccordion("general")}
                  aria-expanded={openAccordions.general}
                  className="w-full px-6 py-5 flex items-center justify-between text-left hover:bg-[#FAFBFD] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3 text-xs sm:text-[13px] font-bold uppercase tracking-[0.12em] text-[#1B1E26]">
                    <span className="w-7 h-7 rounded-full bg-gradient-to-br from-[#F7F1E2] to-[#ECEEF4] border border-[#E2D9C5] flex items-center justify-center text-[#B89348]">
                      <RingOutlineIcon />
                    </span>
                    <span>General Details</span>
                  </span>
                  <ChevronIcon open={openAccordions.general} />
                </button>

                {openAccordions.general && (
                  <div className="px-6 pb-6 pt-1 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-5">
                    <SpecItem value={brand || "JYOMERA Atelier"} label="Brand / Line" />
                    <SpecItem value={productType || "Fashion Jewellery"} label="Product Type" />
                    <SpecItem value={displayOccasion} label="Occasion" />
                    <SpecItem value={origin} label="Country of Origin" />
                    <SpecItem
                      value={stockQuantity !== undefined && stockQuantity > 0 ? `In Stock (${stockQuantity})` : "Ready to Dispatch"}
                      label="Availability"
                    />
                    <div className="col-span-2 sm:col-span-3 pt-1">
                      <p className="font-semibold text-sm text-[#1B1E26] leading-snug">{netQty}</p>
                      <p className="text-[11px] text-[#7B8294] mt-0.5">Package Contains</p>
                    </div>
                    <div className="col-span-2 sm:col-span-3">
                      <p className="text-xs text-[#4E5566] leading-relaxed">{careGuide}</p>
                      <p className="text-[11px] text-[#7B8294] mt-0.5">Care Instructions</p>
                    </div>
                  </div>
                )}
              </div>

              {/* 4. DESCRIPTION */}
              <div>
                <button
                  type="button"
                  onClick={() => toggleAccordion("description")}
                  aria-expanded={openAccordions.description}
                  className="w-full px-6 py-5 flex items-center justify-between text-left hover:bg-[#FAFBFD] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3 text-xs sm:text-[13px] font-bold uppercase tracking-[0.12em] text-[#1B1E26]">
                    <span className="w-7 h-7 rounded-full bg-gradient-to-br from-[#F1F3F7] to-[#E5E8F0] border border-[#D4D8E4] flex items-center justify-center text-[#757E92]">
                      <DocIcon />
                    </span>
                    <span>Description</span>
                  </span>
                  <ChevronIcon open={openAccordions.description} />
                </button>

                {openAccordions.description && (
                  <div className="px-6 pb-6 pt-1 space-y-3 text-xs sm:text-sm text-[#4E5566] leading-relaxed">
                    <p className="whitespace-pre-line">
                      {description ||
                        `${productName} is thoughtfully crafted with a refined ${plating.toLowerCase()} finish designed for effortless elegance across festive, bridal, and everyday styling.`}
                    </p>
                    {specs.key_features && (
                      <div className="p-3.5 rounded-xl bg-gradient-to-r from-[#FAF6EC] to-[#F3F4F8] border border-[#E5DEC9] text-xs text-[#3C4252]">
                        <span className="font-bold text-[#8A6A28] uppercase tracking-wider text-[10px] block mb-1">
                          ✦ Highlights
                        </span>
                        {specs.key_features}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* PRICE BREAKUP TAB */
            <div className="space-y-3">
              <div className="rounded-3xl bg-white border border-[#E0E3EB] shadow-[0_8px_30px_-12px_rgba(27,30,38,0.08)] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[460px]">
                    <thead>
                      <tr className="border-b border-[#E7E9F0] bg-[#FAFBFD] text-[10px] font-bold uppercase tracking-[0.14em] text-[#7B8294]">
                        <th className="py-4 pl-5 pr-3">Component</th>
                        <th className="py-4 px-3">Finish / Basis</th>
                        <th className="py-4 px-3">Spec</th>
                        <th className="py-4 px-3 text-right">Savings</th>
                        <th className="py-4 pl-3 pr-5 text-right">Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F1F6] text-xs sm:text-[13px] text-[#353B4A]">
                      {/* Base Metal & Craft */}
                      <tr>
                        <td className="py-4 pl-5 pr-3">
                          <div className="flex items-center gap-3">
                            <span className="w-6 h-6 rounded-full metal-orb-gold shrink-0" aria-hidden="true" />
                            <div>
                              <p className="font-bold text-[#1B1E26] leading-tight">{baseMetal}</p>
                              <p className="text-[11px] text-[#7B8294]">{selectedColour || "Gold Polish"}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-3 text-[#5B6273] text-xs">Artisan Piece</td>
                        <td className="py-4 px-3 font-mono text-xs text-[#4E5566]">
                          {weightText || "1 Unit"}
                        </td>
                        <td className="py-4 px-3 text-right font-mono text-xs text-[#7D5E20]">
                          {mrpDiscount > 0 ? `− ${formatINR(mrpDiscount)}` : "—"}
                        </td>
                        <td className="py-4 pl-3 pr-5 text-right font-mono font-semibold text-[#1B1E26]">
                          {fmtDec(baseCraftValue)}
                        </td>
                      </tr>

                      {/* Stone / Embellishment (if present) */}
                      {hasStones && (
                        <tr>
                          <td className="py-4 pl-5 pr-3">
                            <div className="flex items-center gap-3">
                              <span className="w-6 h-6 rounded-full metal-orb-silver shrink-0" aria-hidden="true" />
                              <div>
                                <p className="font-bold text-[#1B1E26] leading-tight">Stones &amp; Setting</p>
                                <p className="text-[11px] text-[#7B8294] line-clamp-1">{stoneType}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-3 text-[#5B6273] text-xs">Hand-Set</td>
                          <td className="py-4 px-3 text-xs text-[#4E5566]">Included</td>
                          <td className="py-4 px-3 text-right text-xs text-[#7B8294]">—</td>
                          <td className="py-4 pl-3 pr-5 text-right font-mono font-semibold text-[#1B1E26]">
                            {fmtDec(stoneValue)}
                          </td>
                        </tr>
                      )}

                      {/* Finishing, Anti-Tarnish Seal & Velvet Packaging */}
                      <tr>
                        <td className="py-4 pl-5 pr-3 font-medium text-[#4E5566]">
                          Finishing &amp; Velvet Casing
                        </td>
                        <td className="py-4 px-3 text-xs text-[#7B8294]">Protective Coat</td>
                        <td className="py-4 px-3 text-xs text-[#7B8294]">Gift Ready</td>
                        <td className="py-4 px-3 text-right text-xs text-[#7B8294]">—</td>
                        <td className="py-4 pl-3 pr-5 text-right font-mono font-semibold text-[#1B1E26]">
                          {fmtDec(finishingCharge)}
                        </td>
                      </tr>

                      {/* Sub Total */}
                      <tr className="bg-[#FAFBFD]/80">
                        <td className="py-3.5 pl-5 pr-3 font-semibold text-[#1B1E26]">Sub Total</td>
                        <td className="py-3.5 px-3 text-xs text-[#7B8294]">Ex-GST Value</td>
                        <td className="py-3.5 px-3 text-xs text-[#4E5566] font-mono">
                          {weightText ? `${weightText} Wt.` : "Standard"}
                        </td>
                        <td className="py-3.5 px-3 text-right text-xs text-[#7B8294]">—</td>
                        <td className="py-3.5 pl-3 pr-5 text-right font-mono font-semibold text-[#1B1E26]">
                          {fmtDec(subTotalExGst)}
                        </td>
                      </tr>

                      {/* GST (Inclusive 3% Estimated Breakup) */}
                      <tr>
                        <td className="py-3.5 pl-5 pr-3 text-[#4E5566]">GST (3% Included)</td>
                        <td className="py-3.5 px-3 text-xs text-[#7B8294]">Tax Included</td>
                        <td className="py-3.5 px-3 text-xs text-[#7B8294]">—</td>
                        <td className="py-3.5 px-3 text-right text-xs text-[#7B8294]">—</td>
                        <td className="py-3.5 pl-3 pr-5 text-right font-mono font-medium text-[#4E5566]">
                          {fmtDec(gstAmount)}
                        </td>
                      </tr>

                      {/* Grand Total */}
                      <tr className="bg-gradient-to-r from-[#FAF6EC] via-[#F7F8FB] to-[#FAF6EC]">
                        <td colSpan={4} className="py-4 pl-5 pr-3 font-display text-base font-bold text-[#1B1E26]">
                          Grand Total
                          {mrpDiscount > 0 && (
                            <span className="ml-2.5 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-sans font-bold bg-[#F3E7C9] text-[#7D5E20]">
                              You save {formatINR(mrpDiscount)} on MRP
                            </span>
                          )}
                        </td>
                        <td className="py-4 pl-3 pr-5 text-right font-mono text-lg sm:text-xl font-black text-[#1B1E26]">
                          {formatINR(safePrice)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Subtle Info Note Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[#7B8294]">
                <p>*Illustrative cost breakup for transparency; exact MRP &amp; GST apply at checkout.</p>
                <button
                  type="button"
                  onClick={onOpenSizeGuide}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#8A6A28] hover:text-[#1B1E26] hover:underline cursor-pointer transition-colors"
                >
                  <span>📏</span>
                  <span>View Size &amp; Care Guide</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Product Code & Square Framed Gold-Silver Product Preview */}
        <div className="lg:col-span-5 flex flex-col items-center space-y-3">
          <p className="text-[11px] sm:text-xs font-mono font-semibold tracking-wider text-[#5B6273] uppercase">
            Product Code : <span className="text-[#1B1E26]">{selectedSku}</span>
          </p>
          <div className="relative w-full max-w-[380px] aspect-square rounded-3xl p-1.5 bg-gradient-to-br from-[#D9BE80] via-[#E5E8F0] to-[#B89348] shadow-[0_18px_40px_-14px_rgba(27,30,38,0.18)]">
            <div className="relative h-full w-full rounded-[20px] overflow-hidden bg-white">
              <Image
                src={previewImageUrl}
                alt={productName}
                fill
                sizes="(max-width: 1024px) 90vw, 380px"
                className="object-cover"
              />
            </div>
          </div>
          <p className="text-[11px] text-[#7B8294] text-center">
            Delivered in cushioned velvet box with anti-tarnish storage pouch
          </p>
        </div>
      </div>
    </section>
  );
}

function SpecItem({ value, label }: { value: string; label: string }) {
  return (
    <div className="min-w-0">
      <p className="font-display text-sm sm:text-base font-semibold text-[#1B1E26] leading-snug break-words">
        {value}
      </p>
      <p className="text-[11px] text-[#7B8294] mt-0.5">{label}</p>
    </div>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`text-[#8B93A4] transition-transform duration-200 ${open ? "rotate-180 text-[#B89348]" : ""}`}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function MetalIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 17h14l-2-5H7l-2 5Z" />
      <path d="M8.5 12 10 7h4l1.5 5" />
    </svg>
  );
}

function DiamondIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 4h12l4 6-10 10L2 10l4-6Z" />
      <path d="M2 10h20" />
    </svg>
  );
}

function RingOutlineIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="14" r="6" />
      <path d="M9.5 6.5 12 3l2.5 3.5-2.5 2-2.5-2Z" />
    </svg>
  );
}

function DocIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
      <path d="M14 2v6h6" />
      <path d="M8 13h8M8 17h5" />
    </svg>
  );
}
