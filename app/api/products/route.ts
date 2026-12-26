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

  let sorted = pagedItems;
  if (sort === "price_asc" || sort === "price_desc") {
    sorted = [...pagedItems].sort((a, b) => {
      const pa = Math.min(...a.variants.map((v) => v.price.toNumber()));
      const pb = Math.min(...b.variants.map((v) => v.price.toNumber()));
      return sort === "price_asc" ? pa - pb : pb - pa;
    });
  } else if (sort === "discount") {
    sorted = [...pagedItems].sort((a, b) => {
      const discA = Math.max(
        0,
        ...a.variants.map((v) =>
          v.compareAtPrice ? v.compareAtPrice.toNumber() - v.price.toNumber() : 0
        )
      );
      const discB = Math.max(
        0,
        ...b.variants.map((v) =>
          v.compareAtPrice ? v.compareAtPrice.toNumber() - v.price.toNumber() : 0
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

  const customPid = parsed.data.productId?.trim();
  const finalProductId =
    customPid && !customPid.startsWith("FC-") ? customPid : generated.productId;
  const finalListingId = parsed.data.listingId?.trim() || generated.listingId;

  const product = await db.product.create({
    data: {
      ...(parsed.data as any),
      listingId: finalListingId,
      productId: finalProductId,
      department: parsed.data.department?.trim() || generated.department,
      subcategory: parsed.data.subcategory?.trim() || generated.subcategory,
      categoryPath: parsed.data.categoryPath?.trim() || generated.categoryPath,
    },
  });
  await invalidateStoreCatalogCache(store);
  return NextResponse.json({ product }, { status: 201 });
}
