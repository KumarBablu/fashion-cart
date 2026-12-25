"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { normalizeImageUrl } from "@/lib/utils/imageUrl";

type NavCategory = {
  id: string;
  name: string;
  slug: string;
  imageUrl?: string | null;
  parentId?: string | null;
  children?: { id: string; name: string; slug: string; imageUrl?: string | null }[];
};

type NavProduct = {
  id: string;
  name: string;
  slug: string;
  images?: { imageUrl: string; altText?: string | null }[];
  variants?: { price: number | string; compareAtPrice?: number | string | null }[];
  category?: { name: string; slug: string } | null;
};

type MegaTabId = "category" | "price" | "finish" | "occasion";

type TopNavItem = {
  id: string;
  label: string;
  href: string;
  icon: React.ReactNode;
  variant: "icon-grid" | "photo-grid";
  defaultTab: MegaTabId;
  accentQuery?: string;
};

const JEWELLERY_PRICE_LINKS = [
  { label: "Under ₹499", desc: "Everyday & gifting finds", href: "/shop?store=jewellery&maxPrice=499" },
  { label: "₹500 – ₹999", desc: "Statement picks & hoops", href: "/shop?store=jewellery&minPrice=500&maxPrice=999" },
  { label: "₹1,000 – ₹1,999", desc: "Festive kadas & chandbalis", href: "/shop?store=jewellery&minPrice=1000&maxPrice=1999" },
  { label: "₹2,000 – ₹3,499", desc: "Bridal & layered sets", href: "/shop?store=jewellery&minPrice=2000&maxPrice=3499" },
  { label: "₹3,500 & Above", desc: "Grand heirloom ensembles", href: "/shop?store=jewellery&minPrice=3500" },
];

const JEWELLERY_FINISH_LINKS = [
  { label: "Classic Gold Polish", query: "Gold", dot: "radial-gradient(circle at 30% 30%, #FFF4CF, #D4B46A 55%, #9B772C)" },
  { label: "Antique Matte Gold", query: "Antique Gold", dot: "radial-gradient(circle at 30% 30%, #E7D29B, #A88439 60%, #70541B)" },
  { label: "Silver / Rhodium", query: "Silver", dot: "radial-gradient(circle at 30% 30%, #FFFFFF, #D2D6E0 55%, #8991A3)" },
  { label: "Rose Gold Tone", query: "Rose Gold", dot: "radial-gradient(circle at 30% 30%, #FBE2DA, #D6A191 60%, #A76B59)" },
  { label: "Gold & Pearl", query: "Pearl", dot: "radial-gradient(circle at 30% 30%, #FFFFFF, #F2EDE1 60%, #CBB37A)" },
  { label: "Gold & Emerald", query: "Emerald", dot: "radial-gradient(circle at 30% 30%, #86BFA4, #1B6B4F 60%, #C5A059)" },
  { label: "Gold & Ruby", query: "Ruby", dot: "radial-gradient(circle at 30% 30%, #E08A9D, #8F2D43 60%, #C5A059)" },
  { label: "Meenakari Enamel", query: "Meena", dot: "linear-gradient(135deg, #D4B46A, #8F2D43, #1B6B4F, #C9CEDB)" },
];

const JEWELLERY_OCCASION_LINKS = [
  { label: "Bridal & Wedding", desc: "Chokers, haars & complete sets", query: "Bridal" },
  { label: "Sangeet & Festive", desc: "Chandbalis, jhumkas & kadas", query: "Festive" },
  { label: "Cocktail & Evening", desc: "CZ sparkle & rhodium tones", query: "Cocktail" },
  { label: "Work & Daily Poise", desc: "Lightweight studs & rings", query: "Daily" },
  { label: "Celebration Gifting", desc: "Presented in velvet keepsake boxes", query: "Wedding" },
];

const CURATED_VISUAL_TILES = [
  {
    label: "Necklace Sets",
    href: "/shop?store=jewellery&category=necklaces-sets",
    img: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=400&auto=format&fit=crop&q=80",
  },
  {
    label: "Kundan Chokers",
    href: "/shop?store=jewellery&category=kundan-chokers",
    img: "https://images.unsplash.com/photo-1617038260897-41a1f14a8ca0?w=400&auto=format&fit=crop&q=80",
  },
  {
    label: "Temple Haar",
    href: "/shop?store=jewellery&category=temple-haar",
    img: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=400&auto=format&fit=crop&q=80",
  },
  {
    label: "Earrings & Jhumkas",
    href: "/shop?store=jewellery&category=earrings-jhumkas",
    img: "https://images.unsplash.com/photo-1630019852942-f89202989a59?w=400&auto=format&fit=crop&q=80",
  },
  {
    label: "Openable Kadas",
    href: "/shop?store=jewellery&category=bangles-kadas",
    img: "https://images.unsplash.com/photo-1602173574767-37ac01994b2a?w=400&auto=format&fit=crop&q=80",
  },
  {
    label: "Cocktail Rings",
    href: "/shop?store=jewellery&category=rings",
    img: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=400&auto=format&fit=crop&q=80",
  },
];

const TOP_NAV_ITEMS: TopNavItem[] = [
  { id: "all", label: "All Jewellery", href: "/shop?store=jewellery", icon: <AllJewelleryIcon />, variant: "icon-grid", defaultTab: "category" },
  { id: "gold", label: "Gold Polish", href: "/shop?store=jewellery&colour=Gold", icon: <GoldBarIcon />, variant: "icon-grid", defaultTab: "category", accentQuery: "Gold" },
  { id: "silver", label: "Silver & Rhodium", href: "/shop?store=jewellery&colour=Silver", icon: <FacetGemIcon />, variant: "icon-grid", defaultTab: "category", accentQuery: "Silver" },
  { id: "earrings", label: "Earrings", href: "/shop?store=jewellery&category=earrings-jhumkas", icon: <EarringIcon />, variant: "icon-grid", defaultTab: "category" },
  { id: "necklaces", label: "Necklaces", href: "/shop?store=jewellery&category=necklaces-sets", icon: <NecklaceIcon />, variant: "photo-grid", defaultTab: "category" },
  { id: "bangles", label: "Bangles & Kadas", href: "/shop?store=jewellery&category=bangles-kadas", icon: <BangleIcon />, variant: "icon-grid", defaultTab: "category" },
  { id: "rings", label: "Rings", href: "/shop?store=jewellery&category=rings", icon: <RingIcon />, variant: "icon-grid", defaultTab: "category" },
  { id: "bridal", label: "Bridal & Festive", href: "/shop?store=jewellery&occasion=Bridal", icon: <BridalIcon />, variant: "photo-grid", defaultTab: "category" },
  { id: "gifting", label: "Gifting", href: "/shop?store=jewellery&onSale=true", icon: <GiftIcon />, variant: "icon-grid", defaultTab: "price" },
  { id: "under999", label: "Under ₹999", href: "/shop?store=jewellery&maxPrice=999", icon: <SparkTagIcon />, variant: "icon-grid", defaultTab: "price" },
];

export default function JewelleryCategoryNav({
  categories = [],
  featuredProducts = [],
  activeCategorySlug,
}: {
  categories?: NavCategory[];
  featuredProducts?: NavProduct[];
  activeCategorySlug?: string | null;
}) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<MegaTabId>("category");
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const navScrollRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const syncScrollIndicators = () => {
    const el = navScrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    syncScrollIndicators();
    window.addEventListener("resize", syncScrollIndicators);
    return () => window.removeEventListener("resize", syncScrollIndicators);
  }, []);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!openMenuId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenuId(null);
    };
    const onClickOutside = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onClickOutside);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onClickOutside);
    };
  }, [openMenuId]);

  function openItem(item: TopNavItem) {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setOpenMenuId(item.id);
    setActiveTab(item.defaultTab);
  }

  function scheduleClose() {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => setOpenMenuId(null), 160);
  }

  function cancelClose() {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }

  // Flatten real categories (parents + children) for the clean icon grid
  const rootCats = categories.filter((c) => !c.parentId && c.slug !== "jewellery");
  const allFlatCategories: { id: string; name: string; slug: string; imageUrl?: string | null }[] = [];
  for (const root of rootCats) {
    allFlatCategories.push({ id: root.id, name: root.name, slug: root.slug, imageUrl: root.imageUrl });
    if (root.children && root.children.length > 0) {
      for (const child of root.children) {
        allFlatCategories.push({ id: child.id, name: child.name, slug: child.slug, imageUrl: child.imageUrl || root.imageUrl });
      }
    }
  }

  const activeItem = openMenuId ? TOP_NAV_ITEMS.find((i) => i.id === openMenuId) : null;
  const spotlightProduct = featuredProducts[0];

  const visualTiles =
    allFlatCategories.length >= 4
      ? allFlatCategories.slice(0, 7).map((cat, idx) => ({
          label: cat.name,
          href: `/shop?store=jewellery&category=${cat.slug}`,
          img: normalizeImageUrl(cat.imageUrl) || CURATED_VISUAL_TILES[idx % CURATED_VISUAL_TILES.length].img,
        }))
      : CURATED_VISUAL_TILES;

  const isNavItemActive = (item: TopNavItem) => {
    if (openMenuId === item.id) return true;
    if (!activeCategorySlug) return false;
    return item.href.includes(`category=${activeCategorySlug}`);
  };

  return (
    <nav
      ref={containerRef}
      aria-label="Jewellery Collections Navigation"
      onMouseLeave={scheduleClose}
      className="relative z-30 w-full bg-white/95 backdrop-blur-md border-b border-[#E0E3EB] shadow-[0_2px_10px_rgba(27,30,38,0.03)]"
    >
      {/* Top horizontal icon strip */}
      <div className="relative mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => navScrollRef.current?.scrollBy({ left: -200, behavior: "smooth" })}
            aria-label="Scroll jewellery categories left"
            className="absolute left-1 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-white/95 border border-[#D8DCE6] text-[#1E232E] shadow-sm flex items-center justify-center text-xs font-bold hover:border-[#B89348] transition-all cursor-pointer"
          >
            ‹
          </button>
        )}

        <div
          ref={navScrollRef}
          onScroll={syncScrollIndicators}
          className="flex items-center justify-start xl:justify-between gap-0.5 sm:gap-1 overflow-x-auto no-scrollbar scroll-smooth"
        >
          {TOP_NAV_ITEMS.map((item) => {
            const active = isNavItemActive(item);
            return (
              <div
                key={item.id}
                className="shrink-0"
                onMouseEnter={() => openItem(item)}
              >
                <Link
                  href={item.href}
                  prefetch={true}
                  onFocus={() => openItem(item)}
                  className={`relative flex items-center gap-1.5 px-2 xl:px-2.5 py-3 text-[11.5px] xl:text-[12.5px] whitespace-nowrap transition-colors ${
                    active
                      ? "text-[#1E232E] font-bold"
                      : "text-[#4E5566] hover:text-[#1E232E] font-medium"
                  }`}
                >
                  <span
                    className={`transition-colors ${
                      active ? "text-[#B89348]" : "text-[#8D94A5]"
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                  {/* Dual-tone Gold & Silver active underline */}
                  <span
                    className={`absolute bottom-0 inset-x-2 h-[2.5px] rounded-full transition-all duration-200 ${
                      active
                        ? "opacity-100 bg-gradient-to-r from-[#B89348] via-[#E5D3A3] to-[#9CA3B2]"
                        : "opacity-0"
                    }`}
                  />
                </Link>
              </div>
            );
          })}
        </div>

        {canScrollRight && (
          <button
            type="button"
            onClick={() => navScrollRef.current?.scrollBy({ left: 200, behavior: "smooth" })}
            aria-label="Scroll jewellery categories right"
            className="absolute right-1 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-white/95 border border-[#D8DCE6] text-[#1E232E] shadow-sm flex items-center justify-center text-xs font-bold hover:border-[#B89348] transition-all cursor-pointer"
          >
            ›
          </button>
        )}
      </div>

      {/* Split Tabbed Mega-Menu Panel (Desktop) */}
      {activeItem && (
        <div
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
          className="hidden lg:block absolute left-0 right-0 top-full z-40 bg-white border-b border-[#E0E3EB] shadow-[0_24px_48px_-14px_rgba(27,30,38,0.16)] animate-in fade-in duration-150"
        >
          <div className="mx-auto max-w-7xl px-6 lg:px-8 py-7">
            <div className="grid grid-cols-12 gap-8 items-start">
              {/* Left Sidebar Filter Tabs (Soft Champagne-Silver Active Pill) */}
              <div className="col-span-2 space-y-1 pr-2">
                {(
                  [
                    { id: "category", label: "Category" },
                    { id: "price", label: "Price" },
                    { id: "finish", label: "Metal & Finish" },
                    { id: "occasion", label: "Occasion" },
                  ] as { id: MegaTabId; label: string }[]
                ).map((tab) => {
                  const isTab = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onMouseEnter={() => setActiveTab(tab.id)}
                      onClick={() => setActiveTab(tab.id)}
                      className={`w-full text-left px-4 py-2.5 rounded-xl text-[13px] transition-all cursor-pointer ${
                        isTab
                          ? "bg-gradient-to-r from-[#F6EFE0] via-[#F2F3F7] to-[#FFFFFF] text-[#1E232E] font-bold border border-[#E3D8BE] shadow-[0_2px_8px_rgba(184,147,72,0.10)]"
                          : "text-[#5B6273] hover:text-[#1E232E] hover:bg-[#F5F6FA] font-medium border border-transparent"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Center Options Grid */}
              <div className="col-span-7 xl:col-span-8 min-h-[210px] border-l border-[#E7E9F0] pl-8">
                {activeTab === "category" && activeItem.variant === "photo-grid" ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#7B8294]">
                        Explore {activeItem.label}
                      </span>
                      <Link
                        href={activeItem.href}
                        onClick={() => setOpenMenuId(null)}
                        className="text-xs font-bold text-[#9A7732] hover:text-[#1E232E] transition-colors"
                      >
                        View All →
                      </Link>
                    </div>
                    <div className="grid grid-cols-4 xl:grid-cols-6 gap-4">
                      {visualTiles.slice(0, 6).map((tile) => (
                        <Link
                          key={tile.label}
                          href={tile.href}
                          onClick={() => setOpenMenuId(null)}
                          className="group flex flex-col items-center text-center space-y-2"
                        >
                          <div className="relative w-full aspect-square rounded-2xl overflow-hidden bg-[#F2F3F7] border border-[#E0E3EB] group-hover:border-[#C5A059] shadow-2xs transition-all">
                            <Image
                              src={tile.img}
                              alt={tile.label}
                              fill
                              sizes="140px"
                              className="object-cover group-hover:scale-108 transition-transform duration-500"
                            />
                          </div>
                          <span className="text-[12px] font-medium text-[#1E232E] group-hover:text-[#9A7732] leading-snug line-clamp-2 transition-colors">
                            {tile.label}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                ) : activeTab === "category" ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#7B8294]">
                        Shop {activeItem.label} by Type
                      </span>
                      <Link
                        href={activeItem.href}
                        onClick={() => setOpenMenuId(null)}
                        className="text-xs font-bold text-[#9A7732] hover:text-[#1E232E] transition-colors"
                      >
                        Browse All →
                      </Link>
                    </div>
                    <div className="grid grid-cols-3 gap-x-8 gap-y-4">
                      <Link
                        href={activeItem.href}
                        onClick={() => setOpenMenuId(null)}
                        className="group flex items-center gap-3.5 py-1"
                      >
                        <span className="w-10 h-10 rounded-full bg-gradient-to-br from-[#F7F1E2] to-[#ECEEF4] border border-[#E0E3EB] group-hover:border-[#C5A059] flex items-center justify-center text-[#B89348] shrink-0 transition-all">
                          {activeItem.icon}
                        </span>
                        <span className="text-[13px] font-semibold text-[#1E232E] group-hover:text-[#9A7732] transition-colors">
                          All {activeItem.label}
                        </span>
                      </Link>

                      {(allFlatCategories.length > 0 ? allFlatCategories : visualTiles.map((t, i) => ({ id: String(i), name: t.label, slug: "", href: t.href, imageUrl: t.img }))).slice(0, 8).map((cat: any, idx) => {
                        const targetHref = cat.href
                          ? cat.href
                          : activeItem.accentQuery
                          ? `/shop?store=jewellery&category=${cat.slug}&colour=${encodeURIComponent(activeItem.accentQuery)}`
                          : `/shop?store=jewellery&category=${cat.slug}`;
                        const thumb = normalizeImageUrl(cat.imageUrl);
                        return (
                          <Link
                            key={cat.id || idx}
                            href={targetHref}
                            onClick={() => setOpenMenuId(null)}
                            className="group flex items-center gap-3.5 py-1"
                          >
                            <span className="relative w-10 h-10 rounded-full overflow-hidden bg-[#F3F4F8] border border-[#E0E3EB] group-hover:border-[#C5A059] flex items-center justify-center shrink-0 transition-all">
                              {thumb ? (
                                <Image src={thumb} alt={cat.name} fill sizes="40px" className="object-cover" />
                              ) : (
                                <span className="text-[#9A7732]">
                                  <FacetGemIcon />
                                </span>
                              )}
                            </span>
                            <span className="text-[13px] font-medium text-[#3E4556] group-hover:text-[#1E232E] group-hover:font-semibold transition-colors line-clamp-1">
                              {cat.name}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ) : activeTab === "price" ? (
                  <div className="space-y-4">
                    <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#7B8294] block">
                      Shop by Price Range
                    </span>
                    <div className="grid grid-cols-2 xl:grid-cols-3 gap-3.5">
                      {JEWELLERY_PRICE_LINKS.map((p) => (
                        <Link
                          key={p.label}
                          href={p.href}
                          onClick={() => setOpenMenuId(null)}
                          className="group p-4 rounded-2xl bg-[#F9F9FB] hover:bg-gradient-to-br hover:from-[#FAF5E9] hover:to-[#F1F2F6] border border-[#E4E7EE] hover:border-[#C5A059] transition-all"
                        >
                          <p className="font-mono text-sm font-bold text-[#1E232E] group-hover:text-[#9A7732]">
                            {p.label}
                          </p>
                          <p className="text-[11px] text-[#7B8294] mt-0.5">{p.desc}</p>
                        </Link>
                      ))}
                    </div>
                  </div>
                ) : activeTab === "finish" ? (
                  <div className="space-y-4">
                    <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#7B8294] block">
                      Metal Plating &amp; Finish Tones
                    </span>
                    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
                      {JEWELLERY_FINISH_LINKS.map((f) => (
                        <Link
                          key={f.label}
                          href={`/shop?store=jewellery&colour=${encodeURIComponent(f.query)}`}
                          onClick={() => setOpenMenuId(null)}
                          className="group flex items-center gap-3 p-3 rounded-2xl bg-[#F9F9FB] hover:bg-white border border-[#E4E7EE] hover:border-[#C5A059] shadow-2xs transition-all"
                        >
                          <span
                            className="w-7 h-7 rounded-full shrink-0 border border-black/10 shadow-inner"
                            style={{ background: f.dot }}
                          />
                          <span className="text-xs font-semibold text-[#1E232E] group-hover:text-[#9A7732] leading-tight">
                            {f.label}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#7B8294] block">
                      Curated by Occasion
                    </span>
                    <div className="grid grid-cols-2 xl:grid-cols-3 gap-3.5">
                      {JEWELLERY_OCCASION_LINKS.map((o) => (
                        <Link
                          key={o.label}
                          href={`/shop?store=jewellery&occasion=${encodeURIComponent(o.query)}`}
                          onClick={() => setOpenMenuId(null)}
                          className="group p-4 rounded-2xl bg-[#F9F9FB] hover:bg-gradient-to-br hover:from-[#FAF5E9] hover:to-[#F1F2F6] border border-[#E4E7EE] hover:border-[#C5A059] transition-all"
                        >
                          <p className="text-[13px] font-bold text-[#1E232E] group-hover:text-[#9A7732]">
                            {o.label}
                          </p>
                          <p className="text-[11px] text-[#7B8294] mt-0.5">{o.desc}</p>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Right Mini Spotlight Card (Real Product or Brand Craft Note) */}
              <div className="col-span-3 xl:col-span-2 hidden lg:block">
                {spotlightProduct ? (
                  <Link
                    href={`/products/${spotlightProduct.slug}?store=jewellery`}
                    onClick={() => setOpenMenuId(null)}
                    className="group block rounded-2xl overflow-hidden border border-[#E0E3EB] hover:border-[#C5A059] bg-gradient-to-b from-[#FAF8F2] to-[#F2F3F7] p-3 space-y-2.5 transition-all shadow-2xs"
                  >
                    <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-white">
                      <Image
                        src={
                          normalizeImageUrl(spotlightProduct.images?.[0]?.imageUrl) ||
                          "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=400&auto=format&fit=crop&q=80"
                        }
                        alt={spotlightProduct.name}
                        fill
                        sizes="200px"
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                    <div>
                      <span className="text-[9px] font-extrabold uppercase tracking-[0.18em] text-[#9A7732] block">
                        Atelier Spotlight
                      </span>
                      <p className="text-[11px] font-bold text-[#1E232E] line-clamp-1 mt-0.5">
                        {spotlightProduct.name}
                      </p>
                    </div>
                  </Link>
                ) : (
                  <div className="rounded-2xl border border-[#E0E3EB] bg-gradient-to-br from-[#FAF7EF] via-white to-[#EEF0F5] p-5 space-y-2 text-center">
                    <div className="w-10 h-10 mx-auto rounded-full metal-orb-gold opacity-90" />
                    <p className="font-display text-sm font-bold text-[#1E232E]">Gold &amp; Silver Edit</p>
                    <p className="text-[11px] text-[#7B8294] leading-relaxed">
                      Quality-checked finishes packed in anti-tarnish velvet boxes.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}

/* Original Minimalist Stroke Icons (16x16) */
function AllJewelleryIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 7c0 5 3 9 7 9s7-4 7-9" />
      <circle cx="12" cy="18.5" r="2" />
      <path d="M8 5h8" />
    </svg>
  );
}

function GoldBarIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 17h14l-2.2-6H7.2L5 17Z" />
      <path d="M9 11l1.5-4h3l1.5 4" />
    </svg>
  );
}

function FacetGemIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 4h12l4 6-10 10L2 10l4-6Z" />
      <path d="M2 10h20" />
      <path d="M12 20 8 10l4-6 4 6-4 10Z" />
    </svg>
  );
}

function EarringIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="6" r="1.8" />
      <path d="M8 8v3" />
      <path d="M5.5 14a2.5 2.5 0 0 1 5 0v2.5h-5V14Z" />
      <circle cx="16" cy="6" r="1.8" />
      <path d="M16 8v3" />
      <path d="M13.5 14a2.5 2.5 0 0 1 5 0v2.5h-5V14Z" />
    </svg>
  );
}

function NecklaceIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 5c1 8 4 12 8 12s7-4 8-12" />
      <path d="m12 17 2 3-2 2-2-2 2-3Z" />
    </svg>
  );
}

function BangleIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="5" />
    </svg>
  );
}

function RingIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="14" r="6" />
      <path d="M9.5 6.5 12 3l2.5 3.5-2.5 2-2.5-2Z" />
    </svg>
  );
}

function BridalIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="m3 8 4 4 5-6 5 6 4-4-2 10H5L3 8Z" />
      <path d="M5 20h14" />
    </svg>
  );
}

function GiftIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M12 8v13" />
      <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
      <path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5" />
    </svg>
  );
}

function SparkTagIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2L12 3Z" />
    </svg>
  );
}
