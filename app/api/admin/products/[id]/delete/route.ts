import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentAdmin } from "@/lib/auth/session";
import { invalidateStoreCatalogCache } from "@/lib/data/cache";

async function handleDeleteOrArchive(req: NextRequest, id: string) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const store = searchParams.get("store") || req.cookies.get("fc_admin_store")?.value || "garments";
  let resolvedStore: "garments" | "jewellery" = store === "jewellery" ? "jewellery" : "garments";
  let db = getDb(resolvedStore);

  try {
    const body = await req.json().catch(() => ({}));
    const isHardDelete = body?.hard !== false;

    let product = await db.product.findUnique({ where: { id } });
    if (!product) {
      resolvedStore = store === "jewellery" ? "garments" : "jewellery";
      db = getDb(resolvedStore);
      product = await db.product.findUnique({ where: { id } });
    }

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    if (!isHardDelete) {
      await db.product.update({
        where: { id },
        data: { status: "ARCHIVED" },
      });
      await invalidateStoreCatalogCache(resolvedStore);

      return NextResponse.json({
        success: true,
        deleted: false,
        archived: true,
        message: "Product archived and hidden from storefronts.",
      });
    }

    // Batch transaction (single round-trip, PgBouncer-safe across remote regions)
    await db.$transaction([
      db.orderItem.updateMany({
        where: { productId: id },
        data: { productId: null, variantId: null },
      }),
      db.orderItem.updateMany({
        where: { variant: { productId: id } },
        data: { productId: null, variantId: null },
      }),
      db.inventoryTransaction.deleteMany({
        where: { variant: { productId: id } },
      }),
      db.cartItem.deleteMany({
        where: {
          OR: [{ productId: id }, { variant: { productId: id } }],
        },
      }),
      db.wishlistItem.deleteMany({ where: { productId: id } }),
      db.review.deleteMany({ where: { productId: id } }),
      db.productImage.deleteMany({ where: { productId: id } }),
      db.productVariant.deleteMany({ where: { productId: id } }),
      db.product.delete({ where: { id } }),
    ]);

    await invalidateStoreCatalogCache(resolvedStore);

    return NextResponse.json({
      success: true,
      deleted: true,
      archived: false,
      message: "Product permanently removed from database.",
    });
  } catch (err: unknown) {
    console.error("Delete product error:", err);
    return NextResponse.json(
      { error: "Failed to delete product: " + (err as Error)?.message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handleDeleteOrArchive(req, id);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handleDeleteOrArchive(req, id);
}
