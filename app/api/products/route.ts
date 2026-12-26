import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getDb } from "@/lib/db";
import { getCurrentAdmin } from "@/lib/auth/session";
import { productSchema } from "@/lib/validation/schemas";
import { invalidateStoreCatalogCache } from "@/lib/data/cache";
import { generateCategoryListingIdentifiers } from "@/lib/products/listing-code";
import {
  normalizeJewellerySegment,
  resolveProductJewellerySegment,
  segmentSlugToId,
} from "@/lib/jewellery/segments";
import { getMetalRates } from "@/lib/jewellery/metal-rates";
import { applyDynamicPricingToJewelleryProduct, computeJewelleryVariantPricing } from "@/lib/jewellery/pricing";

const PAGE_SIZE = 20;

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const store = sp.get("store") === "jewellery" ? "jewellery" : "garments";
  const db = getDb(store);

  const q = sp.get("q")?.trim();
  const category = sp.get("category");
  const subcategory = sp.get("subcategory");
  const segmentParam = store === "jewellery" ? normalizeJewellerySegment(sp.get("segment")) : null;
  const minPrice = sp.get("minPrice") ? Number(sp.get("minPrice")) : undefined;
  const maxPrice = sp.get("maxPrice") ? Number(sp.get("maxPrice")) : undefined;
  const size = sp.get("size");
  const colour = sp.get("colour");
  const inStock = sp.get("inStock") === "true";
  const onSale = sp.get("onSale") === "true";
  const brand = sp.get("brand");
  const sort = sp.get("sort") ?? "newest";
  const page = Math.max(1, Number(sp.get("page") ?? 1));
  const limitParam = sp.get("limit") || sp.get("pageSize");
  const isAll = sp.get("all") === "true";
  const limit = isAll ? 1000 : limitParam ? Math.min(1000, Math.max(1, Number(limitParam))) : PAGE_SIZE;

  const categorySlug = subcategory ?? category;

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
    ...(brand ? { brand: { equals: brand, mode: "insensitive" } } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
            { brand: { contains: q, mode: "insensitive" } },
            { category: { name: { contains: q, mode: "insensitive" } } },
            { category: { parent: { name: { contains: q, mode: "insensitive" } } } },
            { variants: { some: { sku: { contains: q, mode: "insensitive" } } } },
            { variants: { some: { colour: { contains: q, mode: "insensitive" } } } },
            { variants: { some: { size: { contains: q, mode: "insensitive" } } } },
          ],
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

  const orderBy: Prisma.ProductOrderByWithRelationInput =
    sort === "newest"
      ? { createdAt: "desc" }
      : sort === "rating"
      ? { averageRating: "desc" }
      : { createdAt: "desc" };

  const items = await db.product.findMany({
    where,
    orderBy,
    skip: segmentParam || isAll ? 0 : (page - 1) * limit,
    take: segmentParam ? 1000 : limit,
    include: {
      images: { take: 2, orderBy: { sortOrder: "asc" } },
      variants: { where: { isActive: true } },
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
          parent: { select: { id: true, name: true, slug: true } },
        },
      },
    },
  });

  const targetSegId = segmentParam ? segmentSlugToId(segmentParam) : null;
  const filteredBySegment = targetSegId
    ? items.filter((p) => resolveProductJewellerySegment(p) === targetSegId)
    : items;
  const total = targetSegId
    ? filteredBySegment.length
    : await db.product.count({ where });
  const pagedItems = targetSegId && !isAll
    ? filteredBySegment.slice((page - 1) * limit, page * limit)
    : filteredBySegment;

  const metalRates = store === "jewellery" ? await getMetalRates() : null;
  const pricedItems = store === "jewellery"
    ? pagedItems.map((p) => applyDynamicPricingToJewelleryProduct(p as any, metalRates))
    : pagedItems;

  let sorted = pricedItems;
  if (sort === "price_asc" || sort === "price_desc") {
    sorted = [...pricedItems].sort((a: any, b: any) => {
      const pa = Math.min(...a.variants.map((v: any) => Number(v.price)));
      const pb = Math.min(...b.variants.map((v: any) => Number(v.price)));
      return sort === "price_asc" ? pa - pb : pb - pa;
    });
  } else if (sort === "discount") {
    sorted = [...pricedItems].sort((a: any, b: any) => {
      const discA = Math.max(
        0,
        ...a.variants.map((v: any) =>
          v.compareAtPrice ? Number(v.compareAtPrice) - Number(v.price) : 0
        )
      );
      const discB = Math.max(
        0,
        ...b.variants.map((v: any) =>
          v.compareAtPrice ? Number(v.compareAtPrice) - Number(v.price) : 0
        )
      );
      return discB - discA;
    });
  }

  return NextResponse.json({
    products: sorted,
    pagination: { page, pageSize: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) },
  });
}

// Admin only: create a product (variants/images added via separate calls).
export async function POST(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const store = sp.get("store") === "jewellery" ? "jewellery" : "garments";
  const db = getDb(store);

  const body = await req.json().catch(() => null);
  const parsed = productSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const existing = await db.product.findUnique({ where: { slug: parsed.data.slug } });
  if (existing) {
    return NextResponse.json({ error: "A product with this slug already exists." }, { status: 409 });
  }

  const generated = await generateCategoryListingIdentifiers(
    db,
    store,
    parsed.data.categoryId,
    { preferredCategoryName: parsed.data.subcategory }
  );

  const { primaryVariantSync, ...productData } = parsed.data;
  const customPid = productData.productId?.trim();
  const finalProductId =
    customPid && !customPid.startsWith("FC-") ? customPid : generated.productId;
  const finalListingId = productData.listingId?.trim() || generated.listingId;

  const product = await db.product.create({
    data: {
      ...(productData as any),
      listingId: finalListingId,
      productId: finalProductId,
      department: productData.department?.trim() || generated.department,
      subcategory: productData.subcategory?.trim() || generated.subcategory,
      categoryPath: productData.categoryPath?.trim() || generated.categoryPath,
    },
  });

  if (primaryVariantSync) {
    const metalRates = store === "jewellery" ? await getMetalRates() : null;
    const seg =
      store === "jewellery"
        ? resolveProductJewellerySegment({
            department: product.department,
            material: product.material,
            name: product.name,
            specifications: product.specifications,
          })
        : null;
    const computed =
      store === "jewellery" && seg
        ? computeJewelleryVariantPricing({
            segment: seg,
            specifications: product.specifications as Record<string, unknown>,
            variantPrice: primaryVariantSync.price ?? 0,
            variantCompareAtPrice: primaryVariantSync.compareAtPrice ?? null,
            variantDiscountPercent: primaryVariantSync.discountPercent ?? null,
            variantCostPrice: primaryVariantSync.costPrice ?? null,
            variantGstRate: primaryVariantSync.gstRate ?? 3,
            metalRates,
          })
        : null;
    const finalPrice = computed && computed.sellingPrice > 0 ? computed.sellingPrice : Number(primaryVariantSync.price || 0);
    if (finalPrice > 0) {
      const stockQty = Math.max(0, Number(primaryVariantSync.stockQuantity ?? 1));
      const skuPrefix = finalProductId || product.slug.toUpperCase().slice(0, 10);
      const variant = await db.productVariant.create({
        data: {
          productId: product.id,
          sku: `${skuPrefix}-V1`,
          colour: primaryVariantSync.colour?.trim() || (seg === "SILVER" ? "Sterling Silver" : "Gold"),
          size: primaryVariantSync.size?.trim() || "Free Size",
          price: finalPrice,
          compareAtPrice: computed?.compareAtPrice ?? primaryVariantSync.compareAtPrice ?? null,
          discountPercent: computed?.discountPercent ?? primaryVariantSync.discountPercent ?? null,
          costPrice: computed ? computed.costPrice : primaryVariantSync.costPrice ?? null,
          gstRate: computed ? computed.gstRate : primaryVariantSync.gstRate ?? (store === "jewellery" ? 3 : null),
          stockQuantity: stockQty,
          isActive: true,
        },
      });
      if (stockQty > 0) {
        await db.inventoryTransaction.create({
          data: {
            variantId: variant.id,
            type: "STOCK_IN",
            quantity: stockQty,
            notes: "Initial stock created with listing",
          },
        });
      }
    }
  }

  await invalidateStoreCatalogCache(store);
  return NextResponse.json({ product }, { status: 201 });
}
