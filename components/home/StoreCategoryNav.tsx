"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { normalizeImageUrl } from "@/lib/utils/imageUrl";

export type NavCategory = {
  id: string;
  name: string;
  slug: string;
  imageUrl?: string | null;
  parentId?: string | null;
  children?: { id: string; name: string; slug: string; imageUrl?: string | null }[];
};

export type NavProduct = {
  id: string;
  name: string;
  slug: string;
  images?: { imageUrl: string; altText?: string | null }[];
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
  deptSlug?: string;
};

const JEWELLERY_PRICE_LINKS = [
  { label: "Under ₹499", desc: "Everyday & gifting finds", href: "/shop?store=jewellery&maxPrice=499" },
  { label: "₹500 – ₹999", desc: "Statement picks & hoops", href: "/shop?store=jewellery&minPrice=500&maxPrice=999" },
  { label: "₹1,000 – ₹1,999", desc: "Festive kadas & chandbalis", href: "/shop?store=jewellery&minPrice=1000&maxPrice=1999" },
  { label: "₹2,000 – ₹3,499", desc: "Bridal & layered sets", href: "/shop?store=jewellery&minPrice=2000&maxPrice=3499" },
  { label: "₹3,500 & Above", desc: "Grand heirloom ensembles", href: "/shop?store=jewellery&minPrice=3500" },
];

const GARMENTS_PRICE_LINKS = [
  { label: "Under ₹999", desc: "Everyday cotton & linen picks", href: "/shop?maxPrice=999" },
  { label: "₹1,000 – ₹1,999", desc: "Embroidered kurtis & shirts", href: "/shop?minPrice=1000&maxPrice=1999" },
  { label: "₹2,000 – ₹3,499", desc: "French linen sets & dresses", href: "/shop?minPrice=2000&maxPrice=3499" },
  { label: "₹3,500 – ₹5,999", desc: "Festive silks & velvet edits", href: "/shop?minPrice=3500&maxPrice=5999" },
  { label: "₹6,000 & Above", desc: "Signature bridal & couture weaves", href: "/shop?minPrice=6000" },
];

const JEWELLERY_FINISH_LINKS = [
  { label: "Classic Gold Polish", query: "Gold", param: "colour", dot: "radial-gradient(circle at 30% 30%, #FFF4CF, #D4B46A 55%, #9B772C)" },
  { label: "Antique Matte Gold", query: "Antique Gold", param: "colour", dot: "radial-gradient(circle at 30% 30%, #E7D29B, #A88439 60%, #70541B)" },
  { label: "Silver / Rhodium", query: "Silver", param: "colour", dot: "radial-gradient(circle at 30% 30%, #FFFFFF, #D2D6E0 55%, #8991A3)" },
  { label: "Rose Gold Tone", query: "Rose Gold", param: "colour", dot: "radial-gradient(circle at 30% 30%, #FBE2DA, #D6A191 60%, #A76B59)" },
  { label: "Gold & Pearl", query: "Pearl", param: "colour", dot: "radial-gradient(circle at 30% 30%, #FFFFFF, #F2EDE1 60%, #CBB37A)" },
  { label: "Gold & Emerald", query: "Emerald", param: "colour", dot: "radial-gradient(circle at 30% 30%, #86BFA4, #1B6B4F 60%, #C5A059)" },
  { label: "Gold & Ruby", query: "Ruby", param: "colour", dot: "radial-gradient(circle at 30% 30%, #E08A9D, #8F2D43 60%, #C5A059)" },
  { label: "Meenakari Enamel", query: "Meena", param: "colour", dot: "linear-gradient(135deg, #D4B46A, #8F2D43, #1B6B4F, #C9CEDB)" },
];

const GARMENTS_FABRIC_LINKS = [
  { label: "Mulberry & Zari Silk", query: "Silk", param: "q", dot: "radial-gradient(circle at 30% 30%, #F9E5D2, #A45D3D 60%, #5E2914)" },
  { label: "Pure French Linen", query: "Linen", param: "q", dot: "radial-gradient(circle at 30% 30%, #FAF6EE, #D5CAB8 60%, #9E9280)" },
  { label: "Royal Micro-Velvet", query: "Velvet", param: "q", dot: "radial-gradient(circle at 30% 30%, #B35568, #6D1D31 60%, #2D0914)" },
  { label: "Supima Cotton", query: "Cotton", param: "q", dot: "radial-gradient(circle at 30% 30%, #FFFFFF, #E5E8EF 60%, #B8C0CF)" },
  { label: "Midnight Royal Navy", query: "Navy", param: "colour", dot: "radial-gradient(circle at 30% 30%, #3E547A, #1B2C4A 55%, #0C1524)" },
  { label: "Crimson & Wine", query: "Red", param: "colour", dot: "radial-gradient(circle at 30% 30%, #D96B7D, #9B2C3E 60%, #54141F)" },
  { label: "Emerald & Sage", query: "Green", param: "colour", dot: "radial-gradient(circle at 30% 30%, #86BFA4, #3D6B5E 60%, #1F3F36)" },
  { label: "Warm Ivory & Gold", query: "Ivory", param: "colour", dot: "radial-gradient(circle at 30% 30%, #FFFDF8, #EFE5D3 60%, #C6A47E)" },
];

const JEWELLERY_OCCASION_LINKS = [
  { label: "Bridal & Wedding", desc: "Chokers, haars & complete sets", query: "Bridal" },
  { label: "Sangeet & Festive", desc: "Chandbalis, jhumkas & kadas", query: "Festive" },
  { label: "Cocktail & Evening", desc: "CZ sparkle & rhodium tones", query: "Cocktail" },
  { label: "Work & Daily Poise", desc: "Lightweight studs & rings", query: "Daily" },
  { label: "Celebration Gifting", desc: "Presented in velvet keepsake boxes", query: "Wedding" },
];

const GARMENTS_OCCASION_LINKS = [
  { label: "Festive & Gala", desc: "Zardozi kurtis, silk sarees & velvet sets", query: "Festive" },
  { label: "Bridal & Wedding", desc: "Grand Anarkalis, banarasi & ceremony edits", query: "Wedding" },
  { label: "Office & Sartorial", desc: "Tailored French linen & Mandarin shirts", query: "Work" },
  { label: "Evening Cocktail", desc: "Liquid satin dresses & contemporary chic", query: "Party" },
  { label: "Everyday Comfort", desc: "Breathable cottons, tunics & co-ords", query: "Casual" },
];

const CURATED_JEWELLERY_TILES = [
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

const CURATED_GARMENT_TILES = [
  {
    label: "Mulberry Silk Sarees",
    href: "/shop?category=women-sarees",
    img: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=400&auto=format&fit=crop&q=80",
  },
  {
    label: "Embroidered Kurtis",
    href: "/shop?category=women-kurtis",
    img: "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=400&auto=format&fit=crop&q=80",
  },
  {
    label: "Anarkali & Gowns",
    href: "/shop?category=women-dresses",
    img: "https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?w=400&auto=format&fit=crop&q=80",
  },
  {
    label: "French Linen Shirts",
    href: "/shop?category=men-shirts",
    img: "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&auto=format&fit=crop&q=80",
  },
  {
    label: "Mandarin Collar",
    href: "/shop?category=men",
    img: "https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?w=400&auto=format&fit=crop&q=80",
  },
  {
    label: "Cocktail & Evening",
    href: "/shop?category=western",
    img: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=400&auto=format&fit=crop&q=80",
  },
];

const JEWELLERY_NAV_ITEMS: TopNavItem[] = [
  { id: "all", label: "All Jewellery", href: "/shop?store=jewellery", icon: <AllJewelleryIcon />, variant: "icon-grid", defaultTab: "category" },
  { id: "gold", label: "Gold Polish", href: "/shop?store=jewellery&colour=Gold", icon: <GoldBarIcon />, variant: "icon-grid", defaultTab: "category", accentQuery: "Gold" },
  { id: "silver", label: "Silver & Rhodium", href: "/shop?store=jewellery&colour=Silver", icon: <FacetGemIcon />, variant: "icon-grid", defaultTab: "category", accentQuery: "Silver" },
  { id: "earrings", label: "Earrings", href: "/shop?store=jewellery&category=earrings-jhumkas", deptSlug: "earrings-jhumkas", icon: <EarringIcon />, variant: "icon-grid", defaultTab: "category" },
  { id: "necklaces", label: "Necklaces", href: "/shop?store=jewellery&category=necklaces-sets", deptSlug: "necklaces-sets", icon: <NecklaceIcon />, variant: "photo-grid", defaultTab: "category" },
  { id: "bangles", label: "Bangles & Kadas", href: "/shop?store=jewellery&category=bangles-kadas", deptSlug: "bangles-kadas", icon: <BangleIcon />, variant: "icon-grid", defaultTab: "category" },
  { id: "rings", label: "Rings", href: "/shop?store=jewellery&category=rings", deptSlug: "rings", icon: <RingIcon />, variant: "icon-grid", defaultTab: "category" },
  { id: "bridal", label: "Bridal & Festive", href: "/shop?store=jewellery&occasion=Bridal", icon: <BridalIcon />, variant: "photo-grid", defaultTab: "category" },
  { id: "gifting", label: "Gifting", href: "/shop?store=jewellery&onSale=true", icon: <GiftIcon />, variant: "icon-grid", defaultTab: "price" },
  { id: "under999", label: "Under ₹999", href: "/shop?store=jewellery&maxPrice=999", icon: <SparkTagIcon />, variant: "icon-grid", defaultTab: "price" },
];

function getDepartmentIcon(slug: string, name: string) {
  const s = `${slug} ${name}`.toLowerCase();
  if (s.includes("men") && !s.includes("women")) return <ShirtCollarIcon />;
  if (s.includes("kid")) return <SparkTagIcon />;
  if (s.includes("west") || s.includes("cocktail")) return <ContemporaryDressIcon />;
  return <HangerSilkIcon />;
}

function getJewelleryDepartmentIcon(slug: string, name: string) {
  const s = `${slug} ${name}`.toLowerCase();
  if (s.includes("earring") || s.includes("jhumka") || s.includes("stud") || s.includes("chandbali")) return <EarringIcon />;
  if (s.includes("necklace") || s.includes("haar") || s.includes("choker") || s.includes("pendant")) return <NecklaceIcon />;
  if (s.includes("bangle") || s.includes("kada") || s.includes("bracelet")) return <BangleIcon />;
  if (s.includes("ring")) return <RingIcon />;
  if (s.includes("nath") || s.includes("bridal") || s.includes("tikka")) return <BridalIcon />;
  return <SparkTagIcon />;
}

export default function StoreCategoryNav({
  store = "garments",
  categories = [],
  featuredProducts = [],
  activeCategorySlug,
  segment,
}: {
  store?: "garments" | "jewellery";
  categories?: NavCategory[];
  featuredProducts?: NavProduct[];
  activeCategorySlug?: string | null;
  segment?: string | null;
}) {
  const isJewellery = store === "jewellery";
  const withJewellerySegment = (href: string) => {
    if (!isJewellery || !segment || !href.startsWith("/shop")) return href;
    if (href.includes("segment=")) return href;
    return href.includes("?") ? `${href}&segment=${encodeURIComponent(segment)}` : `${href}?segment=${encodeURIComponent(segment)}`;
  };
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<MegaTabId>("category");
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const navScrollRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const rootCats = categories.filter(
    (c) => !c.parentId && c.slug !== "jewellery" && c.slug !== "garments"
  );

  // Build top horizontal strip items: when inside a specific jewellery collection (Gold / Silver / Artificial),
  // dynamically reflect ONLY the categories available in that collection rather than hardcoded Artificial categories.
  const segmentDisplayLabel =
    segment === "gold"
      ? "Gold"
      : segment === "silver"
      ? "Silver"
      : segment === "artificial"
      ? "Artificial"
      : null;

  const topNavItems: TopNavItem[] = isJewellery
    ? segment
      ? [
          {
            id: "all",
            label: `All ${segmentDisplayLabel ?? "Collection"}`,
            href: withJewellerySegment("/shop?store=jewellery"),
            icon: <AllJewelleryIcon />,
            variant: rootCats.length > 0 ? "photo-grid" : "icon-grid",
            defaultTab: "category",
          },
          ...rootCats.map((dept) => ({
            id: `dept-${dept.slug}`,
            label: dept.name,
            href: withJewellerySegment(`/shop?store=jewellery&category=${dept.slug}`),
            deptSlug: dept.slug,
            icon: getJewelleryDepartmentIcon(dept.slug, dept.name),
            variant:
              dept.children && dept.children.length > 0 ? ("photo-grid" as const) : ("icon-grid" as const),
            defaultTab: "category" as const,
          })),
          {
            id: "bridal",
            label: "Bridal & Festive",
            href: withJewellerySegment("/shop?store=jewellery&occasion=Bridal"),
            icon: <BridalIcon />,
            variant: "photo-grid",
            defaultTab: "occasion",
          },
          {
            id: "gifting",
            label: "Special Offers",
            href: withJewellerySegment("/shop?store=jewellery&onSale=true"),
            icon: <GiftIcon />,
            variant: "icon-grid",
            defaultTab: "price",
          },
          ...(segment === "artificial"
            ? [
                {
                  id: "under999",
                  label: "Under ₹999",
                  href: withJewellerySegment("/shop?store=jewellery&maxPrice=999"),
                  icon: <SparkTagIcon />,
                  variant: "icon-grid" as const,
                  defaultTab: "price" as MegaTabId,
                },
              ]
            : []),
        ]
      : JEWELLERY_NAV_ITEMS.map((item) => ({
          ...item,
          href: withJewellerySegment(item.href),
        }))
    : [
        {
          id: "all",
          label: "All Apparel",
          href: "/shop",
          icon: <AtelierRackIcon />,
          variant: "photo-grid",
          defaultTab: "category",
        },
        ...rootCats.map((dept) => ({
          id: `dept-${dept.slug}`,
          label: dept.name,
          href: `/shop?category=${dept.slug}`,
          deptSlug: dept.slug,
          icon: getDepartmentIcon(dept.slug, dept.name),
          variant:
            dept.children && dept.children.length > 0 ? ("photo-grid" as const) : ("icon-grid" as const),
          defaultTab: "category" as const,
        })),
        {
          id: "silk",
          label: "Pure Silk & Ethnic",
          href: "/shop?q=Silk",
          icon: <FabricRollIcon />,
          variant: "icon-grid",
          defaultTab: "finish",
          accentQuery: "Silk",
        },
        {
          id: "festive",
          label: "Festive & Gala",
          href: "/shop?occasion=Festive",
          icon: <BridalIcon />,
          variant: "photo-grid",
          defaultTab: "occasion",
        },
        {
          id: "under1999",
          label: "Under ₹1,999",
          href: "/shop?maxPrice=1999",
          icon: <SparkTagIcon />,
          variant: "icon-grid",
          defaultTab: "price",
        },
        {
          id: "offers",
          label: "Special Offers",
          href: "/shop?onSale=true",
          icon: <GiftIcon />,
          variant: "icon-grid",
          defaultTab: "price",
        },
      ];

  const syncScrollIndicators = () => {
    const el = navScrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    syncScrollIndicators();
    const raf = window.requestAnimationFrame(syncScrollIndicators);
    const el = navScrollRef.current;
    let ro: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(syncScrollIndicators);
      ro.observe(el);
    }
    window.addEventListener("resize", syncScrollIndicators);
    return () => {
      window.cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", syncScrollIndicators);
    };
  }, [topNavItems.length]);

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

  // Flatten real categories (parents + children) for icon grids
  const allFlatCategories: { id: string; name: string; slug: string; imageUrl?: string | null }[] = [];
  for (const root of rootCats) {
    allFlatCategories.push({ id: root.id, name: root.name, slug: root.slug, imageUrl: root.imageUrl });
    if (root.children && root.children.length > 0) {
      for (const child of root.children) {
        allFlatCategories.push({
          id: child.id,
          name: child.name,
          slug: child.slug,
          imageUrl: child.imageUrl || root.imageUrl,
        });
      }
    }
  }

  const activeItem = openMenuId ? topNavItems.find((i) => i.id === openMenuId) : null;
  const spotlightProduct = featuredProducts[0];
  const fallbackTileSet = (isJewellery ? CURATED_JEWELLERY_TILES : CURATED_GARMENT_TILES).map((t) => ({
    ...t,
    href: withJewellerySegment(t.href),
  }));
  const storeQueryPrefix = isJewellery
    ? segment
      ? `/shop?store=jewellery&segment=${encodeURIComponent(segment)}`
      : "/shop?store=jewellery"
    : "/shop";
  const productQuerySuffix = isJewellery ? "?store=jewellery" : "";

  // Scoped categories & tiles for the currently hovered top nav item
  const scopedRoot = activeItem?.deptSlug
    ? rootCats.find((r) => r.slug === activeItem.deptSlug)
    : null;
  const scopedCategoryPool =
    scopedRoot && scopedRoot.children && scopedRoot.children.length > 0
      ? scopedRoot.children.map((c) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          imageUrl: c.imageUrl || scopedRoot.imageUrl,
        }))
      : allFlatCategories;

  const visualTiles =
    scopedCategoryPool.length >= (isJewellery && segment ? 1 : 2)
      ? scopedCategoryPool.slice(0, 6).map((cat, idx) => ({
          label: cat.name,
          href: `${storeQueryPrefix}${isJewellery ? "&" : "?"}category=${cat.slug}`,
          img:
            normalizeImageUrl(cat.imageUrl) ||
            normalizeImageUrl(spotlightProduct?.images?.[0]?.imageUrl) ||
            fallbackTileSet[idx % fallbackTileSet.length].img,
        }))
      : isJewellery && segment
      ? []
      : fallbackTileSet;

  const isNavItemActive = (item: TopNavItem) => {
    if (openMenuId === item.id) return true;
    if (!activeCategorySlug) return false;
    return item.href.includes(`category=${activeCategorySlug}`);
  };

  const priceLinks = (isJewellery ? JEWELLERY_PRICE_LINKS : GARMENTS_PRICE_LINKS).map((p) => ({
    ...p,
    href: withJewellerySegment(p.href),
  }));
  const materialLinks = isJewellery ? JEWELLERY_FINISH_LINKS : GARMENTS_FABRIC_LINKS;
  const occasionLinks = isJewellery ? JEWELLERY_OCCASION_LINKS : GARMENTS_OCCASION_LINKS;

  const spotlightFallbackImg = isJewellery
    ? "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=400&auto=format&fit=crop&q=80"
    : "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=400&auto=format&fit=crop&q=80";

  return (
    <nav
      ref={containerRef}
      aria-label={isJewellery ? "Jewellery Collections Navigation" : "Garments Collections Navigation"}
      onMouseLeave={scheduleClose}
      className={`relative z-30 w-full backdrop-blur-md border-b ${
        isJewellery
          ? "bg-white/95 border-[#E0E3EB] shadow-[0_2px_10px_rgba(27,30,38,0.03)]"
          : "bg-[#FCFBF8]/95 border-[#E5DFD5] shadow-[0_2px_10px_rgba(17,29,50,0.03)]"
      }`}
    >
      {/* Top Horizontal Icon Strip */}
      <div className="relative mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => navScrollRef.current?.scrollBy({ left: -200, behavior: "smooth" })}
            aria-label={`Scroll ${store} categories left`}
            className={`absolute left-1 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-white/95 border shadow-sm flex items-center justify-center text-xs font-bold transition-all cursor-pointer ${
              isJewellery
                ? "border-[#D8DCE6] text-[#1E232E] hover:border-[#B89348]"
                : "border-[#E5DFD5] text-[#111D32] hover:border-[#A45D3D]"
            }`}
          >
            ‹
          </button>
        )}

        <div
          ref={navScrollRef}
          onScroll={syncScrollIndicators}
          className="flex items-center justify-start xl:justify-between gap-0.5 sm:gap-1 overflow-x-auto no-scrollbar scroll-smooth"
        >
          {topNavItems.map((item) => {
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
                      ? isJewellery
                        ? "text-[#1E232E] font-bold"
                        : "text-[#111D32] font-bold"
                      : isJewellery
                      ? "text-[#4E5566] hover:text-[#1E232E] font-medium"
                      : "text-[#475063] hover:text-[#111D32] font-medium"
                  }`}
                >
                  <span
                    className={`transition-colors ${
                      active
                        ? isJewellery
                          ? "text-[#B89348]"
                          : "text-[#A45D3D]"
                        : isJewellery
                        ? "text-[#8D94A5]"
                        : "text-[#7A8294]"
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                  {/* Dual-Tone / Store Signature Active Underline */}
                  <span
                    className={`absolute bottom-0 inset-x-2 h-[2.5px] rounded-full transition-all duration-200 ${
                      active
                        ? isJewellery
                          ? "opacity-100 bg-gradient-to-r from-[#B89348] via-[#E5D3A3] to-[#9CA3B2]"
                          : "opacity-100 bg-gradient-to-r from-[#111D32] via-[#E6C4AD] to-[#A45D3D]"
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
            aria-label={`Scroll ${store} categories right`}
            className={`absolute right-1 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-white/95 border shadow-sm flex items-center justify-center text-xs font-bold transition-all cursor-pointer ${
              isJewellery
                ? "border-[#D8DCE6] text-[#1E232E] hover:border-[#B89348]"
                : "border-[#E5DFD5] text-[#111D32] hover:border-[#A45D3D]"
            }`}
          >
            ›
          </button>
        )}
      </div>

      {/* Split Tabbed Mega-Menu Dropdown Panel (Desktop) */}
      {activeItem && (
        <div
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
          className={`hidden lg:block absolute left-0 right-0 top-full z-40 bg-white border-b shadow-[0_24px_48px_-14px_rgba(17,29,50,0.16)] animate-in fade-in duration-150 ${
            isJewellery ? "border-[#E0E3EB]" : "border-[#E5DFD5]"
          }`}
        >
          <div className="mx-auto max-w-7xl px-6 lg:px-8 py-7">
            <div className="grid grid-cols-12 gap-8 items-start">
              {/* Left Sidebar Filter Tabs */}
              <div className="col-span-2 space-y-1 pr-2">
                {(
                  [
                    { id: "category", label: "Category" },
                    { id: "price", label: "Price" },
                    { id: "finish", label: isJewellery ? "Metal & Finish" : "Fabric & Palette" },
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
                          ? isJewellery
                            ? "bg-gradient-to-r from-[#F6EFE0] via-[#F2F3F7] to-[#FFFFFF] text-[#1E232E] font-bold border border-[#E3D8BE] shadow-[0_2px_8px_rgba(184,147,72,0.10)]"
                            : "bg-gradient-to-r from-[#F8EFE8] via-[#FAF6F1] to-[#FFFFFF] text-[#111D32] font-bold border border-[#DFCBBF] shadow-[0_2px_8px_rgba(164,93,61,0.10)]"
                          : isJewellery
                          ? "text-[#5B6273] hover:text-[#1E232E] hover:bg-[#F5F6FA] font-medium border border-transparent"
                          : "text-[#475063] hover:text-[#111D32] hover:bg-[#FCFBF8] font-medium border border-transparent"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Center Options Grid */}
              <div
                className={`col-span-7 xl:col-span-8 min-h-[210px] border-l pl-8 ${
                  isJewellery ? "border-[#E7E9F0]" : "border-[#EFEAE2]"
                }`}
              >
                {activeTab === "category" && activeItem.variant === "photo-grid" ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-[11px] font-bold uppercase tracking-[0.18em] ${
                          isJewellery ? "text-[#7B8294]" : "text-[#6E778A]"
                        }`}
                      >
                        Explore {activeItem.label}
                      </span>
                      <Link
                        href={activeItem.href}
                        onClick={() => setOpenMenuId(null)}
                        className={`text-xs font-bold transition-colors ${
                          isJewellery
                            ? "text-[#9A7732] hover:text-[#1E232E]"
                            : "text-[#A45D3D] hover:text-[#111D32]"
                        }`}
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
                          <div
                            className={`relative w-full aspect-square rounded-2xl overflow-hidden border shadow-2xs transition-all ${
                              isJewellery
                                ? "bg-[#F2F3F7] border-[#E0E3EB] group-hover:border-[#C5A059]"
                                : "bg-[#F8F5F0] border-[#E5DFD5] group-hover:border-[#A45D3D]"
                            }`}
                          >
                            <Image
                              src={tile.img}
                              alt={tile.label}
                              fill
                              sizes="140px"
                              className="object-cover group-hover:scale-108 transition-transform duration-500"
                            />
                          </div>
                          <span
                            className={`text-[12px] font-medium leading-snug line-clamp-2 transition-colors ${
                              isJewellery
                                ? "text-[#1E232E] group-hover:text-[#9A7732]"
                                : "text-[#161B26] group-hover:text-[#A45D3D]"
                            }`}
                          >
                            {tile.label}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                ) : activeTab === "category" ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-[11px] font-bold uppercase tracking-[0.18em] ${
                          isJewellery ? "text-[#7B8294]" : "text-[#6E778A]"
                        }`}
                      >
                        Shop {activeItem.label} by Type
                      </span>
                      <Link
                        href={activeItem.href}
                        onClick={() => setOpenMenuId(null)}
                        className={`text-xs font-bold transition-colors ${
                          isJewellery
                            ? "text-[#9A7732] hover:text-[#1E232E]"
                            : "text-[#A45D3D] hover:text-[#111D32]"
                        }`}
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
                        <span
                          className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                            isJewellery
                              ? "bg-gradient-to-br from-[#F7F1E2] to-[#ECEEF4] border-[#E0E3EB] group-hover:border-[#C5A059] text-[#B89348]"
                              : "bg-gradient-to-br from-[#F8EFE8] to-[#F3ECE4] border-[#E5DFD5] group-hover:border-[#A45D3D] text-[#A45D3D]"
                          }`}
                        >
                          {activeItem.icon}
                        </span>
                        <span
                          className={`text-[13px] font-semibold transition-colors ${
                            isJewellery
                              ? "text-[#1E232E] group-hover:text-[#9A7732]"
                              : "text-[#111D32] group-hover:text-[#A45D3D]"
                          }`}
                        >
                          All {activeItem.label}
                        </span>
                      </Link>

                      {(scopedCategoryPool.length > 0
                        ? scopedCategoryPool
                        : isJewellery && segment
                        ? []
                        : fallbackTileSet.map((t, i) => ({
                            id: String(i),
                            name: t.label,
                            slug: "",
                            href: t.href,
                            imageUrl: t.img,
                          }))
                      )
                        .slice(0, 8)
                        .map((cat: any, idx) => {
                          const targetHref = cat.href
                            ? cat.href
                            : activeItem.accentQuery
                            ? `${storeQueryPrefix}${isJewellery ? "&" : "?"}category=${cat.slug}&${isJewellery ? "colour" : "q"}=${encodeURIComponent(activeItem.accentQuery)}`
                            : `${storeQueryPrefix}${isJewellery ? "&" : "?"}category=${cat.slug}`;
                          const thumb = normalizeImageUrl(cat.imageUrl);
                          return (
                            <Link
                              key={cat.id || idx}
                              href={targetHref}
                              onClick={() => setOpenMenuId(null)}
                              className="group flex items-center gap-3.5 py-1"
                            >
                              <span
                                className={`relative w-10 h-10 rounded-full overflow-hidden border flex items-center justify-center shrink-0 transition-all ${
                                  isJewellery
                                    ? "bg-[#F3F4F8] border-[#E0E3EB] group-hover:border-[#C5A059]"
                                    : "bg-[#F8F5F0] border-[#E5DFD5] group-hover:border-[#A45D3D]"
                                }`}
                              >
                                {thumb ? (
                                  <Image src={thumb} alt={cat.name} fill sizes="40px" className="object-cover" />
                                ) : (
                                  <span className={isJewellery ? "text-[#9A7732]" : "text-[#A45D3D]"}>
                                    <SparkTagIcon />
                                  </span>
                                )}
                              </span>
                              <span
                                className={`text-[13px] font-medium group-hover:font-semibold transition-colors line-clamp-1 ${
                                  isJewellery
                                    ? "text-[#3E4556] group-hover:text-[#1E232E]"
                                    : "text-[#475063] group-hover:text-[#111D32]"
                                }`}
                              >
                                {cat.name}
                              </span>
                            </Link>
                          );
                        })}
                    </div>
                  </div>
                ) : activeTab === "price" ? (
                  <div className="space-y-4">
                    <span
                      className={`text-[11px] font-bold uppercase tracking-[0.18em] block ${
                        isJewellery ? "text-[#7B8294]" : "text-[#6E778A]"
                      }`}
                    >
                      Shop by Price Range
                    </span>
                    <div className="grid grid-cols-2 xl:grid-cols-3 gap-3.5">
                      {priceLinks.map((p) => (
                        <Link
                          key={p.label}
                          href={p.href}
                          onClick={() => setOpenMenuId(null)}
                          className={`group p-4 rounded-2xl border transition-all ${
                            isJewellery
                              ? "bg-[#F9F9FB] hover:bg-gradient-to-br hover:from-[#FAF5E9] hover:to-[#F1F2F6] border-[#E4E7EE] hover:border-[#C5A059]"
                              : "bg-[#FCFBF8] hover:bg-gradient-to-br hover:from-[#F8EFE8] hover:to-[#F4F0EA] border-[#E5DFD5] hover:border-[#A45D3D]"
                          }`}
                        >
                          <p
                            className={`font-mono text-sm font-bold ${
                              isJewellery
                                ? "text-[#1E232E] group-hover:text-[#9A7732]"
                                : "text-[#111D32] group-hover:text-[#A45D3D]"
                            }`}
                          >
                            {p.label}
                          </p>
                          <p className="text-[11px] text-[#7B8294] mt-0.5">{p.desc}</p>
                        </Link>
                      ))}
                    </div>
                  </div>
                ) : activeTab === "finish" ? (
                  <div className="space-y-4">
                    <span
                      className={`text-[11px] font-bold uppercase tracking-[0.18em] block ${
                        isJewellery ? "text-[#7B8294]" : "text-[#6E778A]"
                      }`}
                    >
                      {isJewellery ? "Metal Plating & Finish Tones" : "Signature Fabrics & Colours"}
                    </span>
                    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
                      {materialLinks.map((f) => (
                        <Link
                          key={f.label}
                          href={`${storeQueryPrefix}${isJewellery ? "&" : "?"}${f.param}=${encodeURIComponent(f.query)}`}
                          onClick={() => setOpenMenuId(null)}
                          className={`group flex items-center gap-3 p-3 rounded-2xl shadow-2xs border transition-all ${
                            isJewellery
                              ? "bg-[#F9F9FB] hover:bg-white border-[#E4E7EE] hover:border-[#C5A059]"
                              : "bg-[#FCFBF8] hover:bg-white border-[#E5DFD5] hover:border-[#A45D3D]"
                          }`}
                        >
                          <span
                            className="w-7 h-7 rounded-full shrink-0 border border-black/10 shadow-inner"
                            style={{ background: f.dot }}
                          />
                          <span
                            className={`text-xs font-semibold leading-tight ${
                              isJewellery
                                ? "text-[#1E232E] group-hover:text-[#9A7732]"
                                : "text-[#111D32] group-hover:text-[#A45D3D]"
                            }`}
                          >
                            {f.label}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <span
                      className={`text-[11px] font-bold uppercase tracking-[0.18em] block ${
                        isJewellery ? "text-[#7B8294]" : "text-[#6E778A]"
                      }`}
                    >
                      Curated by Occasion
                    </span>
                    <div className="grid grid-cols-2 xl:grid-cols-3 gap-3.5">
                      {occasionLinks.map((o) => (
                        <Link
                          key={o.label}
                          href={`${storeQueryPrefix}${isJewellery ? "&" : "?"}occasion=${encodeURIComponent(o.query)}`}
                          onClick={() => setOpenMenuId(null)}
                          className={`group p-4 rounded-2xl border transition-all ${
                            isJewellery
                              ? "bg-[#F9F9FB] hover:bg-gradient-to-br hover:from-[#FAF5E9] hover:to-[#F1F2F6] border-[#E4E7EE] hover:border-[#C5A059]"
                              : "bg-[#FCFBF8] hover:bg-gradient-to-br hover:from-[#F8EFE8] hover:to-[#F4F0EA] border-[#E5DFD5] hover:border-[#A45D3D]"
                          }`}
                        >
                          <p
                            className={`text-[13px] font-bold ${
                              isJewellery
                                ? "text-[#1E232E] group-hover:text-[#9A7732]"
                                : "text-[#111D32] group-hover:text-[#A45D3D]"
                            }`}
                          >
                            {o.label}
                          </p>
                          <p className="text-[11px] text-[#7B8294] mt-0.5">{o.desc}</p>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Right Mini Spotlight Card */}
              <div className="col-span-3 xl:col-span-2 hidden lg:block">
                {spotlightProduct ? (
                  <Link
                    href={`/products/${spotlightProduct.slug}${productQuerySuffix}`}
                    onClick={() => setOpenMenuId(null)}
                    className={`group block rounded-2xl overflow-hidden border p-3 space-y-2.5 transition-all shadow-2xs ${
                      isJewellery
                        ? "border-[#E0E3EB] hover:border-[#C5A059] bg-gradient-to-b from-[#FAF8F2] to-[#F2F3F7]"
                        : "border-[#E5DFD5] hover:border-[#A45D3D] bg-gradient-to-b from-[#FCFBF8] to-[#F4F0EA]"
                    }`}
                  >
                    <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-white">
                      <Image
                        src={
                          normalizeImageUrl(spotlightProduct.images?.[0]?.imageUrl) ||
                          spotlightFallbackImg
                        }
                        alt={spotlightProduct.name}
                        fill
                        sizes="200px"
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                    <div>
                      <span
                        className={`text-[9px] font-extrabold uppercase tracking-[0.18em] block ${
                          isJewellery ? "text-[#9A7732]" : "text-[#A45D3D]"
                        }`}
                      >
                        Atelier Spotlight
                      </span>
                      <p
                        className={`text-[11px] font-bold line-clamp-1 mt-0.5 ${
                          isJewellery ? "text-[#1E232E]" : "text-[#111D32]"
                        }`}
                      >
                        {spotlightProduct.name}
                      </p>
                    </div>
                  </Link>
                ) : (
                  <div
                    className={`rounded-2xl border p-5 space-y-2 text-center ${
                      isJewellery
                        ? "border-[#E0E3EB] bg-gradient-to-br from-[#FAF7EF] via-white to-[#EEF0F5]"
                        : "border-[#E5DFD5] bg-gradient-to-br from-[#FAF6F1] via-white to-[#F4F0EA]"
                    }`}
                  >
                    <div className="w-10 h-10 mx-auto rounded-full metal-orb-gold opacity-90" />
                    <p
                      className={`font-display text-sm font-bold ${
                        isJewellery ? "text-[#1E232E]" : "text-[#111D32]"
                      }`}
                    >
                      {isJewellery ? "Gold & Silver Edit" : "Mulberry Silk Edit"}
                    </p>
                    <p className="text-[11px] text-[#7B8294] leading-relaxed">
                      {isJewellery
                        ? "Quality-checked finishes packed in anti-tarnish velvet boxes."
                        : "Certified pure textiles with 6-point bespoke tailoring check."}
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

/* Original Minimalist Stroke Icons (15x15) */
function AllJewelleryIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 7c0 5 3 9 7 9s7-4 7-9" />
      <circle cx="12" cy="18.5" r="2" />
      <path d="M8 5h8" />
    </svg>
  );
}

function AtelierRackIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 6a2 2 0 1 0-2-2c0 1.5 2 2 2 3.5L4 14h16l-8-6.5" />
      <path d="M5 14v5h14v-5" />
    </svg>
  );
}

function HangerSilkIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 4a1.5 1.5 0 0 1 1.5 1.5c0 .9-.7 1.3-1.5 1.7V9l7 4.2a1.2 1.2 0 0 1-.6 2.2H5.6a1.2 1.2 0 0 1-.6-2.2L12 9" />
    </svg>
  );
}

function ShirtCollarIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="m7 4 5 4 5-4 3 4-3 2v10H7V10L4 8l3-4Z" />
      <path d="M12 8v12" />
    </svg>
  );
}

function ContemporaryDressIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="m8 4 1.5 4h5L16 4" />
      <path d="M9.5 8 7 20h10L14.5 8" />
    </svg>
  );
}

function FabricRollIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="7" cy="12" rx="3" ry="6" />
      <path d="M7 6h10c1.7 0 3 2.7 3 6s-1.3 6-3 6H7" />
      <path d="M7 10.5v3" />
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
