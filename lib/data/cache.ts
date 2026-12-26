import { cache } from "react";
import { unstable_cache, revalidatePath, revalidateTag } from "next/cache";
import { getDb, prisma } from "@/lib/db";
import { Prisma } from "@prisma/client";
import {
  normalizeJewellerySegment,
  resolveProductJewellerySegment,
  segmentSlugToId,
} from "@/lib/jewellery/segments";
import { getMetalRates } from "@/lib/jewellery/metal-rates";
import { applyDynamicPricingToJewelleryProduct } from "@/lib/jewellery/pricing";

export type StoreControl = {
  id: "garments" | "jewellery";
  name: string;
  isActive: boolean;
  closedMessage: string;
};

export type AllStoresControl = {
  garments: StoreControl;
  jewellery: StoreControl;
};

export const DEFAULT_STORES_CONTROL: AllStoresControl = {
  garments: {
    id: "garments",
    name: "Atelier Haute Couture Garments",
    isActive: true,
    closedMessage: "Our Garments Boutique is temporarily undergoing catalog maintenance. We will reopen shortly!",
  },
  jewellery: {
    id: "jewellery",
    name: "Imperial Fine & Artificial Jewellery",
    isActive: true,
    closedMessage: "Our Imperial Jewellery Maison is temporarily closed for inventory curation. Please check back shortly!",
  },
};

// ============================================================================
// L1 FAST IN-MEMORY LRU & TTL CACHE (Microsecond In-Process Retrieval)
// ============================================================================

type MemoryCacheEntry<T> = {
  data: T;
  expiresAt: number;
};

const memoryCache = new Map<string, MemoryCacheEntry<any>>();

function getFromMemory<T>(key: string): T | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setToMemory<T>(key: string, data: T, ttlMs: number): T {
  if (memoryCache.size > 1200) {
    const firstKey = memoryCache.keys().next().value;
    if (firstKey) memoryCache.delete(firstKey);
  }
  memoryCache.set(key, { data, expiresAt: Date.now() + ttlMs });
  return data;
}

export function clearMemoryCache(pattern?: string) {
  if (!pattern) {
    memoryCache.clear();
    return;
  }
  for (const key of memoryCache.keys()) {
    if (key.includes(pattern)) {
      memoryCache.delete(key);
    }
  }
}

/**
 * Invalidates L1 memory cache and Next.js Data Cache tags/paths whenever
 * products or categories are created, edited, activated, or removed in Admin.
 */
export async function invalidateStoreCatalogCache(
  store: "garments" | "jewellery" | "all" = "all"
) {
  const targets: ("garments" | "jewellery")[] =
    store === "all" ? ["garments", "jewellery"] : [store];

  for (const target of targets) {
    clearMemoryCache(target);
  }
  clearMemoryCache("categories");
  clearMemoryCache("facets");
  clearMemoryCache("home_products");
  clearMemoryCache("shop_products");

  try {
    revalidateTag("categories", { expire: 0 });
    revalidateTag("products", { expire: 0 });
    revalidateTag("facets", { expire: 0 });
    for (const target of targets) {
      revalidateTag(`categories-${target}`, { expire: 0 });
      revalidateTag(`products-${target}`, { expire: 0 });
      revalidateTag(`facets-${target}`, { expire: 0 });
    }
    revalidatePath("/", "layout");
    revalidatePath("/garments");
    revalidatePath("/jewellery");
    revalidatePath("/shop");
    revalidatePath("/categories");
  } catch {
    // safe no-op outside Next.js server request context
  }
}

// ============================================================================
// 1. STORE CONTROLS CACHING (L1 Memory + L2 Next.js ISR)
// ============================================================================

const fetchStoresControl = unstable_cache(
  async (): Promise<AllStoresControl> => {
    try {
      const [garmentsCounter, jewelleryCounter] = await Promise.all([
        prisma.counter.findUnique({ where: { id: "store-control-garments" } }),
        prisma.counter.findUnique({ where: { id: "store-control-jewellery" } }),
      ]);

      const isGarmentsActive = garmentsCounter ? garmentsCounter.value !== 0 : DEFAULT_STORES_CONTROL.garments.isActive;
      const isJewelleryActive = jewelleryCounter ? jewelleryCounter.value !== 0 : DEFAULT_STORES_CONTROL.jewellery.isActive;

      return {
        garments: {
          ...DEFAULT_STORES_CONTROL.garments,
          isActive: isGarmentsActive,
        },
        jewellery: {
          ...DEFAULT_STORES_CONTROL.jewellery,
          isActive: isJewelleryActive,
        },
      };
    } catch (err) {
      console.warn("[getCachedStoresControl] fallback to default:", err);
      return DEFAULT_STORES_CONTROL;
    }
  },
  ["stores-control"],
  { revalidate: 300, tags: ["stores-control"] }
);

export async function getCachedStoresControl(): Promise<AllStoresControl> {
  const memKey = "stores_control";
  const cached = getFromMemory<AllStoresControl>(memKey);
  if (cached) return cached;

  const result = await fetchStoresControl();
  return setToMemory(memKey, result, 120_000); // 2 min L1 cache
}

// ============================================================================
// 2. CATEGORIES HIERARCHY CACHING
// ============================================================================

function activeCategoryHierarchyFilter() {
  return {
    isActive: true,
  };
}

async function queryActiveCategoryTree(store: "garments" | "jewellery") {
  const db = getDb(store);
  const categories = await db.category.findMany({
    where: {
      parentId: null,
      ...activeCategoryHierarchyFilter(),
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      children: {
        where: activeCategoryHierarchyFilter(),
        select: {
          id: true,
          name: true,
          slug: true,
          imageUrl: true,
          children: {
            where: {
              isActive: true,
            },
            select: { id: true, name: true, slug: true, imageUrl: true },
            orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          },
        },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      },
    },
  });

  // Flatten grandchildren alongside children so product filters & carousels cover 3-level trees seamlessly
  return categories.map((root) => ({
    ...root,
    children: root.children.flatMap((child) => [
      { id: child.id, name: child.name, slug: child.slug, imageUrl: child.imageUrl },
      ...(child.children || []),
    ]),
  }));
}

const fetchCategoriesGarments = unstable_cache(
  async () => queryActiveCategoryTree("garments"),
  ["categories-tree-garments"],
  { revalidate: 600, tags: ["categories", "categories-garments"] }
);

const fetchCategoriesJewellery = unstable_cache(
  async () => queryActiveCategoryTree("jewellery"),
  ["categories-tree-jewellery"],
  { revalidate: 600, tags: ["categories", "categories-jewellery"] }
);

export async function getCachedCategories(store: string = "garments"): Promise<any[]> {
  const normalized = store === "jewellery" ? "jewellery" : "garments";
  const memKey = `categories_${normalized}`;
  const cached = getFromMemory<any[]>(memKey);
  if (cached) return cached;

  const result =
    normalized === "jewellery"
      ? await fetchCategoriesJewellery()
      : await fetchCategoriesGarments();

  return setToMemory(memKey, result, 300_000); // 5 min L1 cache
}

export async function getCachedJewellerySegmentCategoryIds(
  segment?: string | null
): Promise<string[] | null> {
  const norm = normalizeJewellerySegment(segment);
  if (!norm) return null;

  const memKey = `jewellery_segment_cats_${norm}`;
  const cached = getFromMemory<string[]>(memKey);
  if (cached) return cached;

  const targetSegmentId = segmentSlugToId(norm);
  const products = await getDb("jewellery").product.findMany({
    where: {
      status: "ACTIVE",
      category: {
        isActive: true,
        OR: [{ parentId: null }, { parent: { isActive: true } }],
      },
    },
    select: {
      department: true,
      material: true,
      name: true,
      specifications: true,
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
          parent: { select: { id: true, name: true, slug: true } },
        },
      },
    },
    take: 1000,
  });

  const matchingIds = new Set<string>();
  for (const p of products) {
    if (resolveProductJewellerySegment(p) === targetSegmentId) {
      if (p.category?.id) matchingIds.add(p.category.id);
      if (p.category?.parent?.id) matchingIds.add(p.category.parent.id);
    }
  }

  return setToMemory(memKey, Array.from(matchingIds), 90_000);
}

// ============================================================================
// 3. CATALOG FILTER FACETS CACHING (Sizes, Colours)
// ============================================================================

export type FacetsResult = {
  sizes: string[];
  colours: string[];
  categories: any[];
};

const fetchFacetsGarments = unstable_cache(
  async (): Promise<FacetsResult> => {
    const db = getDb("garments");
    const [sizes, colours, categories] = await Promise.all([
      db.productVariant.findMany({
        where: { isActive: true },
        distinct: ["size"],
        select: { size: true },
        take: 30,
      }),
      db.productVariant.findMany({
        where: { isActive: true },
        distinct: ["colour"],
        select: { colour: true },
        take: 30,
      }),
      db.category.findMany({
        where: activeCategoryHierarchyFilter(),
        select: { id: true, name: true, slug: true, parentId: true },
        orderBy: { sortOrder: "asc" },
      }),
    ]);
    return { sizes: sizes.map((s) => s.size), colours: colours.map((c) => c.colour), categories };
  },
  ["filter-facets-garments"],
  { revalidate: 600, tags: ["facets", "facets-garments"] }
);

const fetchFacetsJewellery = unstable_cache(
  async (): Promise<FacetsResult> => {
    const db = getDb("jewellery");
    const [sizes, colours, categories] = await Promise.all([
      db.productVariant.findMany({
        where: { isActive: true },
        distinct: ["size"],
        select: { size: true },
        take: 30,
      }),
      db.productVariant.findMany({
        where: { isActive: true },
        distinct: ["colour"],
        select: { colour: true },
        take: 30,
      }),
      db.category.findMany({
        where: activeCategoryHierarchyFilter(),
        select: { id: true, name: true, slug: true, parentId: true },
        orderBy: { sortOrder: "asc" },
      }),
    ]);
    return { sizes: sizes.map((s) => s.size), colours: colours.map((c) => c.colour), categories };
  },
  ["filter-facets-jewellery"],
  { revalidate: 600, tags: ["facets", "facets-jewellery"] }
);

export async function getCachedFilterFacets(store: string = "garments"): Promise<FacetsResult> {
  const normalized = store === "jewellery" ? "jewellery" : "garments";
  const memKey = `facets_${normalized}`;
  const cached = getFromMemory<FacetsResult>(memKey);
  if (cached) return cached;

  const result =
    normalized === "jewellery"
      ? await fetchFacetsJewellery()
      : await fetchFacetsGarments();

  return setToMemory(memKey, result, 300_000); // 5 min L1 cache
}

// ============================================================================
// 4. BANNERS & PROMOTIONS CACHING
// ============================================================================

const fetchBannersGarments = unstable_cache(
  async () => getDb("garments").banner.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
  ["banners-garments"],
  { revalidate: 300, tags: ["banners", "banners-garments"] }
);

const fetchBannersJewellery = unstable_cache(
  async () => getDb("jewellery").banner.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
  ["banners-jewellery"],
  { revalidate: 300, tags: ["banners", "banners-jewellery"] }
);

export async function getCachedBanners(store: string = "garments"): Promise<any[]> {
  const normalized = store === "jewellery" ? "jewellery" : "garments";
  const memKey = `banners_${normalized}`;
  const cached = getFromMemory<any[]>(memKey);
  if (cached) return cached;

  const result = normalized === "jewellery" ? await fetchBannersJewellery() : await fetchBannersGarments();
  return setToMemory(memKey, result, 180_000);
}

const fetchPromotionsGarments = unstable_cache(
  async () => getDb("garments").promotion.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
  ["promotions-garments"],
  { revalidate: 300, tags: ["promotions", "promotions-garments"] }
);

const fetchPromotionsJewellery = unstable_cache(
  async () => getDb("jewellery").promotion.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
  ["promotions-jewellery"],
  { revalidate: 300, tags: ["promotions", "promotions-jewellery"] }
);

export async function getCachedPromotions(store: string = "garments"): Promise<any[]> {
  const normalized = store === "jewellery" ? "jewellery" : "garments";
  const memKey = `promotions_${normalized}`;
  const cached = getFromMemory<any[]>(memKey);
  if (cached) return cached;

  const result = normalized === "jewellery" ? await fetchPromotionsJewellery() : await fetchPromotionsGarments();
  return setToMemory(memKey, result, 180_000);
}

// ============================================================================
// 5. HOME PAGE PRODUCTS CACHING
// ============================================================================

const productCardSelect = {
  id: true,
  name: true,
  slug: true,
  brand: true,
  fabric: true,
  department: true,
  material: true,
  specifications: true,
  status: true,
  createdAt: true,
  averageRating: true,
  totalReviews: true,
  images: {
    select: { id: true, imageUrl: true, altText: true, sortOrder: true },
    orderBy: { sortOrder: "asc" as const },
    take: 2,
  },
  variants: {
    where: { isActive: true },
    select: {
      id: true,
      colour: true,
      size: true,
      price: true,
      compareAtPrice: true,
      discountPercent: true,
      costPrice: true,
      gstRate: true,
      stockQuantity: true,
    },
  },
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
      parent: { select: { id: true, name: true, slug: true } },
    },
  },
};

const fetchHomeProductsGarments = unstable_cache(
  async () => {
    return getDb("garments").product.findMany({
      where: {
        status: "ACTIVE",
        category: {
          isActive: true,
          OR: [{ parentId: null }, { parent: { isActive: true } }],
        },
      },
      orderBy: [{ createdAt: "desc" }],
      take: 48,
      select: productCardSelect,
    });
  },
  ["home-products-garments"],
  { revalidate: 120, tags: ["products", "products-garments"] }
);

const fetchHomeProductsJewellery = unstable_cache(
  async () => {
    return getDb("jewellery").product.findMany({
      where: {
        status: "ACTIVE",
        category: {
          isActive: true,
          OR: [{ parentId: null }, { parent: { isActive: true } }],
        },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: productCardSelect,
    });
  },
  ["home-products-jewellery"],
  { revalidate: 120, tags: ["products", "products-jewellery"] }
);

export async function getCachedHomeProducts(store: string = "garments"): Promise<any[]> {
  const normalized = store === "jewellery" ? "jewellery" : "garments";
  const memKey = `home_products_${normalized}`;
  let result = getFromMemory<any[]>(memKey);

  if (!result) {
    result =
      normalized === "jewellery"
        ? await fetchHomeProductsJewellery()
        : await fetchHomeProductsGarments();
    setToMemory(memKey, result, 120_000);
  }

  if (normalized === "jewellery" && Array.isArray(result) && result.length > 0) {
    const rates = await getMetalRates();
    return result.map((p: any) => applyDynamicPricingToJewelleryProduct(p, rates));
  }

  return result;
}

// ============================================================================
// 6. ULTRA-FAST SHOP CATALOG CACHING (Instant Category & Store Browsing)
// ============================================================================

export type ShopQueryOptions = {
  store: "garments" | "jewellery";
  categorySlug?: string;
  segment?: string;
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  size?: string;
  colour?: string;
  occasion?: string;
  inStock?: boolean;
  onSale?: boolean;
  sort?: string;
  page?: number;
  pageSize?: number;
};

export async function getCachedShopProducts(options: ShopQueryOptions): Promise<{ items: any[]; total: number }> {
  const {
    store,
    categorySlug,
    segment,
    q,
    minPrice,
    maxPrice,
    size,
    colour,
    occasion,
    inStock,
    onSale,
    sort = "newest",
    page = 1,
    pageSize = 24,
  } = options;

  const targetSegmentSlug = store === "jewellery" ? normalizeJewellerySegment(segment) : null;
  const memKey = `shop_cat_${store}_${targetSegmentSlug || "all"}_${categorySlug || "all"}_${q || ""}_${minPrice || ""}_${maxPrice || ""}_${size || ""}_${colour || ""}_${occasion || ""}_${inStock ? "1" : "0"}_${onSale ? "1" : "0"}_${sort}_${page}`;
  let baseResult = getFromMemory<{ items: any[]; total: number }>(memKey);

  if (!baseResult) {

  const db = getDb(store);

  const where: Prisma.ProductWhereInput = {
    status: "ACTIVE",
    category: {
      isActive: true,
      OR: [
        { parentId: null },
        { parent: { isActive: true } },
      ],
      ...(categorySlug
        ? {
            OR: [
              { slug: categorySlug },
              { parent: { slug: categorySlug, isActive: true } },
            ],
          }
        : {}),
    },
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
            { brand: { contains: q, mode: "insensitive" } },
            { category: { name: { contains: q, mode: "insensitive" } } },
            { variants: { some: { sku: { contains: q, mode: "insensitive" } } } },
          ],
        }
      : {}),
    ...(occasion
      ? {
          occasion: { contains: occasion, mode: "insensitive" },
        }
      : {}),
    variants: {
      some: {
        isActive: true,
        ...(minPrice !== undefined ? { price: { gte: minPrice } } : {}),
        ...(maxPrice !== undefined ? { price: { lte: maxPrice } } : {}),
        ...(size ? { size: { equals: size, mode: "insensitive" } } : {}),
        ...(colour ? { colour: { contains: colour, mode: "insensitive" } } : {}),
        ...(inStock ? { stockQuantity: { gt: 0 } } : {}),
        ...(onSale ? { compareAtPrice: { not: null } } : {}),
      },
    },
  };

  const orderBy =
    sort === "price-asc"
      ? { createdAt: "desc" as const }
      : sort === "price-desc"
      ? { createdAt: "desc" as const }
      : sort === "rating"
      ? { averageRating: "desc" as const }
      : { createdAt: "desc" as const };

  const selectFields = {
    id: true,
    slug: true,
    name: true,
    brand: true,
    fabric: true,
    department: true,
    material: true,
    specifications: true,
    status: true,
    createdAt: true,
    averageRating: true,
    totalReviews: true,
    category: {
      select: {
        id: true,
        name: true,
        slug: true,
        parent: { select: { id: true, name: true, slug: true } },
      },
    },
    images: {
      take: 2,
      orderBy: { sortOrder: "asc" as const },
      select: { imageUrl: true, altText: true },
    },
    variants: {
      where: { isActive: true },
      select: {
        id: true,
        colour: true,
        size: true,
        price: true,
        compareAtPrice: true,
        discountPercent: true,
        costPrice: true,
        gstRate: true,
        stockQuantity: true,
      },
    },
  };

  let items: any[] = [];
  let total = 0;

  if (targetSegmentSlug) {
    const targetSegmentId = segmentSlugToId(targetSegmentSlug);
    const candidates = await db.product.findMany({
      where,
      orderBy,
      take: 1000,
      select: selectFields,
    });
    const matched = candidates.filter(
      (prod) => resolveProductJewellerySegment(prod) === targetSegmentId
    );
    total = matched.length;
    items = matched.slice((page - 1) * pageSize, page * pageSize);
  } else {
    const [dbItems, dbTotal] = await Promise.all([
      db.product.findMany({
        where,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: selectFields,
      }),
      db.product.count({ where }),
    ]);
    items = dbItems;
    total = dbTotal;
  }

  baseResult = setToMemory(memKey, { items, total }, 90_000); // 90s fast DB cache
  }

  if (store === "jewellery" && baseResult.items.length > 0) {
    const rates = await getMetalRates();
    return {
      total: baseResult.total,
      items: baseResult.items.map((p: any) => applyDynamicPricingToJewelleryProduct(p, rates)),
    };
  }

  return baseResult;
}

// ============================================================================
// 7. PRODUCT DETAIL & METADATA CACHING
// ============================================================================

const fetchProductBySlug = async (slug: string, hintStore?: string) => {
  const [garmentsProduct, jewelleryProduct] = await Promise.all([
    getDb("garments").product.findFirst({
      where: { slug },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        variants: { where: { isActive: true }, orderBy: [{ colour: "asc" }, { size: "asc" }] },
        category: { include: { parent: true } },
      },
    }).catch(() => null),
    getDb("jewellery").product.findFirst({
      where: { slug },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        variants: { where: { isActive: true }, orderBy: [{ colour: "asc" }, { size: "asc" }] },
        category: { include: { parent: true } },
      },
    }).catch(() => null),
  ]);

  if (hintStore === "jewellery" && jewelleryProduct) {
    return { product: jewelleryProduct, store: "jewellery" as const };
  }
  if (garmentsProduct) {
    return { product: garmentsProduct, store: "garments" as const };
  }
  if (jewelleryProduct) {
    return { product: jewelleryProduct, store: "jewellery" as const };
  }
  return null;
};

export async function getCachedProductBySlug(slug: string, hintStore?: string): Promise<{ product: any; store: "garments" | "jewellery" } | null> {
  const memKey = `prod_slug_${slug}_${hintStore || "any"}`;
  let result = getFromMemory<{ product: any; store: "garments" | "jewellery" }>(memKey);

  if (!result) {
    result = await fetchProductBySlug(slug, hintStore);
    if (result) setToMemory(memKey, result, 180_000);
  }

  if (result && result.store === "jewellery" && result.product) {
    const rates = await getMetalRates();
    return {
      ...result,
      product: applyDynamicPricingToJewelleryProduct(result.product, rates),
    };
  }
  return result;
}

export const getMemoizedProductBySlug = cache(async (slug: string, hintStore?: string) => {
  return getCachedProductBySlug(slug, hintStore);
});

// ============================================================================
// 8. RELATED PRODUCTS CACHING
// ============================================================================

export async function getCachedRelatedProducts(
  categoryId: string,
  excludeProductId: string,
  store: string = "garments"
): Promise<any[]> {
  const normalized = store === "jewellery" ? "jewellery" : "garments";
  const memKey = `related_${categoryId}_${excludeProductId}_${normalized}`;
  let result = getFromMemory<any[]>(memKey);

  if (!result) {
    const db = getDb(normalized);
    result = await db.product.findMany({
      where: {
        categoryId,
        status: "ACTIVE",
        id: { not: excludeProductId },
        category: {
          isActive: true,
          OR: [{ parentId: null }, { parent: { isActive: true } }],
        },
      },
      take: 4,
      select: {
        id: true,
        name: true,
        slug: true,
        brand: true,
        fabric: true,
        department: true,
        material: true,
        specifications: true,
        status: true,
        createdAt: true,
        averageRating: true,
        totalReviews: true,
        images: {
          select: { id: true, imageUrl: true, altText: true },
          orderBy: { sortOrder: "asc" },
          take: 2,
        },
        variants: {
          where: { isActive: true },
          select: {
            id: true,
            colour: true,
            size: true,
            price: true,
            compareAtPrice: true,
            discountPercent: true,
            costPrice: true,
            gstRate: true,
            stockQuantity: true,
          },
        },
      },
    });
    setToMemory(memKey, result, 300_000);
  }

  if (normalized === "jewellery" && Array.isArray(result) && result.length > 0) {
    const rates = await getMetalRates();
    return result.map((p: any) => applyDynamicPricingToJewelleryProduct(p, rates));
  }

  return result;
}

// ============================================================================
// 9. DETAILED CATEGORIES DIRECTORY CACHING (for /categories)
// ============================================================================

export async function getCachedDetailedCategories(store: string = "garments"): Promise<any[]> {
  const normalized = store === "jewellery" ? "jewellery" : "garments";
  const memKey = `detailed_categories_${normalized}`;
  const cached = getFromMemory<any[]>(memKey);
  if (cached) return cached;

  const db = getDb(normalized);
  const result = await db.category.findMany({
    where: {
      parentId: null,
      ...activeCategoryHierarchyFilter(),
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      children: {
        where: activeCategoryHierarchyFilter(),
        orderBy: { sortOrder: "asc" },
        include: {
          products: {
            where: { status: "ACTIVE" },
            take: 3,
            orderBy: { createdAt: "desc" },
            include: {
              images: { take: 1, orderBy: { sortOrder: "asc" } },
              variants: { where: { isActive: true }, take: 1, orderBy: { price: "asc" } },
            },
          },
        },
      },
      products: {
        where: { status: "ACTIVE" },
        take: 3,
        orderBy: { createdAt: "desc" },
        include: {
          images: { take: 1, orderBy: { sortOrder: "asc" } },
          variants: { where: { isActive: true }, take: 1, orderBy: { price: "asc" } },
        },
      },
    },
  });

  return setToMemory(memKey, result, 300_000);
}
