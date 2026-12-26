import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { normalizeJewellerySegment, resolveProductJewellerySegment, segmentSlugToId } from "@/lib/jewellery/segments";
import { getMetalRates } from "@/lib/jewellery/metal-rates";
import { applyDynamicPricingToJewelleryProduct } from "@/lib/jewellery/pricing";
import { deduplicateProductImages } from "@/lib/utils/imageUrl";
import { buildWordSuggestions } from "@/lib/search/suggestions";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const store = sp.get("store") === "jewellery" ? "jewellery" : "garments";
  const isJewellery = store === "jewellery";
  const segmentParam = isJewellery ? normalizeJewellerySegment(sp.get("segment")) : null;
  const q = (sp.get("q") || "").trim();

  const db = getDb(store);

  const [categories, activeProducts] = await Promise.all([
    db.category.findMany({
      where: { isActive: true },
      select: { id: true, name: true, slug: true, parentId: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      take: 40,
    }),
    db.product.findMany({
      where: { status: "ACTIVE" },
      select: {
        id: true,
        name: true,
        slug: true,
        brand: true,
        material: true,
        fabric: true,
        occasion: true,
        department: true,
        specifications: true,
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
          orderBy: { sortOrder: "asc" },
          select: { imageUrl: true, altText: true },
        },
        variants: {
          where: { isActive: true },
          select: { price: true, compareAtPrice: true, discountPercent: true, costPrice: true, gstRate: true, stockQuantity: true },
        },
      },
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
      take: 200,
    }),
  ]);

  const metalRates = isJewellery ? await getMetalRates() : null;
  const targetSegmentId = segmentParam ? segmentSlugToId(segmentParam) : null;
  const scopedProducts = targetSegmentId
    ? activeProducts.filter((p) => resolveProductJewellerySegment(p) === targetSegmentId)
    : activeProducts;

  const mapCard = (p: (typeof activeProducts)[number]) => {
    const priced = isJewellery ? applyDynamicPricingToJewelleryProduct(p as any, metalRates) : p;
    const uniqueImgs = deduplicateProductImages(priced.images);
    const prices = priced.variants.map((v: any) => Number(v.price));
    return {
      id: priced.id,
      name: priced.name,
      slug: priced.slug,
      brand: priced.brand,
      category: priced.category,
      imageUrl: uniqueImgs[0]?.imageUrl || "",
      minPrice: prices.length > 0 ? Math.min(...prices) : 0,
      inStock: priced.variants.some((v: any) => v.stockQuantity > 0),
    };
  };

  if (!q) {
    return NextResponse.json({
      store,
      segment: segmentParam,
      suggestions: [],
      categories: categories.filter((c) => !c.parentId).slice(0, 6),
      products: scopedProducts.slice(0, 4).map(mapCard),
    });
  }

  const lowerQ = q.toLowerCase();
  const tokens = lowerQ.split(/\s+/).filter(Boolean);

  const matchingProducts = scopedProducts.filter((p) => {
    const haystack = [
      p.name,
      p.brand || "",
      p.material || "",
      p.fabric || "",
      p.occasion || "",
      p.category?.name || "",
      p.category?.parent?.name || "",
    ]
      .join(" ")
      .toLowerCase();
    return tokens.every((tok) => haystack.includes(tok));
  });

  // Fallback across entire active store if segment filter yielded 0 matches (e.g. searching while inside Coming Soon Gold/Silver)
  const fallbackAllMatches =
    matchingProducts.length === 0 && targetSegmentId
      ? activeProducts.filter((p) => {
          const haystack = [
            p.name,
            p.brand || "",
            p.material || "",
            p.fabric || "",
            p.category?.name || "",
          ]
            .join(" ")
            .toLowerCase();
          return tokens.every((tok) => haystack.includes(tok));
        })
      : [];

  const finalMatches = matchingProducts.length > 0 ? matchingProducts : fallbackAllMatches;
  const suggestionPool = scopedProducts.length > 0 ? scopedProducts : activeProducts;

  const suggestions = buildWordSuggestions(
    q,
    {
      products: suggestionPool,
      categories,
    },
    8
  );

  return NextResponse.json({
    store,
    segment: segmentParam,
    matchedAcrossAllSegments: matchingProducts.length === 0 && fallbackAllMatches.length > 0,
    suggestions,
    categories: categories
      .filter((c) => c.name.toLowerCase().includes(lowerQ))
      .slice(0, 4),
    products: finalMatches.slice(0, 6).map(mapCard),
  });
}
