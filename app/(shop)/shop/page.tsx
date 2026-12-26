import { redirect } from "next/navigation";
import { getStoresControl } from "@/lib/stores";
import {
  getCachedFilterFacets,
  getCachedShopProducts,
  getCachedCategories,
  getCachedJewellerySegmentCategoryIds,
} from "@/lib/data/cache";
import ProductCard from "@/components/products/ProductCard";
import ShopFilters from "@/components/products/ShopFilters";
import StoreCategoryNav from "@/components/home/StoreCategoryNav";
import JewellerySegmentBar from "@/components/jewellery/JewellerySegmentBar";
import Link from "next/link";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import { ScrollRevealGroup } from "@/components/ui/ScrollReveal";
import {
  getSegmentConfig,
  normalizeJewellerySegment,
  scopeCategoryTreeByIds,
  scopeFlatCategoriesByIds,
} from "@/lib/jewellery/segments";
import { getEffectivePublicMetalRates } from "@/lib/jewellery/metal-rates";

export const revalidate = 60;

const PAGE_SIZE = 24;

type SearchParams = Record<string, string | undefined>;

export default async function ShopPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const store = sp.store === "jewellery" ? "jewellery" : "garments";
  
  const storesControl = await getStoresControl();
  if (store === "jewellery" && !storesControl.jewellery.isActive) {
    redirect("/shop?store=garments");
  }
  if (store === "garments" && !storesControl.garments.isActive) {
    redirect("/shop?store=jewellery");
  }

  const q = sp.q?.trim();
  const segmentSlug = store === "jewellery" ? normalizeJewellerySegment(sp.segment) : null;
  const activeSegmentConfig = getSegmentConfig(segmentSlug);
  const categorySlug = sp.subcategory ?? sp.category;
  const minPrice = sp.minPrice ? Number(sp.minPrice) : undefined;
  const maxPrice = sp.maxPrice ? Number(sp.maxPrice) : undefined;
  const size = sp.size;
  const colour = sp.colour;
  const occasion = sp.occasion?.trim();
  const inStock = sp.inStock === "true";
  const onSale = sp.onSale === "true";
  const sort = sp.sort ?? "newest";
  const page = Math.max(1, Number(sp.page ?? 1));

  const isJewellery = store === "jewellery";

  const [catalogData, facets, storeNavCategories, segmentCatIds, metalRatesRes] = await Promise.all([
    getCachedShopProducts({
      store,
      categorySlug,
      segment: segmentSlug ?? undefined,
      q,
      minPrice,
      maxPrice,
      size,
      colour,
      occasion,
      inStock,
      onSale,
      sort,
      page,
      pageSize: PAGE_SIZE,
    }),
    getCachedFilterFacets(store),
    getCachedCategories(store),
    isJewellery && segmentSlug ? getCachedJewellerySegmentCategoryIds(segmentSlug) : Promise.resolve(null),
    isJewellery ? getEffectivePublicMetalRates() : Promise.resolve(null),
  ]);

  const { items, total } = catalogData;

  const segmentCatIdSet = segmentCatIds ? new Set(segmentCatIds) : null;
  const categories = segmentCatIdSet
    ? scopeFlatCategoriesByIds(facets.categories, segmentCatIdSet)
    : facets.categories;
  const scopedNavCategories = segmentCatIdSet
    ? scopeCategoryTreeByIds(storeNavCategories, segmentCatIdSet)
    : storeNavCategories;
  const allSizes = facets.sizes.map((s) => ({ size: s }));
  const allColours = facets.colours.map((c) => ({ colour: c }));

  let products = items.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    fabric: p.fabric,
    status: p.status,
    createdAt: typeof p.createdAt === "string" ? p.createdAt : p.createdAt?.toISOString?.() || String(p.createdAt || ""),
    averageRating: Number(p.averageRating || 4.8),
    totalReviews: Number(p.totalReviews || 12),
    images: (p.images || []).map((img: any) => ({
      imageUrl: img.imageUrl,
      altText: img.altText,
    })),
    variants: (p.variants || []).map((v: any) => ({
      id: v.id,
      colour: v.colour,
      size: v.size,
      price: Number(v.price),
      compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice) : null,
      discountPercent: v.discountPercent ? Number(v.discountPercent) : null,
      stockQuantity: Number(v.stockQuantity),
    })),
  }));

  if (sort === "price_asc" || sort === "price_desc") {
    products = [...products].sort((a: any, b: any) => {
      const pa = Math.min(...a.variants.map((v: any) => v.price));
      const pb = Math.min(...b.variants.map((v: any) => v.price));
      return sort === "price_asc" ? pa - pb : pb - pa;
    });
  } else if (sort === "discount") {
    products = [...products].sort((a: any, b: any) => {
      const da = Math.max(0, ...a.variants.map((v: any) => (v.compareAtPrice ? v.compareAtPrice - v.price : 0)));
      const db = Math.max(0, ...b.variants.map((v: any) => (v.compareAtPrice ? v.compareAtPrice - v.price : 0)));
      return db - da;
    });
  }

  const totalPages = Math.ceil(total / PAGE_SIZE);

  const themeClasses = isJewellery
    ? `theme-jewellery${activeSegmentConfig ? ` ${activeSegmentConfig.themeClass}` : ""} bg-fc-bg min-h-screen`
    : "theme-garments";

  return (
    <div className={themeClasses}>
      {isJewellery && (
        <JewellerySegmentBar
          activeSegment={segmentSlug}
          mode="shop"
          currentCategorySlug={categorySlug}
          initialMetalRates={metalRatesRes?.rates ?? null}
          metalRatesSource={metalRatesRes?.source ?? "unconfigured"}
          initialPrevCloseRates={metalRatesRes?.previousCloseRates ?? null}
        />
      )}

      {/* Signature Store Category Icon Strip & Split Tabbed Mega-Menu */}
      <StoreCategoryNav
        store={store}
        categories={scopedNavCategories}
        featuredProducts={products.slice(0, 2).map((p: any) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          images: p.images,
          category: p.category,
        }))}
        activeCategorySlug={categorySlug}
        segment={segmentSlug}
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8">
      {/* Luxury Breadcrumbs Navigation Trail */}
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          {
            label: isJewellery ? "Jewellery" : "Garments",
            href: isJewellery
              ? segmentSlug
                ? `/jewellery?segment=${segmentSlug}`
                : "/jewellery"
              : "/garments",
          },
          ...(activeSegmentConfig
            ? [{ label: activeSegmentConfig.title, href: `/jewellery?segment=${activeSegmentConfig.slug}` }]
            : []),
          {
            label: "Shop",
            href: isJewellery
              ? segmentSlug
                ? `/shop?store=jewellery&segment=${segmentSlug}`
                : "/shop?store=jewellery"
              : "/shop",
          },
          ...(categorySlug
            ? [{ label: categories.find((c) => c.slug === categorySlug)?.name ?? "Category" }]
            : occasion
            ? [{ label: `${occasion} Edit` }]
            : q
            ? [{ label: `Search: "${q}"` }]
            : onSale
            ? [{ label: "Special Offers" }]
            : [{ label: activeSegmentConfig ? `${activeSegmentConfig.title} Collection` : isJewellery ? "Jewellery Collection" : "All Collections" }]),
        ]}
      />

      {/* Header Row */}
      <div className="pb-2 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          {isJewellery && (
            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-gradient-to-r from-[#F6EFE0] to-[#ECEEF4] border border-[#DDD5C1] text-[#7D5E20] text-[10px] font-bold uppercase tracking-[0.2em] mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#B89348]" />
              {activeSegmentConfig ? `${activeSegmentConfig.title} · ${activeSegmentConfig.badge}` : "Gold, Silver & Artificial Collection"}
            </span>
          )}
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-fc-text">
            {categorySlug
              ? `${activeSegmentConfig ? `${activeSegmentConfig.shortLabel} ` : ""}${categories.find((c) => c.slug === categorySlug)?.name ?? "Catalog"}`
              : occasion
              ? `${occasion} Jewellery Edit`
              : q
              ? `Results for "${q}"`
              : activeSegmentConfig
              ? activeSegmentConfig.title
              : isJewellery
              ? "All Fine & Fashion Jewellery"
              : "All Apparel & Fashion"}
          </h1>
          <p className="text-xs text-dim mt-1">
            {isJewellery
              ? "Curated gold-plated Kundan, antique heritage pieces, rhodium silver & sparkling CZ designs"
              : "Curated luxury apparel, certified pure fabrics & new season drops"}
          </p>
        </div>
        <span className="text-xs font-mono font-semibold text-dim shrink-0">
          {total} {total === 1 ? "piece" : "pieces"}
        </span>
      </div>

      {/* Horizontal Luxury Filter & Sort Bar */}
      <ShopFilters
        categories={categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug, parentId: c.parentId }))}
        sizes={allSizes.map((s) => s.size)}
        colours={allColours.map((c) => c.colour)}
        currentSort={sort}
      />

      {/* Full-Width 4-Column Product Grid */}
      <div>
        {products.length === 0 ? (() => {
          const hasExtraNarrowFilters = Boolean(
            q || size || colour || minPrice !== undefined || maxPrice !== undefined || onSale || inStock || occasion
          );
          const activeCategoryName = categorySlug
            ? categories.find((c) => c.slug === categorySlug)?.name ?? categorySlug.replace(/-/g, " ")
            : null;
          const isComingSoon = (Boolean(activeSegmentConfig) || Boolean(categorySlug)) && !hasExtraNarrowFilters;

          return (
            <div
              className="rounded-3xl border p-12 sm:p-16 text-center space-y-4"
              style={{ backgroundColor: "var(--fc-surface)", borderColor: "var(--fc-border)" }}
            >
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-fc-badge-bg border border-fc-border text-fc-accent text-[10px] font-extrabold uppercase tracking-[0.22em]">
                ✦ {isComingSoon ? "Coming Soon" : "No Results"}
              </span>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-fc-text">
                {isComingSoon
                  ? activeCategoryName && activeSegmentConfig
                    ? `${activeSegmentConfig.shortLabel} ${activeCategoryName} — Coming Soon`
                    : activeCategoryName
                    ? `${activeCategoryName} — Coming Soon`
                    : `${activeSegmentConfig?.title} — Coming Soon`
                  : "No Products Found"}
              </h3>
              <p className="text-xs sm:text-sm text-dim max-w-md mx-auto leading-relaxed">
                {isComingSoon
                  ? "New designs for this collection are arriving soon. Meanwhile, explore our other handcrafted styles."
                  : "We couldn't find any items matching your selected filters. Try clearing some filters to explore the collection."}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {isComingSoon && isJewellery && (
                  <Link
                    href="/jewellery?segment=artificial"
                    className="inline-block px-5 py-2.5 rounded-full text-xs font-bold text-white transition-opacity hover:opacity-90"
                    style={{ backgroundColor: "var(--fc-primary)" }}
                  >
                    Explore Artificial Jewellery →
                  </Link>
                )}
                <Link
                  href={
                    isJewellery
                      ? `/shop?store=jewellery${!isComingSoon && segmentSlug ? `&segment=${segmentSlug}` : ""}`
                      : "/shop"
                  }
                  className="inline-block px-5 py-2.5 rounded-full text-xs font-bold border border-fc-border text-fc-text hover:border-fc-accent transition-colors"
                >
                  {isComingSoon ? (isJewellery ? "View All Jewellery" : "View All Garments") : "Clear All Filters"}
                </Link>
              </div>
            </div>
          );
        })() : (
          <ScrollRevealGroup className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 sm:gap-6" staggerMs={50} distance={32}>
            {products.map((product) => (
              <ProductCard key={product.id} product={product} store={store} />
            ))}
          </ScrollRevealGroup>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-10">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => {
              const queryObj = { ...sp, page: String(p) };
              const qs = new URLSearchParams(queryObj as any).toString();
              const isActive = p === page;

              return (
                <Link
                  key={p}
                  href={`/shop?${qs}`}
                  prefetch={true}
                  className={`w-9 h-9 flex items-center justify-center rounded-xl text-xs font-bold transition-all active:scale-95 cursor-pointer ${
                    isActive
                      ? "text-white shadow-sm"
                      : "border text-dim hover:border-black"
                  }`}
                  style={
                    isActive
                      ? { backgroundColor: "var(--fc-primary)" }
                      : { backgroundColor: "var(--fc-surface)", borderColor: "var(--fc-border)" }
                  }
                >
                  {p}
                </Link>
              );
            })}
          </div>
        )}
      </div>
      </div>
    </div>
  );
}
