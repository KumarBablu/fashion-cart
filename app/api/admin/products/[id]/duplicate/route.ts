import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentAdmin } from "@/lib/auth/session";
import { invalidateStoreCatalogCache } from "@/lib/data/cache";
import { generateCategoryListingIdentifiers } from "@/lib/products/listing-code";
import { deduplicateProductImages } from "@/lib/utils/imageUrl";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const storeParam = req.nextUrl.searchParams.get("store");
  const cookieStore = req.cookies.get("fc_admin_store")?.value;
  let resolvedStore: "garments" | "jewellery" =
    storeParam === "jewellery" || (!storeParam && cookieStore === "jewellery") ? "jewellery" : "garments";
  let db = getDb(resolvedStore);

  try {
    let original = await db.product.findUnique({
      where: { id },
      include: {
        images: true,
        variants: true,
      },
    });

    if (!original) {
      resolvedStore = resolvedStore === "jewellery" ? "garments" : "jewellery";
      db = getDb(resolvedStore);
      original = await db.product.findUnique({
        where: { id },
        include: {
          images: true,
          variants: true,
        },
      });
    }

    if (!original) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const newSlug = `${original.slug}-copy-${Date.now().toString().slice(-4)}`;
    const newName = `${original.name} (Copy)`;
    const generated = await generateCategoryListingIdentifiers(
      db,
      resolvedStore,
      original.categoryId
    );

    const duplicated = await db.product.create({
      data: {
        name: newName,
        slug: newSlug,
        productId: generated.productId,
        listingId: generated.listingId,
        department: generated.department,
        subcategory: generated.subcategory,
        categoryPath: generated.categoryPath,
        description: original.description,
        categoryId: original.categoryId,
        brand: original.brand,
        fabric: original.fabric,
        status: "DRAFT", // Duplicated items start as DRAFT for safe editing
        isFeatured: false,
        isNewArrival: false,
        isBestSeller: false,
        tags: original.tags,
        specifications: original.specifications as object,
        sizeChart: original.sizeChart as object,
        images: {
          create: deduplicateProductImages(original.images).map((img, idx) => ({
            imageUrl: img.imageUrl,
            altText: img.altText,
            sortOrder: idx,
          })),
        },
        variants: {
          create: original.variants.map((v, i) => ({
            sku: `${v.sku}-COPY-${Date.now().toString().slice(-4)}-${i + 1}`,
            colour: v.colour,
            size: v.size,
            price: v.price,
            compareAtPrice: v.compareAtPrice,
            stockQuantity: v.stockQuantity,
            isActive: true,
          })),
        },
      },
    });

    await invalidateStoreCatalogCache(resolvedStore);
    return NextResponse.json({ success: true, product: duplicated }, { status: 201 });
  } catch (err: unknown) {
    console.error("Duplicate product error:", err);
    return NextResponse.json({ error: "Failed to duplicate product" }, { status: 500 });
  }
}
