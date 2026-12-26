import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentAdmin } from "@/lib/auth/session";
import { productSchema } from "@/lib/validation/schemas";
import { invalidateStoreCatalogCache } from "@/lib/data/cache";
import { generateCategoryListingIdentifiers } from "@/lib/products/listing-code";
import { getMetalRates } from "@/lib/jewellery/metal-rates";
import { applyDynamicPricingToJewelleryProduct, computeJewelleryVariantPricing } from "@/lib/jewellery/pricing";
import { resolveProductJewellerySegment } from "@/lib/jewellery/segments";

async function findProductAndStore(slug: string) {
  // Check garments first
  let store: "garments" | "jewellery" = "garments";
  let product = await getDb("garments").product.findFirst({
    where: { slug },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      variants: { where: { isActive: true }, orderBy: [{ colour: "asc" }, { size: "asc" }] },
      category: { include: { parent: true } },
    },
  });

  if (!product) {
    store = "jewellery";
    product = await getDb("jewellery").product.findFirst({
      where: { slug },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        variants: { where: { isActive: true }, orderBy: [{ colour: "asc" }, { size: "asc" }] },
        category: { include: { parent: true } },
      },
    });
  }

  return { product, store };
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { product, store } = await findProductAndStore(slug);

  if (!product || product.status !== "ACTIVE") {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const related = await getDb(store).product.findMany({
    where: { categoryId: product.categoryId, status: "ACTIVE", id: { not: product.id } },
    take: 8,
    include: { images: { take: 1, orderBy: { sortOrder: "asc" } }, variants: { where: { isActive: true } } },
  });

  if (store === "jewellery") {
    const metalRates = await getMetalRates();
    return NextResponse.json({
      product: applyDynamicPricingToJewelleryProduct(product as any, metalRates),
      related: related.map((r) => applyDynamicPricingToJewelleryProduct(r as any, metalRates)),
      store,
    });
  }

  return NextResponse.json({ product, related, store });
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { slug } = await params;
  const { store, product: existingProduct } = await findProductAndStore(slug);
  if (!existingProduct) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = productSchema.partial().safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const fieldName = firstIssue?.path?.length ? `${firstIssue.path.join(".")}: ` : "";
    return NextResponse.json(
      { error: `${fieldName}${firstIssue?.message || "Invalid input"}` },
      { status: 400 }
    );
  }

  const db = getDb(store);
  const targetCategoryId = parsed.data.categoryId || existingProduct.categoryId;
  const categoryChanged = Boolean(
    parsed.data.categoryId && parsed.data.categoryId !== existingProduct.categoryId
  );
  const needsCodeSync =
    categoryChanged ||
    !existingProduct.listingId ||
    !existingProduct.productId ||
    existingProduct.productId.startsWith("FC-");

  let codeUpdates: Record<string, any> = {};
  if (needsCodeSync && targetCategoryId) {
    const generated = await generateCategoryListingIdentifiers(db, store, targetCategoryId, {
      excludeProductId: existingProduct.id,
      preferredCategoryName: parsed.data.subcategory,
    });
    codeUpdates = {
      listingId: generated.listingId,
      productId: generated.productId,
      department: parsed.data.department?.trim() || generated.department,
      subcategory: generated.subcategory,
      categoryPath: generated.categoryPath,
    };
  }

  const { primaryVariantSync, ...productUpdates } = parsed.data;
  const product = await db.product.update({
    where: { slug },
    data: {
      ...(productUpdates as any),
      ...codeUpdates,
    },
  });

  if (store === "jewellery" && primaryVariantSync) {
    const metalRates = await getMetalRates();
    const seg = resolveProductJewellerySegment({
      department: product.department,
      material: product.material,
      name: product.name,
      specifications: product.specifications,
    });
    const firstVariant = await db.productVariant.findFirst({
      where: { productId: product.id },
      orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
    });
    const computed = computeJewelleryVariantPricing({
      segment: seg,
      specifications: product.specifications as Record<string, unknown>,
      variantPrice: primaryVariantSync.price ?? (firstVariant ? Number(firstVariant.price) : 0),
      variantCompareAtPrice:
        primaryVariantSync.compareAtPrice !== undefined
          ? primaryVariantSync.compareAtPrice
          : firstVariant?.compareAtPrice
          ? Number(firstVariant.compareAtPrice)
          : null,
      variantDiscountPercent:
        primaryVariantSync.discountPercent !== undefined
          ? primaryVariantSync.discountPercent
          : firstVariant?.discountPercent
          ? Number(firstVariant.discountPercent)
          : null,
      variantCostPrice:
        primaryVariantSync.costPrice !== undefined
          ? primaryVariantSync.costPrice
          : firstVariant?.costPrice
          ? Number(firstVariant.costPrice)
          : null,
      variantGstRate: primaryVariantSync.gstRate ?? 3,
      metalRates,
    });

    if (firstVariant) {
      await db.productVariant.update({
        where: { id: firstVariant.id },
        data: {
          price: computed.sellingPrice > 0 ? computed.sellingPrice : Number(firstVariant.price),
          compareAtPrice: computed.compareAtPrice,
          discountPercent: computed.discountPercent,
          costPrice: computed.costPrice,
          gstRate: computed.gstRate,
        },
      });
    } else if (computed.sellingPrice > 0) {
      const skuPrefix = product.productId || product.slug.toUpperCase().slice(0, 10);
      await db.productVariant.create({
        data: {
          productId: product.id,
          sku: `${skuPrefix}-V1`,
          colour: primaryVariantSync.colour?.trim() || (seg === "SILVER" ? "Sterling Silver" : "Gold"),
          size: primaryVariantSync.size?.trim() || "Free Size",
          price: computed.sellingPrice,
          compareAtPrice: computed.compareAtPrice,
          discountPercent: computed.discountPercent,
          costPrice: computed.costPrice,
          gstRate: computed.gstRate,
          stockQuantity: Math.max(0, Number(primaryVariantSync.stockQuantity ?? 1)),
          isActive: true,
        },
      });
    }
  }

  await invalidateStoreCatalogCache(store);
  return NextResponse.json({ product });
}

// Archive rather than hard-delete when historical orders reference this product.
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { slug } = await params;
  const { store } = await findProductAndStore(slug);

  const product = await getDb(store).product.update({ where: { slug }, data: { status: "ARCHIVED" } });
  await invalidateStoreCatalogCache(store);
  return NextResponse.json({ product });
}
