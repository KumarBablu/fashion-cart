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
  { label: "Classic Gold", query: "Gold", bg: "radial-gradient(circle at 30% 30%, #F7E5B4, #C5A059 60%, #98752E)" },
  { label: "Antique Matte Gold", query: "Antique Gold", bg: "radial-gradient(circle at 30% 30%, #E5CF97, #A47E34 65%, #6B501A)" },
  { label: "Silver / Rhodium", query: "Silver", bg: "radial-gradient(circle at 30% 30%, #FFFFFF, #D2D6E0 55%, #8D95A6)", border: "#B2B8C6" },
  { label: "Rose Gold", query: "Rose Gold", bg: "radial-gradient(circle at 30% 30%, #FADCD2, #D49C8C 65%, #A56A58)" },
  { label: "Pearl & White", query: "White", bg: "radial-gradient(circle at 30% 30%, #FFFFFF, #EFECE4 70%, #D5CEBE)", border: "#D1D5DB" },
  { label: "Ruby Tone", query: "Ruby", bg: "#8F2D43" },
  { label: "Emerald Tone", query: "Emerald", bg: "#1B6B4F" },
  { label: "Meenakari Multi", query: "Meena", bg: "linear-gradient(135deg, #C5A059, #8F2D43, #1B6B4F, #D2D6E0)" },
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

const JEWELLERY_OCCASION_OPTIONS = [
  { label: "Bridal & Wedding", query: "Bridal" },
  { label: "Sangeet & Festive", query: "Festive" },
  { label: "Cocktail & Evening", query: "Cocktail" },
  { label: "Daily & Work Wear", query: "Daily" },
];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest Drops" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "discount", label: "Biggest Discounts" },
];

type DropdownId = string | null; // e.g., "dept:<slug>", "price", "colour", "size", "sort"
type ModalTab = "category" | "price" | "colour" | "size" | "occasion" | "offers";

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
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [openDropdown, setOpenDropdown] = useState<DropdownId>(null);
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
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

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

  function cancelHoverClose() {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }

  function openOnHover(id: Exclude<DropdownId, null>) {
    cancelHoverClose();
    setOpenDropdown(id);
  }

  function scheduleHoverClose() {
    cancelHoverClose();
    closeTimerRef.current = setTimeout(() => {
      setOpenDropdown(null);
    }, 140);
  }

  function applyQueryUpdates(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === "") params.delete(k);
      else params.set(k, v);
      if (k === "category") {
        params.delete("subcategory");
      }
    }
    params.delete("page");
    setOpenDropdown(null);
    router.push(`${pathname}?${params.toString()}`);
  }

  function updateParam(key: string, value: string | null) {
    applyQueryUpdates({ [key]: value });
  }

  function updatePriceTier(min: number | null, max: number | null, extraCategorySlug?: string) {
    const updates: Record<string, string | null> = {
      minPrice: min === null ? null : min.toString(),
      maxPrice: max === null ? null : max.toString(),
    };
    if (extraCategorySlug) updates.category = extraCategorySlug;
    applyQueryUpdates(updates);
  }

  function applyCustomPrice(e: React.FormEvent) {
    e.preventDefault();
    updatePriceTier(customMin ? Number(customMin) : null, customMax ? Number(customMax) : null);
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

  function handleMobileFilterTrigger(key: ModalTab) {
    setModalTab(key);
    setModalOpen(true);
    setOpenDropdown(null);
  }

  const topLevel = categories.filter((c) => !c.parentId);
  const activeCategory = searchParams.get("subcategory") ?? searchParams.get("category");
  const activeSize = searchParams.get("size");
  const activeColour = searchParams.get("colour");
  const activeOccasion = searchParams.get("occasion");
  const activeMinPrice = searchParams.get("minPrice");
  const activeMaxPrice = searchParams.get("maxPrice");
  const inStock = searchParams.get("inStock") === "true";
  const onSale = searchParams.get("onSale") === "true";

  const activeFilterCount = [
    activeCategory,
    activeSize,
    activeColour,
    activeOccasion,
    activeMinPrice || activeMaxPrice,
    inStock,
    onSale,
  ].filter(Boolean).length;

  const hasActiveFilters = activeFilterCount > 0;
  const activeCategoryObj = categories.find((c) => c.slug === activeCategory);
  const activeParentCategory = activeCategoryObj?.parentId
    ? categories.find((c) => c.id === activeCategoryObj.parentId)
    : activeCategoryObj;

  const colorSwatches = isJewellery ? JEWELLERY_COLOR_SWATCHES : GARMENT_COLOR_SWATCHES;
  const priceTiers = isJewellery ? JEWELLERY_PRICE_TIERS : GARMENT_PRICE_TIERS;
  const currentSortObj = SORT_OPTIONS.find((s) => s.value === currentSort) || SORT_OPTIONS[0];

  const priceSummaryLabel =
    activeMinPrice || activeMaxPrice
      ? `${activeMinPrice ? formatINR(Number(activeMinPrice)) : "₹0"} – ${activeMaxPrice ? formatINR(Number(activeMaxPrice)) : "Up"}`
      : "Price";

  const activeHoverDeptSlug = openDropdown?.startsWith("dept:") ? openDropdown.slice(5) : null;
  const activeHoverDept = activeHoverDeptSlug ? topLevel.find((d) => d.slug === activeHoverDeptSlug) : null;
  const activeHoverSubcats = activeHoverDept
    ? categories.filter((s) => s.parentId === activeHoverDept.id)
    : [];

  return (
    <section
      ref={barRef}
      aria-label="Product Filters and Sorting"
      className="w-full space-y-3"
      onMouseLeave={scheduleHoverClose}
    >
      {/* =====================================================================
          1. DESKTOP: FLIPKART-STYLE CLEAN HORIZONTAL BAR + HOVER MEGA-MENUS
         ===================================================================== */}
      <div className="hidden md:block relative z-30">
        <div className="flex items-center justify-between gap-2 bg-white border border-fc-border rounded-xl shadow-[0_2px_10px_rgba(17,29,50,0.04)] px-4">
          {/* Left & Center: Aligned Department + Filter Triggers */}
          <div className="flex items-center flex-wrap gap-1 lg:gap-1.5 min-w-0">
            {/* All Apparel / Jewellery */}
            <button
              type="button"
              onMouseEnter={scheduleHoverClose}
              onClick={() => updateParam("category", null)}
              className={`relative px-3 py-3.5 text-[13px] tracking-tight whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1 ${
                !activeCategory
                  ? "text-fc-accent font-bold"
                  : "text-fc-text hover:text-fc-accent font-semibold"
              }`}
            >
              <span>{isJewellery ? "All Jewellery" : "All Apparel"}</span>
              {!activeCategory && (
                <span className="absolute bottom-0 inset-x-3 h-0.5 rounded-full bg-fc-accent" />
              )}
            </button>

            {/* Top-Level Departments with Hover Mega-Dropdown */}
            {topLevel.map((cat) => {
              const dropdownKey = `dept:${cat.slug}`;
              const isHovered = openDropdown === dropdownKey;
              const isCatOrChildActive =
                activeCategory === cat.slug || activeParentCategory?.id === cat.id;

              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-expanded={isHovered}
                  aria-haspopup="true"
                  onMouseEnter={() => openOnHover(dropdownKey)}
                  onFocus={() => openOnHover(dropdownKey)}
                  onClick={() =>
                    updateParam("category", activeCategory === cat.slug ? null : cat.slug)
                  }
                  className={`relative px-3 py-3.5 text-[13px] whitespace-nowrap transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    isHovered || isCatOrChildActive
                      ? "text-fc-accent font-bold"
                      : "text-fc-text hover:text-fc-accent font-semibold"
                  }`}
                >
                  <span>{cat.name}</span>
                  <ChevronDownIcon rotated={isHovered} />
                  {isCatOrChildActive && (
                    <span className="absolute bottom-0 inset-x-3 h-0.5 rounded-full bg-fc-accent" />
                  )}
                </button>
              );
            })}

            <span className="h-5 w-px bg-fc-border mx-1.5 shrink-0" aria-hidden="true" />

            {/* Price Hover Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => openOnHover("price")}
              onMouseLeave={scheduleHoverClose}
            >
              <button
                type="button"
                aria-expanded={openDropdown === "price"}
                aria-haspopup="true"
                onClick={() => setOpenDropdown((prev) => (prev === "price" ? null : "price"))}
                className={`px-3 py-3.5 text-[13px] whitespace-nowrap transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  openDropdown === "price" || activeMinPrice || activeMaxPrice
                    ? "text-fc-accent font-bold"
                    : "text-fc-text hover:text-fc-accent font-semibold"
                }`}
              >
                <span>{priceSummaryLabel}</span>
                <ChevronDownIcon rotated={openDropdown === "price"} />
              </button>

              {openDropdown === "price" && (
                <div
                  onMouseEnter={cancelHoverClose}
                  className="absolute left-0 top-full pt-1.5 z-50 w-72 animate-in fade-in zoom-in-95 duration-150"
                >
                  <div className="rounded-xl border border-fc-border bg-white p-4 shadow-[0_18px_40px_-8px_rgba(17,29,50,0.16)] space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-fc-border">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-fc-text-dim">
                        Price Range
                      </span>
                      {(activeMinPrice || activeMaxPrice) && (
                        <button
                          type="button"
                          onClick={() => updatePriceTier(null, null)}
                          className="text-[11px] font-bold text-fc-accent hover:underline cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>

                    <div className="space-y-1">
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
                            className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                              isSelected
                                ? "bg-fc-primary text-white font-bold"
                                : "text-fc-text-muted hover:bg-fc-bg hover:text-fc-accent"
                            }`}
                          >
                            <span>{tier.label}</span>
                            {isSelected && <CheckIcon />}
                          </button>
                        );
                      })}
                    </div>

                    <form onSubmit={applyCustomPrice} className="pt-2.5 border-t border-fc-border space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          placeholder="Min ₹"
                          aria-label="Minimum price"
                          value={customMin}
                          onChange={(e) => setCustomMin(e.target.value)}
                          className="px-3 py-1.5 rounded-lg border border-fc-border text-xs bg-fc-bg focus:bg-white outline-none focus:border-fc-accent"
                        />
                        <input
                          type="number"
                          placeholder="Max ₹"
                          aria-label="Maximum price"
                          value={customMax}
                          onChange={(e) => setCustomMax(e.target.value)}
                          className="px-3 py-1.5 rounded-lg border border-fc-border text-xs bg-fc-bg focus:bg-white outline-none focus:border-fc-accent"
                        />
                      </div>
                      <button
                        type="submit"
                        className="w-full py-2 rounded-lg bg-fc-primary hover:bg-fc-accent text-white text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
                      >
                        Apply Price
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>

            {/* Colour Hover Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => openOnHover("colour")}
              onMouseLeave={scheduleHoverClose}
            >
              <button
                type="button"
                aria-expanded={openDropdown === "colour"}
                aria-haspopup="true"
                onClick={() => setOpenDropdown((prev) => (prev === "colour" ? null : "colour"))}
                className={`px-3 py-3.5 text-[13px] whitespace-nowrap transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  openDropdown === "colour" || activeColour
                    ? "text-fc-accent font-bold"
                    : "text-fc-text hover:text-fc-accent font-semibold"
                }`}
              >
                {activeColour && (
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                    style={{
                      background:
                        colorSwatches.find((c) => c.query === activeColour)?.bg || "var(--fc-accent)",
                    }}
                  />
                )}
                <span>{activeColour ? activeColour : "Colour"}</span>
                <ChevronDownIcon rotated={openDropdown === "colour"} />
              </button>

              {openDropdown === "colour" && (
                <div
                  onMouseEnter={cancelHoverClose}
                  className="absolute left-0 top-full pt-1.5 z-50 w-80 animate-in fade-in zoom-in-95 duration-150"
                >
                  <div className="rounded-xl border border-fc-border bg-white p-4 shadow-[0_18px_40px_-8px_rgba(17,29,50,0.16)] space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-fc-border">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-fc-text-dim">
                        {isJewellery ? "Plating & Tone" : "Colour Palette"}
                      </span>
                      {activeColour && (
                        <button
                          type="button"
                          onClick={() => updateParam("colour", null)}
                          className="text-[11px] font-bold text-fc-accent hover:underline cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {colorSwatches.map((swatch) => {
                        const isSelected = activeColour === swatch.query;
                        return (
                          <button
                            key={swatch.label}
                            type="button"
                            onClick={() => updateParam("colour", isSelected ? null : swatch.query)}
                            className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold cursor-pointer text-left transition-colors ${
                              isSelected
                                ? "bg-fc-primary text-white font-bold"
                                : "text-fc-text hover:bg-fc-bg hover:text-fc-accent"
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
                </div>
              )}
            </div>

            {/* Size Hover Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => openOnHover("size")}
              onMouseLeave={scheduleHoverClose}
            >
              <button
                type="button"
                aria-expanded={openDropdown === "size"}
                aria-haspopup="true"
                onClick={() => setOpenDropdown((prev) => (prev === "size" ? null : "size"))}
                className={`px-3 py-3.5 text-[13px] whitespace-nowrap transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  openDropdown === "size" || activeSize
                    ? "text-fc-accent font-bold"
                    : "text-fc-text hover:text-fc-accent font-semibold"
                }`}
              >
                <span>{activeSize ? `Size: ${activeSize}` : "Size"}</span>
                <ChevronDownIcon rotated={openDropdown === "size"} />
              </button>

              {openDropdown === "size" && (
                <div
                  onMouseEnter={cancelHoverClose}
                  className="absolute left-0 top-full pt-1.5 z-50 w-72 animate-in fade-in zoom-in-95 duration-150"
                >
                  <div className="rounded-xl border border-fc-border bg-white p-4 shadow-[0_18px_40px_-8px_rgba(17,29,50,0.16)] space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-fc-border">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-fc-text-dim">
                        {isJewellery ? "Jewellery Size" : "Select Size"}
                      </span>
                      {activeSize && (
                        <button
                          type="button"
                          onClick={() => updateParam("size", null)}
                          className="text-[11px] font-bold text-fc-accent hover:underline cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>

                    {isJewellery ? (
                      <>
                        <div className="flex p-1 rounded-lg bg-fc-bg border border-fc-border text-[10px] font-bold">
                          {(["bangles", "rings", "all"] as const).map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => setJewellerySizeTab(t)}
                              className={`flex-1 py-1.5 rounded-md capitalize cursor-pointer ${
                                jewellerySizeTab === t ? "bg-fc-primary text-white" : "text-fc-text-dim"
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
                                onClick={() => updateParam("size", isSelected ? null : queryVal)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                                  isSelected
                                    ? "bg-fc-accent text-white border-fc-accent"
                                    : "bg-fc-bg text-fc-text border-fc-border hover:border-fc-accent"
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
                        <div className="flex p-1 rounded-lg bg-fc-bg border border-fc-border text-[10px] font-bold">
                          {(["standard", "waist", "kids"] as const).map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => setGarmentSizeTab(t)}
                              className={`flex-1 py-1.5 rounded-md capitalize cursor-pointer ${
                                garmentSizeTab === t ? "bg-fc-primary text-white" : "text-fc-text-dim"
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
                                onClick={() => updateParam("size", isSelected ? null : sz)}
                                className={`min-w-10 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                                  isSelected
                                    ? "bg-fc-primary text-white border-fc-primary"
                                    : "bg-fc-bg text-fc-text border-fc-border hover:border-fc-accent"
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
                </div>
              )}
            </div>

            {/* Occasion Hover Dropdown (Jewellery) */}
            {isJewellery && (
              <div
                className="relative"
                onMouseEnter={() => openOnHover("occasion")}
                onMouseLeave={scheduleHoverClose}
              >
                <button
                  type="button"
                  aria-expanded={openDropdown === "occasion"}
                  aria-haspopup="true"
                  onClick={() => setOpenDropdown((prev) => (prev === "occasion" ? null : "occasion"))}
                  className={`px-3 py-3.5 text-[13px] whitespace-nowrap transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    openDropdown === "occasion" || activeOccasion
                      ? "text-fc-accent font-bold"
                      : "text-fc-text hover:text-fc-accent font-semibold"
                  }`}
                >
                  <span>{activeOccasion ? activeOccasion : "Occasion"}</span>
                  <ChevronDownIcon rotated={openDropdown === "occasion"} />
                </button>

                {openDropdown === "occasion" && (
                  <div
                    onMouseEnter={cancelHoverClose}
                    className="absolute left-0 top-full pt-1.5 z-50 w-56 animate-in fade-in zoom-in-95 duration-150"
                  >
                    <div className="rounded-xl border border-fc-border bg-white p-3 shadow-[0_18px_40px_-8px_rgba(27,30,38,0.14)] space-y-1">
                      <div className="flex items-center justify-between pb-2 mb-1 border-b border-fc-border">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-fc-text-dim">
                          Occasion
                        </span>
                        {activeOccasion && (
                          <button
                            type="button"
                            onClick={() => updateParam("occasion", null)}
                            className="text-[11px] font-bold text-fc-accent hover:underline cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                      {JEWELLERY_OCCASION_OPTIONS.map((occ) => {
                        const isSel = activeOccasion?.toLowerCase() === occ.query.toLowerCase();
                        return (
                          <button
                            key={occ.query}
                            type="button"
                            onClick={() => updateParam("occasion", isSel ? null : occ.query)}
                            className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                              isSel
                                ? "bg-fc-primary text-white font-bold"
                                : "text-fc-text hover:bg-fc-bg hover:text-fc-accent"
                            }`}
                          >
                            <span>{occ.label}</span>
                            {isSel && <CheckIcon />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Quick Offer & Stock Toggles */}
            <button
              type="button"
              aria-pressed={onSale}
              onMouseEnter={scheduleHoverClose}
              onClick={() => updateParam("onSale", onSale ? null : "true")}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                onSale
                  ? "bg-fc-accent text-white border-fc-accent font-bold"
                  : "bg-fc-bg/70 text-fc-text border-fc-border hover:border-fc-accent hover:text-fc-accent"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${onSale ? "bg-white" : "bg-fc-accent"}`} />
              <span>On Sale</span>
            </button>

            <button
              type="button"
              aria-pressed={inStock}
              onMouseEnter={scheduleHoverClose}
              onClick={() => updateParam("inStock", inStock ? null : "true")}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                inStock
                  ? "bg-emerald-700 text-white border-emerald-700 font-bold"
                  : "bg-fc-bg/70 text-fc-text border-fc-border hover:border-emerald-700 hover:text-emerald-700"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${inStock ? "bg-white" : "bg-emerald-600"}`} />
              <span>In Stock</span>
            </button>
          </div>

          {/* Right Group: All Filters Modal Trigger + Hover Sort Dropdown */}
          <div className="flex items-center gap-2 shrink-0 pl-3 border-l border-fc-border">
            <button
              type="button"
              onMouseEnter={scheduleHoverClose}
              onClick={() => {
                setOpenDropdown(null);
                setModalOpen(true);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                hasActiveFilters
                  ? "bg-fc-primary text-white border-fc-primary"
                  : "bg-fc-bg text-fc-text border-fc-border hover:border-fc-primary"
              }`}
            >
              <SlidersIcon />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="h-4 min-w-4 px-1 rounded-full bg-fc-accent text-white text-[10px] font-black flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <div
              className="relative"
              onMouseEnter={() => openOnHover("sort")}
              onMouseLeave={scheduleHoverClose}
            >
              <button
                type="button"
                aria-expanded={openDropdown === "sort"}
                aria-haspopup="true"
                onClick={() => setOpenDropdown((prev) => (prev === "sort" ? null : "sort"))}
                className="inline-flex items-center gap-1.5 px-3 py-3.5 text-[13px] whitespace-nowrap font-semibold text-fc-text hover:text-fc-accent cursor-pointer transition-colors"
              >
                <SortIcon />
                <span className="text-fc-text-dim font-normal">Sort:</span>
                <span className="font-bold">{currentSortObj.label}</span>
                <ChevronDownIcon rotated={openDropdown === "sort"} />
              </button>

              {openDropdown === "sort" && (
                <div
                  onMouseEnter={cancelHoverClose}
                  className="absolute right-0 top-full pt-1.5 z-50 w-52 animate-in fade-in zoom-in-95 duration-150"
                >
                  <div className="rounded-xl border border-fc-border bg-white p-2 shadow-[0_18px_40px_-8px_rgba(17,29,50,0.16)] space-y-1">
                    {SORT_OPTIONS.map((opt) => {
                      const isSel = currentSort === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => updateParam("sort", opt.value === "newest" ? null : opt.value)}
                          className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                            isSel
                              ? "bg-fc-primary text-white font-bold"
                              : "text-fc-text hover:bg-fc-bg hover:text-fc-accent"
                          }`}
                        >
                          <span>{opt.label}</span>
                          {isSel && <CheckIcon />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* FULL-WIDTH FLIPKART-STYLE ALIGNED DEPARTMENT MEGA-MENU ON HOVER */}
        {activeHoverDept && (
          <div
            onMouseEnter={cancelHoverClose}
            onMouseLeave={scheduleHoverClose}
            className="absolute left-0 right-0 top-full pt-1.5 z-50 animate-in fade-in duration-150"
          >
            <div className="rounded-xl border border-fc-border bg-white shadow-[0_24px_48px_-12px_rgba(17,29,50,0.2)] overflow-hidden grid grid-cols-5 divide-x divide-fc-border">
              {/* Column 1: Department & Subcategories */}
              <div className="p-5 bg-white space-y-2.5">
                <button
                  type="button"
                  onClick={() => updateParam("category", activeHoverDept.slug)}
                  className="text-xs font-extrabold text-fc-text hover:text-fc-accent flex items-center gap-1 cursor-pointer"
                >
                  <span>{activeHoverDept.name} Collection</span>
                  <span className="text-fc-accent text-[10px]">▸</span>
                </button>
                <ul className="space-y-1.5 pt-1">
                  {activeHoverSubcats.length > 0 ? (
                    activeHoverSubcats.map((sub) => {
                      const isSub = activeCategory === sub.slug;
                      return (
                        <li key={sub.id}>
                          <button
                            type="button"
                            onClick={() => updateParam("category", sub.slug)}
                            className={`text-left w-full text-[13px] transition-colors cursor-pointer ${
                              isSub
                                ? "font-bold text-fc-accent"
                                : "text-fc-text-muted hover:text-fc-accent font-medium"
                            }`}
                          >
                            {sub.name}
                          </button>
                        </li>
                      );
                    })
                  ) : (
                    <li>
                      <button
                        type="button"
                        onClick={() => updateParam("category", activeHoverDept.slug)}
                        className="text-[13px] text-fc-text-muted hover:text-fc-accent font-medium cursor-pointer"
                      >
                        View All {activeHoverDept.name}
                      </button>
                    </li>
                  )}
                </ul>
              </div>

              {/* Column 2: Shop by Price */}
              <div className="p-5 bg-fc-bg/55 space-y-2.5">
                <p className="text-xs font-extrabold text-fc-text flex items-center gap-1">
                  <span>Shop by Price</span>
                  <span className="text-fc-accent text-[10px]">▸</span>
                </p>
                <ul className="space-y-1.5 pt-1">
                  {priceTiers.map((tier) => (
                    <li key={tier.label}>
                      <button
                        type="button"
                        onClick={() => updatePriceTier(tier.min, tier.max, activeHoverDept.slug)}
                        className="text-left w-full text-[13px] text-fc-text-muted hover:text-fc-accent font-medium transition-colors cursor-pointer"
                      >
                        {tier.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Column 3: Shop by Colour / Tone */}
              <div className="p-5 bg-white space-y-2.5">
                <p className="text-xs font-extrabold text-fc-text flex items-center gap-1">
                  <span>{isJewellery ? "Plating & Tone" : "Colour Edit"}</span>
                  <span className="text-fc-accent text-[10px]">▸</span>
                </p>
                <ul className="space-y-1.5 pt-1">
                  {colorSwatches.slice(0, 8).map((swatch) => (
                    <li key={swatch.label}>
                      <button
                        type="button"
                        onClick={() =>
                          applyQueryUpdates({
                            category: activeHoverDept.slug,
                            colour: swatch.query,
                          })
                        }
                        className="w-full text-left text-[13px] text-fc-text-muted hover:text-fc-accent font-medium transition-colors flex items-center gap-2 cursor-pointer"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{
                            background: swatch.bg,
                            border: swatch.border
                              ? `1px solid ${swatch.border}`
                              : "1px solid rgba(0,0,0,0.15)",
                          }}
                        />
                        <span className="truncate">{swatch.label}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Column 4: Shop by Size */}
              <div className="p-5 bg-fc-bg/55 space-y-2.5">
                <p className="text-xs font-extrabold text-fc-text flex items-center gap-1">
                  <span>Size &amp; Fit</span>
                  <span className="text-fc-accent text-[10px]">▸</span>
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(isJewellery
                    ? [...BANGLE_SIZES.slice(0, 3), ...RING_SIZES.slice(0, 4)]
                    : activeHoverDept.slug.toLowerCase().includes("kid")
                    ? KIDS_SIZES
                    : [...STANDARD_GARMENT_SIZES, ...WAIST_SIZES.slice(0, 4)]
                  ).map((sz) => {
                    const qVal = isJewellery ? sz.split(" ")[0] : sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() =>
                          applyQueryUpdates({
                            category: activeHoverDept.slug,
                            size: qVal,
                          })
                        }
                        className="px-2.5 py-1 rounded-md border border-fc-border bg-white hover:border-fc-accent hover:text-fc-accent text-[11px] font-semibold text-fc-text transition-colors cursor-pointer"
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Column 5: Featured & Quick Links */}
              <div className="p-5 bg-white space-y-2.5">
                <p className="text-xs font-extrabold text-fc-text flex items-center gap-1">
                  <span>Featured</span>
                  <span className="text-fc-accent text-[10px]">▸</span>
                </p>
                <ul className="space-y-1.5 pt-1">
                  <li>
                    <button
                      type="button"
                      onClick={() =>
                        applyQueryUpdates({
                          category: activeHoverDept.slug,
                          sort: null,
                        })
                      }
                      className="text-left w-full text-[13px] text-fc-text-muted hover:text-fc-accent font-medium cursor-pointer"
                    >
                      New Season Drops
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() =>
                        applyQueryUpdates({
                          category: activeHoverDept.slug,
                          onSale: "true",
                        })
                      }
                      className="text-left w-full text-[13px] text-fc-accent font-semibold hover:underline cursor-pointer"
                    >
                      Special Offers (% Off)
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() =>
                        applyQueryUpdates({
                          category: activeHoverDept.slug,
                          inStock: "true",
                        })
                      }
                      className="text-left w-full text-[13px] text-fc-text-muted hover:text-fc-accent font-medium cursor-pointer"
                    >
                      Ready to Ship (In Stock)
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() =>
                        applyQueryUpdates({
                          category: activeHoverDept.slug,
                          sort: "discount",
                        })
                      }
                      className="text-left w-full text-[13px] text-fc-text-muted hover:text-fc-accent font-medium cursor-pointer"
                    >
                      Biggest Discounts
                    </button>
                  </li>
                  <li className="pt-2 border-t border-fc-border">
                    <button
                      type="button"
                      onClick={() => updateParam("category", activeHoverDept.slug)}
                      className="text-xs font-extrabold text-fc-primary hover:text-fc-accent cursor-pointer"
                    >
                      Explore All {activeHoverDept.name} →
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* =====================================================================
          2. MOBILE: COMPACT HORIZONTAL SCROLLABLE FILTER & SORT STRIP
         ===================================================================== */}
      <div className="flex md:hidden items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
        <button
          type="button"
          onClick={() => handleMobileFilterTrigger("category")}
          className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer ${
            hasActiveFilters
              ? "bg-fc-primary text-white border-fc-primary"
              : "bg-white text-fc-text border-fc-border"
          }`}
        >
          <SlidersIcon />
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span className="h-4 min-w-4 px-1 rounded-full bg-fc-accent text-white text-[10px] font-black flex items-center justify-center">
              {activeFilterCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => handleMobileFilterTrigger("category")}
          className={`shrink-0 inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-semibold border cursor-pointer ${
            activeCategory
              ? "bg-fc-badge-bg text-fc-badge-fg border-fc-accent font-bold"
              : "bg-white text-fc-text border-fc-border"
          }`}
        >
          <span>{activeCategoryObj ? activeCategoryObj.name : "Category"}</span>
          <ChevronDownIcon />
        </button>

        <button
          type="button"
          onClick={() => handleMobileFilterTrigger("price")}
          className={`shrink-0 inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-semibold border cursor-pointer ${
            activeMinPrice || activeMaxPrice
              ? "bg-fc-badge-bg text-fc-badge-fg border-fc-accent font-bold"
              : "bg-white text-fc-text border-fc-border"
          }`}
        >
          <span>{priceSummaryLabel}</span>
          <ChevronDownIcon />
        </button>

        <button
          type="button"
          onClick={() => handleMobileFilterTrigger("colour")}
          className={`shrink-0 inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-semibold border cursor-pointer ${
            activeColour
              ? "bg-fc-badge-bg text-fc-badge-fg border-fc-accent font-bold"
              : "bg-white text-fc-text border-fc-border"
          }`}
        >
          <span>{activeColour || "Colour"}</span>
          <ChevronDownIcon />
        </button>

        <button
          type="button"
          onClick={() => handleMobileFilterTrigger("size")}
          className={`shrink-0 inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-semibold border cursor-pointer ${
            activeSize
              ? "bg-fc-badge-bg text-fc-badge-fg border-fc-accent font-bold"
              : "bg-white text-fc-text border-fc-border"
          }`}
        >
          <span>{activeSize ? `Size: ${activeSize}` : "Size"}</span>
          <ChevronDownIcon />
        </button>

        {isJewellery && (
          <button
            type="button"
            onClick={() => handleMobileFilterTrigger("occasion")}
            className={`shrink-0 inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-semibold border cursor-pointer ${
              activeOccasion
                ? "bg-fc-badge-bg text-fc-badge-fg border-fc-accent font-bold"
                : "bg-white text-fc-text border-fc-border"
            }`}
          >
            <span>{activeOccasion || "Occasion"}</span>
            <ChevronDownIcon />
          </button>
        )}

        <button
          type="button"
          onClick={() => updateParam("onSale", onSale ? null : "true")}
          className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-semibold border cursor-pointer ${
            onSale
              ? "bg-fc-accent text-white border-fc-accent font-bold"
              : "bg-white text-fc-text border-fc-border"
          }`}
        >
          On Sale
        </button>

        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setOpenDropdown((prev) => (prev === "sort" ? null : "sort"))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-fc-border bg-white text-xs font-semibold text-fc-text cursor-pointer"
          >
            <SortIcon />
            <span>{currentSortObj.label}</span>
          </button>
          {openDropdown === "sort" && (
            <div className="absolute right-0 top-[calc(100%+6px)] z-50 w-48 rounded-xl border border-fc-border bg-white p-1.5 shadow-xl space-y-1">
              {SORT_OPTIONS.map((opt) => {
                const isSel = currentSort === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => updateParam("sort", opt.value === "newest" ? null : opt.value)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between cursor-pointer ${
                      isSel ? "bg-fc-primary text-white font-bold" : "text-fc-text"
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

      {/* =====================================================================
          3. ACTIVE REFINEMENTS CHIP STRIP (ONLY WHEN FILTERS APPLIED)
         ===================================================================== */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {activeCategoryObj && (
            <button
              type="button"
              onClick={() => updateParam("category", null)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-white text-fc-text border border-fc-border hover:border-fc-accent cursor-pointer"
            >
              <span>{activeCategoryObj.name}</span>
              <span className="text-fc-text-dim hover:text-rose-600">×</span>
            </button>
          )}

          {activeColour && (
            <button
              type="button"
              onClick={() => updateParam("colour", null)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-white text-fc-text border border-fc-border hover:border-fc-accent cursor-pointer"
            >
              <span>Colour: {activeColour}</span>
              <span className="text-fc-text-dim hover:text-rose-600">×</span>
            </button>
          )}

          {activeSize && (
            <button
              type="button"
              onClick={() => updateParam("size", null)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-white text-fc-text border border-fc-border hover:border-fc-accent cursor-pointer"
            >
              <span>Size: {activeSize}</span>
              <span className="text-fc-text-dim hover:text-rose-600">×</span>
            </button>
          )}

          {(activeMinPrice || activeMaxPrice) && (
            <button
              type="button"
              onClick={() => updatePriceTier(null, null)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-white text-fc-text border border-fc-border hover:border-fc-accent cursor-pointer"
            >
              <span>{priceSummaryLabel}</span>
              <span className="text-fc-text-dim hover:text-rose-600">×</span>
            </button>
          )}

          {activeOccasion && (
            <button
              type="button"
              onClick={() => updateParam("occasion", null)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-white text-fc-text border border-fc-border hover:border-fc-accent cursor-pointer"
            >
              <span>Occasion: {activeOccasion}</span>
              <span className="text-fc-text-dim hover:text-rose-600">×</span>
            </button>
          )}

          {onSale && (
            <button
              type="button"
              onClick={() => updateParam("onSale", null)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-fc-badge-bg text-fc-badge-fg border border-fc-accent/50 cursor-pointer"
            >
              <span>On Sale</span>
              <span className="text-fc-badge-fg hover:text-rose-600">×</span>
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
            className="text-xs font-bold text-fc-badge-fg hover:text-fc-accent hover:underline ml-1 cursor-pointer"
          >
            Clear All
          </button>
        </div>
      )}

      {/* =====================================================================
          4. SPLIT-PANE "ALL FILTERS" NATIVE DIALOG (MOBILE + DESKTOP FULL)
         ===================================================================== */}
      <dialog
        ref={dialogRef}
        aria-labelledby="all-filters-title"
        closedby="any"
        onClose={() => {
          if (dialogRef.current) dialogRef.current.returnValue = "";
          setModalOpen(false);
        }}
        className="fc-modal-dialog w-full max-w-2xl rounded-3xl border border-fc-border bg-white p-0 text-fc-text shadow-2xl overflow-hidden"
      >
        <div className="flex flex-col h-[min(82dvh,580px)]">
          {/* Modal Header */}
          <div className="px-5 py-4 border-b border-fc-border flex items-center justify-between bg-fc-bg shrink-0">
            <div>
              <h1 id="all-filters-title" className="font-display text-lg font-bold text-fc-text">
                Filters &amp; Refinements
              </h1>
              <p className="text-[11px] text-fc-text-dim">
                Tailor your {isJewellery ? "jewellery" : "apparel"} selection
              </p>
            </div>
            <div className="flex items-center gap-3">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-xs font-bold text-fc-accent hover:underline cursor-pointer"
                >
                  Clear All
                </button>
              )}
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                aria-label="Close filters"
                className="h-8 w-8 rounded-full border border-fc-border bg-white hover:bg-fc-primary hover:text-white flex items-center justify-center text-xs font-bold cursor-pointer transition-colors"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Split Body: Left Tabs | Right Options */}
          <div className="flex-1 min-h-0 grid grid-cols-[135px_1fr] sm:grid-cols-[185px_1fr]">
            <div className="border-r border-fc-border bg-fc-bg/70 overflow-y-auto py-2">
              {(
                [
                  { id: "category", label: "Category", active: Boolean(activeCategory) },
                  { id: "price", label: "Price", active: Boolean(activeMinPrice || activeMaxPrice) },
                  { id: "colour", label: "Colour", active: Boolean(activeColour) },
                  { id: "size", label: "Size & Fit", active: Boolean(activeSize) },
                  ...(isJewellery ? [{ id: "occasion" as ModalTab, label: "Occasion", active: Boolean(activeOccasion) }] : []),
                  { id: "offers", label: "Offers & Stock", active: inStock || onSale },
                ] as { id: ModalTab; label: string; active: boolean }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setModalTab(tab.id)}
                  className={`w-full text-left px-4 py-3.5 text-xs font-bold flex items-center justify-between border-l-3 transition-colors cursor-pointer ${
                    modalTab === tab.id
                      ? "bg-white text-fc-text border-fc-accent"
                      : "text-fc-text-muted border-transparent hover:bg-white/60"
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.active && <span className="h-2 w-2 rounded-full bg-fc-accent" />}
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
                        ? "bg-fc-primary text-white border-fc-primary"
                        : "bg-fc-bg text-fc-text border-fc-border"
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
                              ? "bg-fc-accent text-white border-fc-accent"
                              : "bg-white text-fc-text border-fc-border hover:border-fc-primary"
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
                                      ? "bg-fc-primary text-white border-fc-primary"
                                      : "bg-fc-bg text-fc-text-muted border-fc-border"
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
                              ? "bg-fc-primary text-white border-fc-primary"
                              : "bg-white text-fc-text border-fc-border"
                          }`}
                        >
                          <span>{tier.label}</span>
                          {isSelected && <CheckIcon />}
                        </button>
                      );
                    })}
                  </div>
                  <form onSubmit={applyCustomPrice} className="pt-3 border-t border-fc-border space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        placeholder="Min ₹"
                        value={customMin}
                        onChange={(e) => setCustomMin(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-fc-border text-xs bg-fc-bg"
                      />
                      <input
                        type="number"
                        placeholder="Max ₹"
                        value={customMax}
                        onChange={(e) => setCustomMax(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-fc-border text-xs bg-fc-bg"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-full bg-fc-primary text-white text-xs font-bold uppercase cursor-pointer"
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
                            ? "bg-fc-primary text-white border-fc-primary font-bold"
                            : "bg-fc-bg text-fc-text border-fc-border"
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
                      <div className="flex p-1 rounded-xl bg-fc-bg border border-fc-border text-[11px] font-bold">
                        {(["bangles", "rings", "all"] as const).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setJewellerySizeTab(t)}
                            className={`flex-1 py-1.5 rounded-lg capitalize cursor-pointer ${
                              jewellerySizeTab === t ? "bg-fc-primary text-white" : "text-fc-text-dim"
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
                                  ? "bg-fc-accent text-white border-fc-accent"
                                  : "bg-fc-bg text-fc-text border-fc-border"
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
                      <div className="flex p-1 rounded-xl bg-fc-bg border border-fc-border text-[11px] font-bold">
                        {(["standard", "waist", "kids"] as const).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setGarmentSizeTab(t)}
                            className={`flex-1 py-1.5 rounded-lg capitalize cursor-pointer ${
                              garmentSizeTab === t ? "bg-fc-primary text-white" : "text-fc-text-dim"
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
                                  ? "bg-fc-primary text-white border-fc-primary"
                                  : "bg-fc-bg text-fc-text border-fc-border"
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

              {modalTab === "occasion" && isJewellery && (
                <div className="space-y-2">
                  {JEWELLERY_OCCASION_OPTIONS.map((occ) => {
                    const isSel = activeOccasion?.toLowerCase() === occ.query.toLowerCase();
                    return (
                      <button
                        key={occ.query}
                        type="button"
                        onClick={() => updateParam("occasion", isSel ? null : occ.query)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold border flex items-center justify-between cursor-pointer ${
                          isSel
                            ? "bg-fc-primary text-white border-fc-primary"
                            : "bg-white text-fc-text border-fc-border"
                        }`}
                      >
                        <span>{occ.label}</span>
                        {isSel && <CheckIcon />}
                      </button>
                    );
                  })}
                </div>
              )}

              {modalTab === "offers" && (
                <div className="space-y-3" style={{ accentColor: "var(--fc-primary)" }}>
                  <label className="flex items-center gap-3 p-3.5 rounded-2xl border border-fc-border bg-fc-bg cursor-pointer">
                    <input
                      type="checkbox"
                      checked={inStock}
                      onChange={(e) => updateParam("inStock", e.target.checked ? "true" : null)}
                      className="w-4 h-4 cursor-pointer"
                    />
                    <div className="text-xs font-bold text-fc-text">
                      <span>In Stock Ready to Dispatch</span>
                      <p className="text-[11px] font-normal text-fc-text-dim">
                        Immediate 24hr doorstep fulfillment
                      </p>
                    </div>
                  </label>

                  <label className="flex items-center gap-3 p-3.5 rounded-2xl border border-fc-accent/40 bg-fc-badge-bg/70 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={onSale}
                      onChange={(e) => updateParam("onSale", e.target.checked ? "true" : null)}
                      className="w-4 h-4 cursor-pointer"
                    />
                    <div className="text-xs font-bold text-fc-badge-fg">
                      <span>Special Festive Offers (% Off)</span>
                      <p className="text-[11px] font-normal text-fc-badge-fg/80">
                        Curated promotional discounts
                      </p>
                    </div>
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Modal Footer */}
          <div className="px-5 py-3.5 border-t border-fc-border bg-white flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="px-6 py-2.5 rounded-full bg-fc-primary hover:bg-fc-accent text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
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
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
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
