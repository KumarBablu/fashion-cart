import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { getStoresControl } from "@/lib/stores";
import {
  getCachedHomeProducts,
  getCachedCategories,
  getCachedBanners,
} from "@/lib/data/cache";
import WhatsAppConciergeButton from "@/components/ui/WhatsAppConciergeButton";
import ScrollReveal, { ScrollRevealGroup } from "@/components/ui/ScrollReveal";
import JewelleryHeroBanner from "@/components/jewellery/JewelleryHeroBanner";
import JewelleryCategoryNav from "@/components/jewellery/JewelleryCategoryNav";
import JewelleryCategoryCarousel from "@/components/jewellery/JewelleryCategoryCarousel";
import JewelleryStylingCarousel from "@/components/jewellery/JewelleryStylingCarousel";
import JewellerySegmentGateway, { type SegmentGatewaySummary } from "@/components/jewellery/JewellerySegmentGateway";
import JewellerySegmentBar from "@/components/jewellery/JewellerySegmentBar";
import SubcategoriesGrid from "@/components/home/SubcategoriesGrid";
import NewArrivalsMarquee from "@/components/home/NewArrivalsMarquee";
import {
  collectSegmentCategoryIds,
  getSegmentConfig,
  normalizeJewellerySegment,
  resolveProductJewellerySegment,
  scopeCategoryTreeByIds,
  segmentSlugToId,
  type JewellerySegmentSlug,
} from "@/lib/jewellery/segments";
import { getEffectivePublicMetalRates, type EffectiveMetalRatesResult } from "@/lib/jewellery/metal-rates";

export const revalidate = 120;

export const metadata = {
  title: "Imperial Fine & Artificial Jewellery | JYOMERA",
  description: "Choose Gold, Silver, or Artificial jewellery collections crafted for royal celebrations and timeless poise.",
};

export default async function JewelleryHomePage({
  searchParams,
}: {
  searchParams: Promise<{ segment?: string }>;
}) {
  const storesControl = await getStoresControl();
  if (!storesControl.jewellery.isActive) {
    redirect("/garments");
  }

  const sp = await searchParams;
  const rawSeg = sp?.segment?.trim().toLowerCase();
  const normSeg = normalizeJewellerySegment(rawSeg);
  const showAllCombined = rawSeg === "all";

  let allProducts: any[] = [];
  let rootCategories: any[] = [];
  let banners: any[] = [];
  let metalRatesRes: EffectiveMetalRatesResult = {
    rates: {
      gold24kPerGram: 0,
      gold22kPerGram: 0,
      gold21kPerGram: 0,
      gold20kPerGram: 0,
      gold18kPerGram: 0,
      gold14kPerGram: 0,
      silver999PerGram: 0,
      silver925PerGram: 0,
      updatedAtIso: null,
    },
    source: "unconfigured",
  };

  try {
    const [dbProducts, dbCategories, dbBanners, ratesResult] = await Promise.all([
      getCachedHomeProducts("jewellery"),
      getCachedCategories("jewellery"),
      getCachedBanners("jewellery"),
      getEffectivePublicMetalRates(),
    ]);

    allProducts = dbProducts;
    rootCategories = dbCategories;
    banners = dbBanners;
    metalRatesRes = ratesResult;
  } catch (err) {
    console.warn("[JewelleryHomePage] Database query fallback:", err);
  }

  // Fallback / Preset Categories for Jewellery
  const displayCategories =
    rootCategories.length > 0
      ? rootCategories
      : [
          {
            id: "cat-necklaces",
            name: "Necklaces & Bridal Sets",
            slug: "necklaces-sets",
            imageUrl: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=600&auto=format&fit=crop&q=80",
            children: [
              { id: "sub-kundan", name: "Kundan Chokers", slug: "kundan-chokers" },
              { id: "sub-temple", name: "Temple Haar", slug: "temple-haar" },
              { id: "sub-polki", name: "Polki Bridal Sets", slug: "polki-bridal-sets" },
            ],
          },
          {
            id: "cat-earrings",
            name: "Earrings & Jhumkas",
            slug: "earrings-jhumkas",
            imageUrl: "https://images.unsplash.com/photo-1630019852942-f89202989a59?w=600&auto=format&fit=crop&q=80",
            children: [
              { id: "sub-jhumka", name: "Royal Jhumkas", slug: "royal-jhumkas" },
              { id: "sub-chandbali", name: "Chandbalis", slug: "chandbalis" },
              { id: "sub-czstuds", name: "CZ Diamond Studs", slug: "cz-diamond-studs" },
            ],
          },
          {
            id: "cat-bangles",
            name: "Bangles & Kadas",
            slug: "bangles-kadas",
            imageUrl: "https://images.unsplash.com/photo-1602173574767-37ac01994b2a?w=600&auto=format&fit=crop&q=80",
            children: [
              { id: "sub-kadas", name: "Openable Kadas", slug: "openable-kadas" },
              { id: "sub-tennis", name: "Tennis Bracelets", slug: "tennis-bracelets" },
              { id: "sub-hathphool", name: "Hathphool Sets", slug: "hathphool-sets" },
            ],
          },
          {
            id: "cat-rings",
            name: "Cocktail & Solitaire Rings",
            slug: "rings",
            imageUrl: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=600&auto=format&fit=crop&q=80",
            children: [
              { id: "sub-cocktail", name: "Adjustable Cocktail Rings", slug: "adjustable-cocktail-rings" },
              { id: "sub-solitaire", name: "Solitaire CZ Rings", slug: "solitaire-cz-rings" },
            ],
          },
          {
            id: "cat-bridal-accents",
            name: "Bridal Accents & Naths",
            slug: "bridal-accents",
            imageUrl: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=600&auto=format&fit=crop&q=80",
            children: [
              { id: "sub-tikka", name: "Maang Tikka & Matha Patti", slug: "maang-tikka" },
              { id: "sub-nath", name: "Traditional Naths", slug: "traditional-naths" },
              { id: "sub-payal", name: "Bridal Payal & Anklets", slug: "bridal-payal" },
            ],
          },
        ];

  // Pre-Entry 3D Segment Gateway (/jewellery with no ?segment chosen)
  if (!normSeg && !showAllCombined) {
    const counts: Record<JewellerySegmentSlug, number> = {
      gold: 0,
      silver: 0,
      artificial: 0,
    };
    const catMaps: Record<
      JewellerySegmentSlug,
      Map<string, { name: string; slug: string; count: number }>
    > = {
      gold: new Map(),
      silver: new Map(),
      artificial: new Map(),
    };

    for (const p of allProducts) {
      const segId = resolveProductJewellerySegment(p);
      const segSlug = segId.toLowerCase() as JewellerySegmentSlug;
      counts[segSlug] = (counts[segSlug] || 0) + 1;

      const rootCat = p.category?.parent || p.category;
      if (rootCat?.slug && rootCat?.name) {
        const prev = catMaps[segSlug].get(rootCat.slug);
        catMaps[segSlug].set(rootCat.slug, {
          name: rootCat.name,
          slug: rootCat.slug,
          count: (prev?.count || 0) + 1,
        });
      }
    }

    const summary: SegmentGatewaySummary = {
      counts,
      totalProducts: allProducts.length,
      categoriesBySegment: {
        gold: Array.from(catMaps.gold.values()).sort((a, b) => b.count - a.count),
        silver: Array.from(catMaps.silver.values()).sort((a, b) => b.count - a.count),
        artificial: Array.from(catMaps.artificial.values()).sort((a, b) => b.count - a.count),
      },
    };

    return (
      <JewellerySegmentGateway
        summary={summary}
        initialMetalRates={metalRatesRes.rates}
        metalRatesSource={metalRatesRes.source}
        initialPrevCloseRates={metalRatesRes.previousCloseRates ?? null}
      />
    );
  }

  const activeSegmentConfig = getSegmentConfig(normSeg);
  const targetSegmentId = normSeg ? segmentSlugToId(normSeg) : null;
  const segmentProducts = targetSegmentId
    ? allProducts.filter((p) => resolveProductJewellerySegment(p) === targetSegmentId)
    : allProducts;

  // Scope displayed categories & subcategories to those represented in the active segment (fallback to all if none yet)
  const matchingCategoryIds = collectSegmentCategoryIds(segmentProducts);

  const pickSegmentCatImage = (catId?: string | null): string | null => {
    if (!targetSegmentId || segmentProducts.length === 0 || !catId) return null;
    const match = segmentProducts.find(
      (p) =>
        (p.category?.id === catId || p.category?.parent?.id === catId) &&
        Boolean(p.images?.[0]?.imageUrl)
    );
    return match?.images?.[0]?.imageUrl ?? null;
  };

  const baseScopedCategories =
    targetSegmentId && matchingCategoryIds.size > 0
      ? scopeCategoryTreeByIds(displayCategories, matchingCategoryIds)
      : displayCategories;

  // When inside a specific segment (GOLD / SILVER / ARTIFICIAL), override category & subcategory thumbnails
  // with that segment's own product photos so shared/generic categories never display another segment's imagery.
  const scopedRootCategories =
    targetSegmentId && segmentProducts.length > 0
      ? baseScopedCategories.map((cat: any) => {
          const segRootImg = pickSegmentCatImage(cat.id);
          const enrichedChildren = (cat.children || []).map((ch: any) => {
            const segChildImg = pickSegmentCatImage(ch.id);
            return {
              ...ch,
              imageUrl: segChildImg || segRootImg || ch.imageUrl || cat.imageUrl,
            };
          });
          return {
            ...cat,
            imageUrl:
              segRootImg ||
              enrichedChildren.find((c: any) => c.imageUrl)?.imageUrl ||
              cat.imageUrl,
            children: enrichedChildren,
          };
        })
      : baseScopedCategories;

  const flatScopedCats = scopedRootCategories.flatMap((c: any) => [c, ...(c.children || [])]);
  const findScopedCat = (needle: string) =>
    flatScopedCats.find(
      (c: any) => c.slug === needle || c.slug?.includes(needle) || c.name?.toLowerCase().includes(needle)
    );

  // Pick segment-authentic imagery across showcase cards (cycling cleanly through available segment products)
  const segmentProductImages = segmentProducts
    .map((p) => ({
      image: p.images?.[0]?.imageUrl as string | undefined,
      catSlug: (p.category?.slug || "").toLowerCase(),
      parentSlug: (p.category?.parent?.slug || "").toLowerCase(),
      name: (p.name || "").toLowerCase(),
    }))
    .filter((entry) => Boolean(entry.image));

  const pickShowcaseImage = (keywords: string[], fallbackIdx: number, defaultUnsplash: string): string => {
    if (!targetSegmentId || segmentProductImages.length === 0) return defaultUnsplash;
    const kwMatch = segmentProductImages.find((entry) =>
      keywords.some(
        (kw) =>
          entry.catSlug.includes(kw) ||
          entry.parentSlug.includes(kw) ||
          entry.name.includes(kw)
      )
    );
    if (kwMatch?.image) return kwMatch.image;
    return segmentProductImages[fallbackIdx % segmentProductImages.length]?.image || defaultUnsplash;
  };

  const segParamAppend = normSeg ? `&segment=${normSeg}` : "";
  const bridalCat = findScopedCat("necklaces-sets");
  const earringsCat = findScopedCat("earring");
  const ringsCat = findScopedCat("rings");
  const bangleOrNathCat = findScopedCat("bangles-kadas") || findScopedCat("nath");

  const jewelleryOccasions = [
    {
      title: "Royal Bridal Trousseau",
      subtitle: targetSegmentId === "GOLD"
        ? "24K & 22K Hallmarked Bridal Heirloom Sets"
        : targetSegmentId === "SILVER"
        ? "925 Sterling Silver & Rhodium Bridal Sets"
        : "Uncut Kundan, Real Pearls & Meenakari",
      tag: activeSegmentConfig ? activeSegmentConfig.badge : "24K Gold Polish",
      image: pickShowcaseImage(
        ["bridal", "necklace", "nath", "royal"],
        0,
        "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800&auto=format&fit=crop&q=80"
      ),
      buttonText: bridalCat ? "Explore Bridal Sets" : "Explore Bridal Edit",
      href: bridalCat
        ? `/shop?store=jewellery${segParamAppend}&category=${bridalCat.slug}`
        : `/shop?store=jewellery${segParamAppend}&occasion=Bridal`,
    },
    {
      title: "Sangeet & Festive Glam",
      subtitle: targetSegmentId === "GOLD"
        ? "Handcrafted Mayur Jhumkas & Floral Gold Drops"
        : targetSegmentId === "SILVER"
        ? "Mirror-Polished Silver Chandbalis & Drops"
        : "Bahubali Chandbalis & Pearl Chokers",
      tag: "Festive Sparkle",
      image: pickShowcaseImage(
        ["earring", "jhumka", "mayur", "floral"],
        1,
        "https://images.unsplash.com/photo-1630019852942-f89202989a59?w=800&auto=format&fit=crop&q=80"
      ),
      buttonText: `Explore ${earringsCat?.name || "Earrings"}`,
      href: earringsCat
        ? `/shop?store=jewellery${segParamAppend}&category=${earringsCat.slug}`
        : `/shop?store=jewellery${segParamAppend}&occasion=Festive`,
    },
    {
      title: targetSegmentId === "GOLD" ? "Ceremonial Radiance" : "American Diamond Minimal",
      subtitle: targetSegmentId === "GOLD"
        ? "Cocktail Gold Accent Silhouettes & Finishes"
        : targetSegmentId === "SILVER"
        ? "Minimal 925 Silver Rings & Studs"
        : "CZ Tennis Bracelets & Solitaire Rings",
      tag: targetSegmentId === "GOLD" ? "Hallmark Fine" : "Rhodium Polish",
      image: pickShowcaseImage(
        ["ring", "heart", "butterfly", "cocktail"],
        2,
        "https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=800&auto=format&fit=crop&q=80"
      ),
      buttonText: ringsCat ? `Explore ${ringsCat.name}` : "Explore Cocktail Edit",
      href: ringsCat
        ? `/shop?store=jewellery${segParamAppend}&category=${ringsCat.slug}`
        : `/shop?store=jewellery${segParamAppend}&occasion=Cocktail`,
    },
    {
      title: targetSegmentId === "GOLD" ? "Heritage Temple & Nathni" : "Heritage Temple Jewellery",
      subtitle: targetSegmentId === "GOLD"
        ? "Traditional Royal Gold Naths & Meenakari Lotus Craft"
        : targetSegmentId === "SILVER"
        ? "Sculpted 925 Silver Bangles & Accents"
        : "Antique Matte Gold & Lakshmi Motifs",
      tag: "Handcrafted",
      image: pickShowcaseImage(
        ["nath", "meenakari", "bangle", "kada"],
        3,
        "https://images.unsplash.com/photo-1602173574767-37ac01994b2a?w=800&auto=format&fit=crop&q=80"
      ),
      buttonText: `Explore ${bangleOrNathCat?.name || "Collection"}`,
      href: bangleOrNathCat
        ? `/shop?store=jewellery${segParamAppend}&category=${bangleOrNathCat.slug}`
        : `/shop?store=jewellery${segParamAppend}`,
    },
  ];

  const jewellerySubcategories = scopedRootCategories.flatMap((cat: any) =>
    (cat.children || []).map((child: any) => ({
      id: child.id,
      name: child.name,
      slug: child.slug,
      imageUrl: child.imageUrl || cat.imageUrl,
      parentName: cat.name,
      parentSlug: cat.slug,
    }))
  );

  const themeClass = activeSegmentConfig ? `theme-jewellery ${activeSegmentConfig.themeClass}` : "theme-jewellery";

  if (targetSegmentId && segmentProducts.length === 0 && activeSegmentConfig) {
    return (
      <div className={`${themeClass} min-h-screen bg-fc-bg text-fc-text pb-24`}>
        <JewellerySegmentBar
          activeSegment={normSeg}
          mode="jewellery"
          initialMetalRates={metalRatesRes.rates}
          metalRatesSource={metalRatesRes.source}
          initialPrevCloseRates={metalRatesRes.previousCloseRates ?? null}
        />

        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 pt-12 sm:pt-20">
          <div className={`rounded-[32px] border-2 bg-gradient-to-br ${activeSegmentConfig.surfaceBg} ${activeSegmentConfig.cardBorder} text-white p-8 sm:p-14 text-center space-y-6 shadow-2xl`}>
            <span className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-[11px] font-black uppercase tracking-[0.22em] ${activeSegmentConfig.badgeBg} ${activeSegmentConfig.badgeText}`}>
              ✦ {activeSegmentConfig.title} · Coming Soon
            </span>

            <div className="space-y-2.5">
              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white">
                {activeSegmentConfig.title} — Coming Soon
              </h1>
              <p className="text-xs sm:text-sm text-white/80 max-w-xl mx-auto leading-relaxed">
                Our bespoke {activeSegmentConfig.title} collection is arriving soon. In the meantime, explore our handcrafted Artificial Jewellery collection or choose another collection.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/jewellery?segment=artificial"
                prefetch={true}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-[#FCE7F3] via-[#F472B6] to-[#EC4899] text-[#3B0A22] text-xs font-extrabold uppercase tracking-wider shadow-lg hover:brightness-105 transition-all"
              >
                <span>Explore Artificial Jewellery</span>
                <span>→</span>
              </Link>
              <Link
                href="/jewellery"
                prefetch={true}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white/10 hover:bg-white/18 border border-white/25 text-white text-xs font-bold uppercase tracking-wider transition-all"
              >
                <span>← All Jewellery Collections</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${themeClass} min-h-screen bg-fc-bg text-fc-text pb-24`}>
      {/* Segment Switcher Ribbon (Gold / Silver / Artificial / All / Collections) */}
      <JewellerySegmentBar
        activeSegment={normSeg}
        mode="jewellery"
        initialMetalRates={metalRatesRes.rates}
        metalRatesSource={metalRatesRes.source}
        initialPrevCloseRates={metalRatesRes.previousCloseRates ?? null}
      />

      {/* 0. Signature Jewellery Category Icon Strip & Split Tabbed Mega-Menu */}
      <JewelleryCategoryNav
        categories={scopedRootCategories}
        featuredProducts={segmentProducts.slice(0, 2)}
        segment={normSeg}
      />

      {/* 1. Grand Jewellery Interactive Hero Showcase Banner Suite */}
      <JewelleryHeroBanner
        products={segmentProducts}
        adminBanners={banners}
        segment={normSeg}
        categories={scopedRootCategories}
      />

      <div className="space-y-12 sm:space-y-20 pt-8 sm:pt-14">
      {/* 2. Top Jewellery Categories — Layered Portrait Carousel */}
      <JewelleryCategoryCarousel
        categories={scopedRootCategories}
        products={segmentProducts}
        segment={normSeg}
      />

      {/* 2B. Compact 3D Jewellery Subcategories Strip */}
      {jewellerySubcategories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SubcategoriesGrid
            store="jewellery"
            segment={normSeg}
            subcategories={jewellerySubcategories}
            departments={scopedRootCategories.map((c: any) => ({
              id: c.id,
              name: c.name,
              slug: c.slug,
              icon: "💎",
            }))}
          />
        </section>
      )}

      {/* 3. Layered Portrait "The Styling Edit" Carousel */}
      <JewelleryStylingCarousel products={segmentProducts} segment={normSeg} />

      {/* 4. Occasion & Style Showcases */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
        <ScrollReveal direction="up" distance={20}>
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-fc-surface text-fc-accent text-[11px] font-bold uppercase tracking-[0.2em] border border-fc-border">
              ✦ Bespoke Edits
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-semibold text-fc-text tracking-tight">
              Curated by Occasion
            </h2>
            <p className="text-xs sm:text-sm text-fc-text-dim">
              Find signature pieces for weddings, festivals, and cocktail soirées.
            </p>
          </div>
        </ScrollReveal>

        <ScrollRevealGroup className="luxury-3d-stage grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6" staggerMs={80} distance={44}>
          {jewelleryOccasions.map((occ) => (
            <div
              key={occ.title}
              className="luxury-3d-card luxury-card-hover group relative rounded-2xl sm:rounded-3xl overflow-hidden bg-fc-surface border border-fc-border hover:border-fc-border-hover shadow-sm flex flex-col block w-full"
            >
              <div className="relative h-36 sm:h-60 w-full overflow-hidden bg-fc-bg-subtle">
                <Image
                  src={occ.image}
                  alt={occ.title}
                  fill
                  sizes="(max-width: 640px) 50vw, 25vw"
                  className="object-cover group-hover:scale-108 transition-transform duration-700 ease-out"
                />
                <div className="absolute top-2 left-2 sm:top-3 sm:left-3 px-2 sm:px-3 py-0.5 sm:py-1 rounded-full bg-fc-primary/90 text-fc-primary-fg text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider sm:tracking-widest backdrop-blur-xs border border-white/20 shadow-xs">
                  {occ.tag}
                </div>
              </div>
              <div className="p-3 sm:p-5 flex-1 flex flex-col justify-between space-y-2.5 sm:space-y-4">
                <div className="space-y-1">
                  <h3 className="font-display text-xs sm:text-base font-bold text-fc-text leading-snug line-clamp-2">
                    {occ.title}
                  </h3>
                  <p className="text-[10px] sm:text-xs text-fc-text-dim leading-relaxed line-clamp-2 hidden sm:block">
                    {occ.subtitle}
                  </p>
                </div>
                <Link
                  href={occ.href}
                  prefetch={true}
                  className="w-full py-2 sm:py-2.5 rounded-full text-center text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-fc-text bg-fc-bg-subtle hover:bg-fc-primary hover:text-fc-primary-fg border border-fc-border transition-all duration-200 active:scale-95 cursor-pointer block"
                >
                  {occ.buttonText} →
                </Link>
              </div>
            </div>
          ))}
        </ScrollRevealGroup>
      </section>

      {/* 5. Collection Pavilion Promotional Feature Banner */}
      <ScrollReveal direction="up" distance={30}>
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div
            className={`relative rounded-3xl overflow-hidden border shadow-2xl ${
              normSeg === "gold"
                ? "bg-gradient-to-r from-[#281E09] via-[#3E2D0D] to-[#1F1706] border-[#E5B83B]/55"
                : normSeg === "silver"
                ? "bg-gradient-to-r from-[#16202E] via-[#223044] to-[#131C28] border-[#CBD5E1]/45"
                : normSeg === "artificial"
                ? "bg-gradient-to-r from-[#3D1027] via-[#591839] to-[#2B0A1B] border-[#F472B6]/50"
                : "bg-gradient-to-r from-[#171B24] via-[#242A37] to-[#171B24] border-[#C5A059]/45"
            }`}
          >
            {/* Ambient Lighting */}
            <div
              className={`absolute -top-32 -left-32 w-80 h-80 rounded-full blur-3xl pointer-events-none ${
                normSeg === "silver"
                  ? "bg-[#E2E8F0]/15"
                  : normSeg === "artificial"
                  ? "bg-[#F472B6]/20"
                  : "bg-[#C5A059]/20"
              }`}
            />
            <div
              className={`absolute -bottom-32 -right-32 w-80 h-80 rounded-full blur-3xl pointer-events-none ${
                normSeg === "artificial" ? "bg-[#FBCFE8]/18" : "bg-[#CBD2E1]/18"
              }`}
            />

            <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center p-8 sm:p-12 lg:p-14">
              <div className="lg:col-span-7 space-y-5 text-white">
                <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 border border-white/25 text-[10px] font-extrabold uppercase tracking-widest text-white/95 shadow-md">
                  <span>✦ 2026 BRIDAL PAVILION</span>
                </div>
                <h3 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-tight">
                  The Bridal &amp; Gift Pavilion <br />
                  <span
                    className={`bg-clip-text text-transparent italic font-serif ${
                      normSeg === "gold"
                        ? "bg-gradient-to-r from-[#FFF0B8] via-[#F0C850] to-[#E5B83B]"
                        : normSeg === "silver"
                        ? "bg-gradient-to-r from-[#FFFFFF] via-[#E2E8F0] to-[#94A3B8]"
                        : normSeg === "artificial"
                        ? "bg-gradient-to-r from-[#FCE7F3] via-[#F9A8D4] to-[#F472B6]"
                        : "bg-gradient-to-r from-[#F2E3BF] via-[#E5E8F0] to-[#D4B46A]"
                    }`}
                  >
                    Complimentary Velvet Casket
                  </span>
                </h3>
                <p className="text-xs sm:text-sm text-[#E4E7EF]/85 max-w-lg leading-relaxed">
                  Every jewellery order arrives in our signature cushioned velvet box with anti-tarnish storage pouches and protective dual-tone finish care card.
                </p>

                {/* VIP Coupon Badge */}
                <div className="inline-flex items-center gap-3 p-2.5 rounded-2xl bg-white/8 border border-[#D4B46A]/40 text-xs text-[#F2E3BF]">
                  <span className="text-lg">🏷️</span>
                  <span>Use Code <strong className="font-mono font-bold text-white bg-[#C5A059]/30 px-2 py-0.5 rounded">ROYAL10</strong> for 10% OFF</span>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-4">
                  <Link
                    href={
                      bridalCat
                        ? `/shop?store=jewellery${segParamAppend}&category=${bridalCat.slug}`
                        : `/shop?store=jewellery${segParamAppend}`
                    }
                    prefetch={true}
                    className="px-7 py-3.5 rounded-full font-bold text-xs uppercase tracking-wider text-[#171921] bg-gradient-to-r from-[#F2E3BF] via-[#D4B46A] to-[#E5E8F0] hover:brightness-105 active:scale-95 transition-all shadow-lg cursor-pointer"
                  >
                    {bridalCat ? "Explore Bridal Sets →" : `Explore ${activeSegmentConfig ? activeSegmentConfig.title : "Bridal Pavilion"} →`}
                  </Link>
                  <Link
                    href={`/shop?store=jewellery${segParamAppend}`}
                    prefetch={true}
                    className="px-6 py-3.5 rounded-full font-bold text-xs uppercase tracking-wider text-[#E5E8F0] border border-[#D4DAE6]/45 hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                  >
                    View All {activeSegmentConfig ? activeSegmentConfig.shortLabel : "Jewellery"}
                  </Link>
                </div>
              </div>

              {/* Right Showcase Visual */}
              <div className="lg:col-span-5 relative">
                <div className="relative h-64 sm:h-80 w-full rounded-2xl overflow-hidden border border-[#D4DAE6]/35 shadow-xl group">
                  <Image
                    src={pickShowcaseImage(
                      ["bridal", "nath", "royal", "earring"],
                      0,
                      "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=1000&auto=format&fit=crop&q=85"
                    )}
                    alt="Bridal Pavilion Jewellery"
                    fill
                    sizes="(max-width: 1024px) 100vw, 40vw"
                    className="object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#14171F]/80 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 p-3 rounded-xl bg-[#1E232E]/88 backdrop-blur-xs border border-[#D4B46A]/35 text-white text-center">
                    <span className="text-[11px] font-bold text-[#F2E3BF] block">
                      {normSeg === "gold"
                        ? "Hallmark Gold Artisan Craftsmanship"
                        : normSeg === "silver"
                        ? "925 Sterling Silver Craftsmanship"
                        : "Gold & Silver Artisan Craftsmanship"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* 6. Latest Jewellery Arrivals Showcase — Continuous Single-Row Marquee */}
      {segmentProducts.length > 0 && (
        <NewArrivalsMarquee
          store="jewellery"
          badgeLabel="✦ New Season Edit"
          heading={
            activeSegmentConfig
              ? `New ${activeSegmentConfig.title} Arrivals`
              : "New Jewellery Arrivals"
          }
          subtitle="Freshly handcrafted chokers, kundan earrings, and dual-tone pieces arriving weekly."
          viewAllHref={`/shop?store=jewellery${segParamAppend}&sort=newest`}
          viewAllLabel="Explore Complete Collection"
          items={segmentProducts.slice(0, 14).map((prod) => {
            const cheapest = prod.variants?.[0];
            return {
              id: prod.id,
              name: prod.name,
              slug: prod.slug,
              categoryName: prod.category?.name || "Fine Jewellery",
              price: cheapest ? Number(cheapest.price) : 0,
              compareAtPrice: cheapest?.compareAtPrice
                ? Number(cheapest.compareAtPrice)
                : null,
              imageUrl:
                prod.images?.[0]?.imageUrl ||
                "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=600&auto=format&fit=crop&q=80",
            };
          })}
        />
      )}

      {/* 7. Jewellery Care & Craft Seal */}
      <ScrollReveal direction="up" distance={28}>
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div
            className={`rounded-3xl border p-8 sm:p-12 text-white grid grid-cols-1 md:grid-cols-3 gap-8 shadow-xl luxury-card-hover ${
              normSeg === "gold"
                ? "bg-gradient-to-r from-[#281E09] via-[#3A2A0B] to-[#1F1706] border-[#E5B83B]/40"
                : normSeg === "silver"
                ? "bg-gradient-to-r from-[#16202E] via-[#202E42] to-[#131C28] border-[#CBD5E1]/35"
                : normSeg === "artificial"
                ? "bg-gradient-to-r from-[#3D1027] via-[#541736] to-[#2B0A1B] border-[#F472B6]/40"
                : "bg-gradient-to-r from-[#191D26] via-[#242936] to-[#191D26] border-[#D4DAE6]/25"
            }`}
          >
            <div className="space-y-2 text-center md:text-left">
              <div className="w-12 h-12 rounded-2xl bg-white/8 border border-[#D4B46A]/40 flex items-center justify-center text-xl text-[#F2E3BF] mx-auto md:mx-0 shadow-inner">
                ✨
              </div>
              <h4 className="font-display text-lg font-bold text-[#F2E3BF]">
                {normSeg === "gold"
                  ? "Certified Gold Purity"
                  : normSeg === "silver"
                  ? "925 Sterling Silver"
                  : "Gold & Rhodium Plating"}
              </h4>
              <p className="text-xs text-[#E4E7EF]/80 leading-relaxed">
                {normSeg === "gold"
                  ? "Assayed fine gold pieces priced transparently with live bullion weight, purity, and crafting charges."
                  : normSeg === "silver"
                  ? "Genuine 925 sterling silver finished with protective rhodium polish for lasting brilliance."
                  : "Multi-layer protective finish delivers lasting gold warmth and cool silver brilliance resistant to dullness."}
              </p>
            </div>

            <div className="space-y-2 text-center md:text-left">
              <div className="w-12 h-12 rounded-2xl bg-white/8 border border-[#D4DAE6]/35 flex items-center justify-center text-xl text-[#E5E8F0] mx-auto md:mx-0 shadow-inner">
                🛡️
              </div>
              <h4 className="font-display text-lg font-bold text-[#E5E8F0]">
                {normSeg === "gold" || normSeg === "silver"
                  ? "Artisan Handcrafted Detail"
                  : "Skin-Safe Alloy"}
              </h4>
              <p className="text-xs text-[#E4E7EF]/80 leading-relaxed">
                {normSeg === "gold" || normSeg === "silver"
                  ? "Finished by heritage karigars with secure closures, filigree detailing, and quality inspection."
                  : "Nickel-free and lead-free crafted metal base engineered for comfortable, irritation-free all-day wear."}
              </p>
            </div>

            <div className="space-y-2 text-center md:text-left">
              <div className="w-12 h-12 rounded-2xl bg-white/8 border border-[#D4B46A]/40 flex items-center justify-center text-xl text-[#F2E3BF] mx-auto md:mx-0 shadow-inner">
                📦
              </div>
              <h4 className="font-display text-lg font-bold text-[#F2E3BF]">Atelier Gift Box</h4>
              <p className="text-xs text-[#E4E7EF]/80 leading-relaxed">
                Delivered in cushioned velvet casing with zip-lock anti-tarnish storage pouches for lasting care.
              </p>
            </div>
          </div>
        </section>
      </ScrollReveal>
      </div>
    </div>
  );
}
