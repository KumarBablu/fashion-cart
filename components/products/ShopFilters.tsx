"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { formatINR } from "@/lib/format";

type Category = { id: string; name: string; slug: string; parentId: string | null };

const GARMENT_COLOR_SWATCHES: { label: string; query: string; bg: string; border?: string }[] = [
  { label: "Noir Black", query: "Black", bg: "#141416" },
  { label: "Silk Ivory", query: "White", bg: "#FAF8F5", border: "#D1D5DB" },
  { label: "Navy Blue", query: "Blue", bg: "#1E3A8A" },
  { label: "Royal Maroon", query: "Maroon", bg: "#881337" },
  { label: "Crimson Red", query: "Red", bg: "#DC2626" },
  { label: "Emerald Green", query: "Green", bg: "#047857" },
  { label: "Champagne Gold", query: "Gold", bg: "#C59B27" },
  { label: "Rose Pink", query: "Rose", bg: "#E11D48" },
  { label: "Beige Sand", query: "Beige", bg: "#D4C5B9" },
  { label: "Plum Purple", query: "Plum", bg: "#6B21A8" },
  { label: "Teal Green", query: "Teal", bg: "#0D9488" },
  { label: "Multicolour", query: "Multi", bg: "linear-gradient(135deg, #EF4444, #F59E0B, #10B981, #3B82F6)" },
];

const JEWELLERY_COLOR_SWATCHES: { label: string; query: string; bg: string; border?: string }[] = [
  { label: "24K Micro Gold", query: "Gold", bg: "#D4AF37" },
  { label: "Antique Matte", query: "Antique Gold", bg: "#B8860B" },
  { label: "Silver / Rhodium", query: "Silver", bg: "#E5E7EB", border: "#9CA3AF" },
  { label: "Rose Gold", query: "Rose Gold", bg: "#E0A899" },
  { label: "Kundan Pearl", query: "White", bg: "#FAF8F5", border: "#D1D5DB" },
  { label: "Ruby Red", query: "Ruby", bg: "#9F1239" },
  { label: "Emerald Green", query: "Emerald", bg: "#065F46" },
  { label: "Meenakari Multi", query: "Multi", bg: "linear-gradient(135deg, #EF4444, #F59E0B, #10B981, #3B82F6)" },
  { label: "Black Oxidised", query: "Black", bg: "#1F2937" },
];

const STANDARD_GARMENT_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "Free Size"];
const WAIST_SIZES = ["28", "30", "32", "34", "36", "38"];
const KIDS_SIZES = ["2-3 Y", "3-4 Y", "4-5 Y", "5-6 Y", "6-7 Y", "7-8 Y", "8-9 Y", "9-10 Y"];

const BANGLE_SIZES = ["2.4 (Small)", "2.6 (Medium)", "2.8 (Large)", "Openable / Free Size"];
const RING_SIZES = ["Adjustable Band", "Size 12", "Size 14", "Size 16", "Size 18", "Size 20"];
const NECKLACE_SIZES = ["One Size", "Adjustable Dori"];

const GARMENT_PRICE_TIERS = [
  { label: "Under ₹999", min: null, max: 999 },
  { label: "₹1,000 – ₹1,999", min: 1000, max: 1999 },
  { label: "₹2,000 – ₹2,999", min: 2000, max: 2999 },
  { label: "₹3,000 – ₹4,999", min: 3000, max: 4999 },
  { label: "₹5,000 & Above", min: 5000, max: null },
];

const JEWELLERY_PRICE_TIERS = [
  { label: "Under ₹499", min: null, max: 499 },
  { label: "₹500 – ₹999", min: 500, max: 999 },
  { label: "₹1,000 – ₹1,999", min: 1000, max: 1999 },
  { label: "₹2,000 – ₹3,499", min: 2000, max: 3499 },
  { label: "₹3,500 & Above", min: 3500, max: null },
];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest Drops" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "discount", label: "Biggest Discounts" },
];

type DropdownKey = "category" | "price" | "colour" | "size" | "sort" | null;
type ModalTab = "category" | "price" | "colour" | "size" | "offers";

export default function ShopFilters({
  categories,
  sizes: _sizes,
  colours: _colours,
  currentSort = "newest",
}: {
  categories: Category[];
  sizes: string[];
  colours: string[];
  totalProducts?: number;
  currentSort?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const barRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [openDropdown, setOpenDropdown] = useState<DropdownKey>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<ModalTab>("category");

  const isJewellery = pathname.startsWith("/jewellery") || searchParams?.get("store") === "jewellery";

  const [garmentSizeTab, setGarmentSizeTab] = useState<"standard" | "waist" | "kids">("standard");
  const [jewellerySizeTab, setJewellerySizeTab] = useState<"bangles" | "rings" | "all">("bangles");

  const [customMin, setCustomMin] = useState(searchParams.get("minPrice") || "");
  const [customMax, setCustomMax] = useState(searchParams.get("maxPrice") || "");

  useEffect(() => {
    setCustomMin(searchParams.get("minPrice") || "");
    setCustomMax(searchParams.get("maxPrice") || "");
  }, [searchParams]);

  useEffect(() => {
    if (!openDropdown) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenDropdown(null);
    }
    function handlePointerDown(e: PointerEvent) {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [openDropdown]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (modalOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [modalOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  function updateParam(key: string, value: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (value === null || value === "") params.delete(key);
    else params.set(key, value);
    if (key === "category") {
      params.delete("subcategory");
    }
    params.delete("page");
    router.push(`${pathname}?${params.toString()}`);
  }

  function updatePriceTier(min: number | null, max: number | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (min === null) params.delete("minPrice");
    else params.set("minPrice", min.toString());

    if (max === null) params.delete("maxPrice");
    else params.set("maxPrice", max.toString());

    params.delete("page");
    router.push(`${pathname}?${params.toString()}`);
  }

  function applyCustomPrice(e: React.FormEvent) {
    e.preventDefault();
    updatePriceTier(customMin ? Number(customMin) : null, customMax ? Number(customMax) : null);
    setOpenDropdown(null);
  }

  function clearAllFilters() {
    setOpenDropdown(null);
    const params = new URLSearchParams();
    if (isJewellery) params.set("store", "jewellery");
    const q = searchParams.get("q");
    if (q) params.set("q", q);
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  function handleFilterTrigger(key: Exclude<DropdownKey, null>) {
    if (typeof window !== "undefined" && window.innerWidth < 768 && key !== "sort") {
      setModalTab(key);
      setModalOpen(true);
      setOpenDropdown(null);
      return;
    }
    setOpenDropdown((prev) => (prev === key ? null : key));
  }

  const topLevel = categories.filter((c) => !c.parentId);
  const activeCategory = searchParams.get("subcategory") ?? searchParams.get("category");
  const activeSize = searchParams.get("size");
  const activeColour = searchParams.get("colour");
  const activeMinPrice = searchParams.get("minPrice");
  const activeMaxPrice = searchParams.get("maxPrice");
  const inStock = searchParams.get("inStock") === "true";
  const onSale = searchParams.get("onSale") === "true";

  const activeFilterCount = [
    activeCategory,
    activeSize,
    activeColour,
    activeMinPrice || activeMaxPrice,
    inStock,
    onSale,
  ].filter(Boolean).length;

  const hasActiveFilters = activeFilterCount > 0;
  const activeCategoryObj = categories.find((c) => c.slug === activeCategory);
  const activeParentCategory = activeCategoryObj?.parentId
    ? categories.find((c) => c.id === activeCategoryObj.parentId)
    : activeCategoryObj;
  const subCategoriesForActive = activeParentCategory
    ? categories.filter((c) => c.parentId === activeParentCategory.id)
    : [];

  const colorSwatches = isJewellery ? JEWELLERY_COLOR_SWATCHES : GARMENT_COLOR_SWATCHES;
  const priceTiers = isJewellery ? JEWELLERY_PRICE_TIERS : GARMENT_PRICE_TIERS;
  const currentSortObj = SORT_OPTIONS.find((s) => s.value === currentSort) || SORT_OPTIONS[0];

  const priceSummaryLabel =
    activeMinPrice || activeMaxPrice
      ? `${activeMinPrice ? formatINR(Number(activeMinPrice)) : "₹0"} – ${activeMaxPrice ? formatINR(Number(activeMaxPrice)) : "Up"}`
      : "Price";

  return (
    <section ref={barRef} aria-label="Product Filters and Sorting" className="w-full space-y-3.5">
      {/* 1. CLEAN EDITORIAL DEPARTMENT TABS */}
      <div className="flex items-center gap-6 overflow-x-auto no-scrollbar border-b border-[#E7DFD5]">
        <button
          type="button"
          onClick={() => updateParam("category", null)}
          className={`shrink-0 pb-3 text-xs tracking-wide uppercase transition-all border-b-2 cursor-pointer ${
            !activeCategory
              ? "border-[#141416] text-[#141416] font-extrabold"
              : "border-transparent text-[#787C87] hover:text-[#141416] font-semibold"
          }`}
        >
          {isJewellery ? "All Jewellery" : "All Apparel"}
        </button>

        {topLevel.map((cat) => {
          const isCatOrChildActive =
            activeCategory === cat.slug || activeParentCategory?.id === cat.id;

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => updateParam("category", activeCategory === cat.slug ? null : cat.slug)}
              className={`shrink-0 pb-3 text-xs tracking-wide uppercase transition-all border-b-2 cursor-pointer ${
                isCatOrChildActive
                  ? "border-[#C59B27] text-[#141416] font-extrabold"
                  : "border-transparent text-[#787C87] hover:text-[#141416] font-semibold"
              }`}
            >
              {cat.name}
            </button>
          );
        })}

        {/* Subcategory pills inline when a department is selected */}
        {subCategoriesForActive.length > 0 && (
          <div className="flex items-center gap-2 pb-2.5 pl-2 border-l border-[#E7DFD5]">
            {subCategoriesForActive.map((sub) => {
              const isSubActive = activeCategory === sub.slug;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() =>
                    updateParam("category", isSubActive ? activeParentCategory?.slug || null : sub.slug)
                  }
                  className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-semibold transition-all border cursor-pointer ${
                    isSubActive
                      ? "bg-[#141416] text-white border-[#141416]"
                      : "bg-white text-[#5A5E69] border-[#E7DFD5] hover:border-[#141416] hover:text-[#141416]"
                  }`}
                >
                  {sub.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. SLEEK HORIZONTAL FILTER & SORT TOOLBAR */}
      <div className="relative flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Clean Minimal Filter Triggers */}
        <div className="flex items-center gap-2 overflow-x-auto md:overflow-visible no-scrollbar flex-1 min-w-0 py-0.5">
          {/* All Filters Trigger */}
          <button
            type="button"
            onClick={() => {
              setOpenDropdown(null);
              setModalOpen(true);
            }}
            className={`shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer ${
              hasActiveFilters
                ? "bg-[#141416] text-white border-[#141416] shadow-xs"
                : "bg-white text-[#141416] border-[#D9D0C5] hover:border-[#141416]"
            }`}
          >
            <SlidersIcon />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="h-4 min-w-4 px-1 rounded-full bg-[#C59B27] text-white text-[10px] font-black flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Category Dropdown */}
          <div className="relative shrink-0">
            <button
              type="button"
              aria-expanded={openDropdown === "category"}
              onClick={() => handleFilterTrigger("category")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                activeCategory || openDropdown === "category"
                  ? "bg-[#FBF4E2] text-[#8E6C0C] border-[#C59B27] font-bold"
                  : "bg-white text-[#141416] border-[#E7DFD5] hover:border-[#141416]"
              }`}
            >
              <span>{activeCategoryObj ? activeCategoryObj.name : "Category"}</span>
              <ChevronDownIcon rotated={openDropdown === "category"} />
            </button>

            {openDropdown === "category" && (
              <div className="hidden md:block absolute left-0 top-[calc(100%+8px)] z-50 w-72 rounded-2xl border border-[#E7DFD5] bg-white p-4 shadow-[0_16px_40px_-8px_rgba(20,20,22,0.14)] space-y-2.5 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-2 border-b border-[#E7DFD5]">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#787C87]">
                    {isJewellery ? "Jewellery Categories" : "Apparel Categories"}
                  </span>
                  {activeCategory && (
                    <button
                      type="button"
                      onClick={() => {
                        updateParam("category", null);
                        setOpenDropdown(null);
                      }}
                      className="text-[11px] font-bold text-[#C59B27] hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
                  {topLevel.map((cat) => {
                    const children = categories.filter((s) => s.parentId === cat.id);
                    const isActive = activeCategory === cat.slug;
                    return (
                      <div key={cat.id} className="space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            updateParam("category", isActive ? null : cat.slug);
                            setOpenDropdown(null);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between cursor-pointer transition-colors ${
                            isActive
                              ? "bg-[#141416] text-white"
                              : "hover:bg-[#FAF8F5] text-[#141416]"
                          }`}
                        >
                          <span>{cat.name}</span>
                          {isActive && <CheckIcon />}
                        </button>
                        {children.length > 0 && (
                          <div className="pl-3 flex flex-wrap gap-1.5 py-0.5">
                            {children.map((sub) => {
                              const isSub = activeCategory === sub.slug;
                              return (
                                <button
                                  key={sub.id}
                                  type="button"
                                  onClick={() => {
                                    updateParam("category", isSub ? null : sub.slug);
                                    setOpenDropdown(null);
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                                    isSub
                                      ? "bg-[#C59B27] text-white border-[#C59B27]"
                                      : "bg-[#FAF8F5] text-[#5A5E69] border-[#E7DFD5] hover:border-[#141416]"
                                  }`}
                                >
                                  {sub.name}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Price Dropdown */}
          <div className="relative shrink-0">
            <button
              type="button"
              aria-expanded={openDropdown === "price"}
              onClick={() => handleFilterTrigger("price")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                activeMinPrice || activeMaxPrice || openDropdown === "price"
                  ? "bg-[#FBF4E2] text-[#8E6C0C] border-[#C59B27] font-bold"
                  : "bg-white text-[#141416] border-[#E7DFD5] hover:border-[#141416]"
              }`}
            >
              <span>{priceSummaryLabel}</span>
              <ChevronDownIcon rotated={openDropdown === "price"} />
            </button>

            {openDropdown === "price" && (
              <div className="hidden md:block absolute left-0 top-[calc(100%+8px)] z-50 w-72 rounded-2xl border border-[#E7DFD5] bg-white p-4 shadow-[0_16px_40px_-8px_rgba(20,20,22,0.14)] space-y-3 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-2 border-b border-[#E7DFD5]">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#787C87]">
                    Price Range
                  </span>
                  {(activeMinPrice || activeMaxPrice) && (
                    <button
                      type="button"
                      onClick={() => {
                        updatePriceTier(null, null);
                        setOpenDropdown(null);
                      }}
                      className="text-[11px] font-bold text-[#C59B27] hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>

                <div className="space-y-1.5">
                  {priceTiers.map((tier) => {
                    const isSelected =
                      (tier.min === null ? !activeMinPrice : activeMinPrice === tier.min.toString()) &&
                      (tier.max === null ? !activeMaxPrice : activeMaxPrice === tier.max.toString());
                    return (
                      <button
                        key={tier.label}
                        type="button"
                        onClick={() => {
                          updatePriceTier(isSelected ? null : tier.min, isSelected ? null : tier.max);
                          setOpenDropdown(null);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between border cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-[#141416] text-white border-[#141416] font-bold"
                            : "bg-[#FAF8F5]/70 text-[#4B4E56] border-[#E7DFD5] hover:border-[#141416]"
                        }`}
                      >
                        <span>{tier.label}</span>
                        {isSelected && <CheckIcon />}
                      </button>
                    );
                  })}
                </div>

                <form onSubmit={applyCustomPrice} className="pt-2 border-t border-[#E7DFD5] space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      placeholder="Min ₹"
                      aria-label="Minimum price"
                      value={customMin}
                      onChange={(e) => setCustomMin(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-[#E7DFD5] text-xs bg-[#FAF8F5] focus:bg-white outline-none focus:border-[#141416]"
                    />
                    <input
                      type="number"
                      placeholder="Max ₹"
                      aria-label="Maximum price"
                      value={customMax}
                      onChange={(e) => setCustomMax(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-[#E7DFD5] text-xs bg-[#FAF8F5] focus:bg-white outline-none focus:border-[#141416]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2 rounded-full bg-[#141416] hover:bg-[#C59B27] text-white text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
                  >
                    Apply Price
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Colour Dropdown */}
          <div className="relative shrink-0">
            <button
              type="button"
              aria-expanded={openDropdown === "colour"}
              onClick={() => handleFilterTrigger("colour")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                activeColour || openDropdown === "colour"
                  ? "bg-[#FBF4E2] text-[#8E6C0C] border-[#C59B27] font-bold"
                  : "bg-white text-[#141416] border-[#E7DFD5] hover:border-[#141416]"
              }`}
            >
              {activeColour && (
                <span
                  className="w-2.5 h-2.5 rounded-full border border-black/20"
                  style={{
                    background:
                      colorSwatches.find((c) => c.query === activeColour)?.bg || "#C59B27",
                  }}
                />
              )}
              <span>{activeColour ? activeColour : "Colour"}</span>
              <ChevronDownIcon rotated={openDropdown === "colour"} />
            </button>

            {openDropdown === "colour" && (
              <div className="hidden md:block absolute left-0 top-[calc(100%+8px)] z-50 w-80 rounded-2xl border border-[#E7DFD5] bg-white p-4 shadow-[0_16px_40px_-8px_rgba(20,20,22,0.14)] space-y-3 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-2 border-b border-[#E7DFD5]">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#787C87]">
                    {isJewellery ? "Plating & Tone" : "Colour Palette"}
                  </span>
                  {activeColour && (
                    <button
                      type="button"
                      onClick={() => {
                        updateParam("colour", null);
                        setOpenDropdown(null);
                      }}
                      className="text-[11px] font-bold text-[#C59B27] hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {colorSwatches.map((swatch) => {
                    const isSelected = activeColour === swatch.query;
                    return (
                      <button
                        key={swatch.label}
                        type="button"
                        onClick={() => {
                          updateParam("colour", isSelected ? null : swatch.query);
                          setOpenDropdown(null);
                        }}
                        className={`flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer text-left transition-colors ${
                          isSelected
                            ? "bg-[#141416] text-white border-[#141416] font-bold"
                            : "bg-[#FAF8F5]/70 text-[#141416] border-[#E7DFD5] hover:border-[#141416]"
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0"
                          style={{
                            background: swatch.bg,
                            border: swatch.border
                              ? `1px solid ${swatch.border}`
                              : "1px solid rgba(0,0,0,0.15)",
                          }}
                        />
                        <span className="truncate text-[11px]">{swatch.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Size Dropdown */}
          <div className="relative shrink-0">
            <button
              type="button"
              aria-expanded={openDropdown === "size"}
              onClick={() => handleFilterTrigger("size")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                activeSize || openDropdown === "size"
                  ? "bg-[#FBF4E2] text-[#8E6C0C] border-[#C59B27] font-bold"
                  : "bg-white text-[#141416] border-[#E7DFD5] hover:border-[#141416]"
              }`}
            >
              <span>{activeSize ? `Size: ${activeSize}` : "Size"}</span>
              <ChevronDownIcon rotated={openDropdown === "size"} />
            </button>

            {openDropdown === "size" && (
              <div className="hidden md:block absolute left-0 top-[calc(100%+8px)] z-50 w-72 rounded-2xl border border-[#E7DFD5] bg-white p-4 shadow-[0_16px_40px_-8px_rgba(20,20,22,0.14)] space-y-3 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-2 border-b border-[#E7DFD5]">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#787C87]">
                    {isJewellery ? "Jewellery Size" : "Select Size"}
                  </span>
                  {activeSize && (
                    <button
                      type="button"
                      onClick={() => {
                        updateParam("size", null);
                        setOpenDropdown(null);
                      }}
                      className="text-[11px] font-bold text-[#C59B27] hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>

                {isJewellery ? (
                  <>
                    <div className="flex p-1 rounded-xl bg-[#FAF8F5] border border-[#E7DFD5] text-[10px] font-bold">
                      {(["bangles", "rings", "all"] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setJewellerySizeTab(t)}
                          className={`flex-1 py-1.5 rounded-lg capitalize cursor-pointer ${
                            jewellerySizeTab === t ? "bg-[#141416] text-white" : "text-[#787C87]"
                          }`}
                        >
                          {t === "all" ? "Necklaces" : t}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(jewellerySizeTab === "bangles"
                        ? BANGLE_SIZES
                        : jewellerySizeTab === "rings"
                        ? RING_SIZES
                        : NECKLACE_SIZES
                      ).map((sz) => {
                        const queryVal = sz.split(" ")[0];
                        const isSelected = activeSize === queryVal || activeSize === sz;
                        return (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => {
                              updateParam("size", isSelected ? null : queryVal);
                              setOpenDropdown(null);
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                              isSelected
                                ? "bg-[#C59B27] text-white border-[#C59B27]"
                                : "bg-[#FAF8F5] text-[#141416] border-[#E7DFD5] hover:border-[#141416]"
                            }`}
                          >
                            {sz}
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex p-1 rounded-xl bg-[#FAF8F5] border border-[#E7DFD5] text-[10px] font-bold">
                      {(["standard", "waist", "kids"] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setGarmentSizeTab(t)}
                          className={`flex-1 py-1.5 rounded-lg capitalize cursor-pointer ${
                            garmentSizeTab === t ? "bg-[#141416] text-white" : "text-[#787C87]"
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(garmentSizeTab === "standard"
                        ? STANDARD_GARMENT_SIZES
                        : garmentSizeTab === "waist"
                        ? WAIST_SIZES
                        : KIDS_SIZES
                      ).map((sz) => {
                        const isSelected = activeSize === sz;
                        return (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => {
                              updateParam("size", isSelected ? null : sz);
                              setOpenDropdown(null);
                            }}
                            className={`min-w-10 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                              isSelected
                                ? "bg-[#141416] text-white border-[#141416]"
                                : "bg-[#FAF8F5] text-[#141416] border-[#E7DFD5] hover:border-[#141416]"
                            }`}
                          >
                            {sz}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* 1-Click Quick Toggle Pills */}
          <button
            type="button"
            aria-pressed={onSale}
            onClick={() => updateParam("onSale", onSale ? null : "true")}
            className={`shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
              onSale
                ? "bg-[#C59B27] text-white border-[#C59B27] font-bold shadow-2xs"
                : "bg-white text-[#141416] border-[#E7DFD5] hover:border-[#C59B27]"
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${onSale ? "bg-white" : "bg-[#C59B27]"}`} />
            <span>On Sale</span>
          </button>

          <button
            type="button"
            aria-pressed={inStock}
            onClick={() => updateParam("inStock", inStock ? null : "true")}
            className={`shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
              inStock
                ? "bg-emerald-700 text-white border-emerald-700 font-bold shadow-2xs"
                : "bg-white text-[#141416] border-[#E7DFD5] hover:border-emerald-700"
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${inStock ? "bg-white" : "bg-emerald-600"}`} />
            <span>In Stock</span>
          </button>
        </div>

        {/* Right: Clean Sort Dropdown (No Product Count Clutter) */}
        <div className="relative shrink-0 ml-auto">
          <button
            type="button"
            aria-expanded={openDropdown === "sort"}
            onClick={() => setOpenDropdown((prev) => (prev === "sort" ? null : "sort"))}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#D9D0C5] bg-white hover:border-[#141416] text-xs font-semibold text-[#141416] cursor-pointer transition-colors"
          >
            <SortIcon />
            <span className="text-[#787C87]">Sort:</span>
            <span className="font-bold">{currentSortObj.label}</span>
            <ChevronDownIcon rotated={openDropdown === "sort"} />
          </button>

          {openDropdown === "sort" && (
            <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-52 rounded-2xl border border-[#E7DFD5] bg-white p-2 shadow-[0_16px_40px_-8px_rgba(20,20,22,0.14)] space-y-1 animate-in fade-in zoom-in-95 duration-150">
              {SORT_OPTIONS.map((opt) => {
                const isSel = currentSort === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      updateParam("sort", opt.value === "newest" ? null : opt.value);
                      setOpenDropdown(null);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                      isSel
                        ? "bg-[#141416] text-white font-bold"
                        : "text-[#141416] hover:bg-[#FAF8F5]"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {isSel && <CheckIcon />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 3. ACTIVE REFINEMENTS CHIP STRIP */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2">
          {activeCategoryObj && (
            <button
              type="button"
              onClick={() => updateParam("category", null)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-white text-[#141416] border border-[#E7DFD5] hover:border-[#141416] cursor-pointer"
            >
              <span>{activeCategoryObj.name}</span>
              <span className="text-[#787C87] hover:text-rose-600">×</span>
            </button>
          )}

          {activeColour && (
            <button
              type="button"
              onClick={() => updateParam("colour", null)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-white text-[#141416] border border-[#E7DFD5] hover:border-[#141416] cursor-pointer"
            >
              <span>Colour: {activeColour}</span>
              <span className="text-[#787C87] hover:text-rose-600">×</span>
            </button>
          )}

          {activeSize && (
            <button
              type="button"
              onClick={() => updateParam("size", null)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-white text-[#141416] border border-[#E7DFD5] hover:border-[#141416] cursor-pointer"
            >
              <span>Size: {activeSize}</span>
              <span className="text-[#787C87] hover:text-rose-600">×</span>
            </button>
          )}

          {(activeMinPrice || activeMaxPrice) && (
            <button
              type="button"
              onClick={() => updatePriceTier(null, null)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-white text-[#141416] border border-[#E7DFD5] hover:border-[#141416] cursor-pointer"
            >
              <span>{priceSummaryLabel}</span>
              <span className="text-[#787C87] hover:text-rose-600">×</span>
            </button>
          )}

          {onSale && (
            <button
              type="button"
              onClick={() => updateParam("onSale", null)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#FBF4E2] text-[#8E6C0C] border border-[#C59B27]/50 cursor-pointer"
            >
              <span>On Sale</span>
              <span className="text-[#8E6C0C] hover:text-rose-600">×</span>
            </button>
          )}

          {inStock && (
            <button
              type="button"
              onClick={() => updateParam("inStock", null)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-pointer"
            >
              <span>In Stock</span>
              <span className="text-emerald-800 hover:text-rose-600">×</span>
            </button>
          )}

          <button
            type="button"
            onClick={clearAllFilters}
            className="text-xs font-bold text-[#8E6C0C] hover:text-[#141416] hover:underline ml-1 cursor-pointer"
          >
            Clear All
          </button>
        </div>
      )}

      {/* 4. SPLIT-PANE "ALL FILTERS" NATIVE DIALOG */}
      <dialog
        ref={dialogRef}
        aria-labelledby="all-filters-title"
        closedby="any"
        onClose={() => {
          if (dialogRef.current) dialogRef.current.returnValue = "";
          setModalOpen(false);
        }}
        className="fc-modal-dialog w-full max-w-2xl rounded-3xl border border-[#E7DFD5] bg-white p-0 text-[#141416] shadow-2xl overflow-hidden"
      >
        <div className="flex flex-col h-[min(82dvh,580px)]">
          {/* Modal Header */}
          <div className="px-5 py-4 border-b border-[#E7DFD5] flex items-center justify-between bg-[#FAF8F5] shrink-0">
            <div>
              <h1 id="all-filters-title" className="font-display text-lg font-bold text-[#141416]">
                Filters &amp; Refinements
              </h1>
              <p className="text-[11px] text-[#787C87]">
                Tailor your {isJewellery ? "jewellery" : "apparel"} selection
              </p>
            </div>
            <div className="flex items-center gap-3">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-xs font-bold text-[#C59B27] hover:underline cursor-pointer"
                >
                  Clear All
                </button>
              )}
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                aria-label="Close filters"
                className="h-8 w-8 rounded-full border border-[#E7DFD5] bg-white hover:bg-[#141416] hover:text-white flex items-center justify-center text-xs font-bold cursor-pointer transition-colors"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Split Body: Left Tabs | Right Options */}
          <div className="flex-1 min-h-0 grid grid-cols-[135px_1fr] sm:grid-cols-[185px_1fr]">
            <div className="border-r border-[#E7DFD5] bg-[#FAF8F5]/70 overflow-y-auto py-2">
              {(
                [
                  { id: "category", label: "Category", active: Boolean(activeCategory) },
                  { id: "price", label: "Price", active: Boolean(activeMinPrice || activeMaxPrice) },
                  { id: "colour", label: "Colour", active: Boolean(activeColour) },
                  { id: "size", label: "Size & Fit", active: Boolean(activeSize) },
                  { id: "offers", label: "Offers & Stock", active: inStock || onSale },
                ] as { id: ModalTab; label: string; active: boolean }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setModalTab(tab.id)}
                  className={`w-full text-left px-4 py-3.5 text-xs font-bold flex items-center justify-between border-l-3 transition-colors cursor-pointer ${
                    modalTab === tab.id
                      ? "bg-white text-[#141416] border-[#C59B27]"
                      : "text-[#5A5E69] border-transparent hover:bg-white/60"
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.active && <span className="h-2 w-2 rounded-full bg-[#C59B27]" />}
                </button>
              ))}
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
              {modalTab === "category" && (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => updateParam("category", null)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold border flex items-center justify-between cursor-pointer ${
                      !activeCategory
                        ? "bg-[#141416] text-white border-[#141416]"
                        : "bg-[#FAF8F5] text-[#141416] border-[#E7DFD5]"
                    }`}
                  >
                    <span>{isJewellery ? "All Jewellery" : "All Apparel"}</span>
                    {!activeCategory && <CheckIcon />}
                  </button>
                  {topLevel.map((cat) => {
                    const children = categories.filter((s) => s.parentId === cat.id);
                    const isActive = activeCategory === cat.slug;
                    return (
                      <div key={cat.id} className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => updateParam("category", isActive ? null : cat.slug)}
                          className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold border flex items-center justify-between cursor-pointer ${
                            isActive
                              ? "bg-[#C59B27] text-white border-[#C59B27]"
                              : "bg-white text-[#141416] border-[#E7DFD5] hover:border-[#141416]"
                          }`}
                        >
                          <span>{cat.name}</span>
                          {isActive && <CheckIcon />}
                        </button>
                        {children.length > 0 && (
                          <div className="pl-3 flex flex-wrap gap-1.5">
                            {children.map((sub) => {
                              const isSub = activeCategory === sub.slug;
                              return (
                                <button
                                  key={sub.id}
                                  type="button"
                                  onClick={() => updateParam("category", isSub ? null : sub.slug)}
                                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                                    isSub
                                      ? "bg-[#141416] text-white border-[#141416]"
                                      : "bg-[#FAF8F5] text-[#5A5E69] border-[#E7DFD5]"
                                  }`}
                                >
                                  {sub.name}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {modalTab === "price" && (
                <div className="space-y-3">
                  <div className="space-y-2">
                    {priceTiers.map((tier) => {
                      const isSelected =
                        (tier.min === null ? !activeMinPrice : activeMinPrice === tier.min.toString()) &&
                        (tier.max === null ? !activeMaxPrice : activeMaxPrice === tier.max.toString());
                      return (
                        <button
                          key={tier.label}
                          type="button"
                          onClick={() =>
                            updatePriceTier(isSelected ? null : tier.min, isSelected ? null : tier.max)
                          }
                          className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold border flex items-center justify-between cursor-pointer ${
                            isSelected
                              ? "bg-[#141416] text-white border-[#141416]"
                              : "bg-white text-[#141416] border-[#E7DFD5]"
                          }`}
                        >
                          <span>{tier.label}</span>
                          {isSelected && <CheckIcon />}
                        </button>
                      );
                    })}
                  </div>
                  <form onSubmit={applyCustomPrice} className="pt-3 border-t border-[#E7DFD5] space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        placeholder="Min ₹"
                        value={customMin}
                        onChange={(e) => setCustomMin(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-[#E7DFD5] text-xs bg-[#FAF8F5]"
                      />
                      <input
                        type="number"
                        placeholder="Max ₹"
                        value={customMax}
                        onChange={(e) => setCustomMax(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-[#E7DFD5] text-xs bg-[#FAF8F5]"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-full bg-[#141416] text-white text-xs font-bold uppercase cursor-pointer"
                    >
                      Apply Price Range
                    </button>
                  </form>
                </div>
              )}

              {modalTab === "colour" && (
                <div className="grid grid-cols-2 gap-2">
                  {colorSwatches.map((swatch) => {
                    const isSelected = activeColour === swatch.query;
                    return (
                      <button
                        key={swatch.label}
                        type="button"
                        onClick={() => updateParam("colour", isSelected ? null : swatch.query)}
                        className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer text-left ${
                          isSelected
                            ? "bg-[#141416] text-white border-[#141416] font-bold"
                            : "bg-[#FAF8F5] text-[#141416] border-[#E7DFD5]"
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0"
                          style={{
                            background: swatch.bg,
                            border: swatch.border
                              ? `1px solid ${swatch.border}`
                              : "1px solid rgba(0,0,0,0.15)",
                          }}
                        />
                        <span className="truncate text-[11px]">{swatch.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {modalTab === "size" && (
                <div className="space-y-3">
                  {isJewellery ? (
                    <>
                      <div className="flex p-1 rounded-xl bg-[#FAF8F5] border border-[#E7DFD5] text-[11px] font-bold">
                        {(["bangles", "rings", "all"] as const).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setJewellerySizeTab(t)}
                            className={`flex-1 py-1.5 rounded-lg capitalize cursor-pointer ${
                              jewellerySizeTab === t ? "bg-[#141416] text-white" : "text-[#787C87]"
                            }`}
                          >
                            {t === "all" ? "Necklaces" : t}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(jewellerySizeTab === "bangles"
                          ? BANGLE_SIZES
                          : jewellerySizeTab === "rings"
                          ? RING_SIZES
                          : NECKLACE_SIZES
                        ).map((sz) => {
                          const queryVal = sz.split(" ")[0];
                          const isSelected = activeSize === queryVal || activeSize === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => updateParam("size", isSelected ? null : queryVal)}
                              className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                                isSelected
                                  ? "bg-[#C59B27] text-white border-[#C59B27]"
                                  : "bg-[#FAF8F5] text-[#141416] border-[#E7DFD5]"
                              }`}
                            >
                              {sz}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex p-1 rounded-xl bg-[#FAF8F5] border border-[#E7DFD5] text-[11px] font-bold">
                        {(["standard", "waist", "kids"] as const).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setGarmentSizeTab(t)}
                            className={`flex-1 py-1.5 rounded-lg capitalize cursor-pointer ${
                              garmentSizeTab === t ? "bg-[#141416] text-white" : "text-[#787C87]"
                            }`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(garmentSizeTab === "standard"
                          ? STANDARD_GARMENT_SIZES
                          : garmentSizeTab === "waist"
                          ? WAIST_SIZES
                          : KIDS_SIZES
                        ).map((sz) => {
                          const isSelected = activeSize === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => updateParam("size", isSelected ? null : sz)}
                              className={`min-w-11 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                                isSelected
                                  ? "bg-[#141416] text-white border-[#141416]"
                                  : "bg-[#FAF8F5] text-[#141416] border-[#E7DFD5]"
                              }`}
                            >
                              {sz}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              )}

              {modalTab === "offers" && (
                <div className="space-y-3" style={{ accentColor: "#141416" }}>
                  <label className="flex items-center gap-3 p-3.5 rounded-2xl border border-[#E7DFD5] bg-[#FAF8F5] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={inStock}
                      onChange={(e) => updateParam("inStock", e.target.checked ? "true" : null)}
                      className="w-4 h-4 cursor-pointer"
                    />
                    <div className="text-xs font-bold text-[#141416]">
                      <span>In Stock Ready to Dispatch</span>
                      <p className="text-[11px] font-normal text-[#787C87]">
                        Immediate 24hr doorstep fulfillment
                      </p>
                    </div>
                  </label>

                  <label className="flex items-center gap-3 p-3.5 rounded-2xl border border-[#C59B27]/40 bg-[#FBF4E2]/70 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={onSale}
                      onChange={(e) => updateParam("onSale", e.target.checked ? "true" : null)}
                      className="w-4 h-4 cursor-pointer"
                    />
                    <div className="text-xs font-bold text-[#8E6C0C]">
                      <span>Special Festive Offers (% Off)</span>
                      <p className="text-[11px] font-normal text-[#8E6C0C]/80">
                        Curated promotional discounts
                      </p>
                    </div>
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Modal Footer */}
          <div className="px-5 py-3.5 border-t border-[#E7DFD5] bg-white flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="px-6 py-2.5 rounded-full bg-[#141416] hover:bg-[#C59B27] text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
            >
              Apply Filters →
            </button>
          </div>
        </div>
      </dialog>
    </section>
  );
}

function SlidersIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="4" y1="6" x2="20" y2="6" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="18" x2="20" y2="18" />
      <circle cx="9" cy="6" r="2" fill="currentColor" />
      <circle cx="15" cy="12" r="2" fill="currentColor" />
      <circle cx="10" cy="18" r="2" fill="currentColor" />
    </svg>
  );
}

function SortIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m3 16 4 4 4-4" />
      <path d="M7 20V4" />
      <path d="m21 8-4-4-4 4" />
      <path d="M17 4v16" />
    </svg>
  );
}

function ChevronDownIcon({ rotated }: { rotated?: boolean }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`transition-transform duration-150 ${rotated ? "rotate-180" : ""}`}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
