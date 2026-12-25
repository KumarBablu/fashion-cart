import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentAdmin } from "@/lib/auth/session";
import { invalidateStoreCatalogCache } from "@/lib/data/cache";
import { generateCategoryListingIdentifiers } from "@/lib/products/listing-code";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || !Array.isArray(body.productIds) || body.productIds.length === 0) {
      return NextResponse.json({ error: "No products selected" }, { status: 400 });
    }

    const storeParam = req.nextUrl.searchParams.get("store");
    const cookieStore = req.cookies.get("fc_admin_store")?.value;
    const store = storeParam === "jewellery" || (!storeParam && cookieStore === "jewellery") ? "jewellery" : "garments";
    const db = getDb(store);

    const { productIds, action, categoryId } = body;

    switch (action) {
      case "ACTIVATE": {
        const result = await db.product.updateMany({
          where: { id: { in: productIds } },
          data: { status: "ACTIVE" },
        });
        await invalidateStoreCatalogCache(store);
        return NextResponse.json({
          success: true,
          count: result.count,
          message: `Activated ${result.count} products successfully.`,
        });
      }

      case "DRAFT":
      case "INACTIVE": {
        const result = await db.product.updateMany({
          where: { id: { in: productIds } },
          data: { status: "DRAFT" },
        });
        await invalidateStoreCatalogCache(store);
        return NextResponse.json({
          success: true,
          count: result.count,
          message: `Set ${result.count} products to Draft / Inactive.`,
        });
      }

      case "ARCHIVE": {
        const result = await db.product.updateMany({
          where: { id: { in: productIds } },
          data: { status: "ARCHIVED" },
        });
        await invalidateStoreCatalogCache(store);
        return NextResponse.json({
          success: true,
          count: result.count,
          message: `Archived ${result.count} products successfully.`,
        });
      }

      case "CHANGE_CATEGORY": {
        if (!categoryId) {
          return NextResponse.json({ error: "No target category provided" }, { status: 400 });
        }
        let updatedCount = 0;
        let lastDeptName = "";
        for (const prodId of productIds) {
          const generated = await generateCategoryListingIdentifiers(db, store, categoryId, {
            excludeProductId: prodId,
          });
          lastDeptName = generated.subcategory || generated.department;
          await db.product.update({
            where: { id: prodId },
            data: {
              categoryId,
              listingId: generated.listingId,
              productId: generated.productId,
              department: generated.department,
              subcategory: generated.subcategory,
              categoryPath: generated.categoryPath,
            },
          });
          updatedCount += 1;
        }
        await invalidateStoreCatalogCache(store);
        return NextResponse.json({
          success: true,
          count: updatedCount,
          message: `Moved ${updatedCount} products to ${lastDeptName || "selected category"} with updated JYOMERA listing IDs.`,
        });
      }

      case "DELETE": {
        // Fast, non-blocking batch set deletion across all selected product IDs
        
        // 1. Unlink historical order items safely
        await db.orderItem.updateMany({
          where: { productId: { in: productIds } },
          data: { productId: null, variantId: null },
        });
        await db.orderItem.updateMany({
          where: { variant: { productId: { in: productIds } } },
          data: { productId: null, variantId: null },
        });

        // 2. Batch delete dependent child entities
        await db.inventoryTransaction.deleteMany({
          where: { variant: { productId: { in: productIds } } },
        });
        await db.cartItem.deleteMany({
          where: {
            OR: [
              { productId: { in: productIds } },
              { variant: { productId: { in: productIds } } },
            ],
          },
        });
        await db.wishlistItem.deleteMany({
          where: { productId: { in: productIds } },
        });
        await db.review.deleteMany({
          where: { productId: { in: productIds } },
        });
        await db.productImage.deleteMany({
          where: { productId: { in: productIds } },
        });
        await db.productVariant.deleteMany({
          where: { productId: { in: productIds } },
        });

        // 3. Batch delete all selected products in 1 single query
        const result = await db.product.deleteMany({
          where: { id: { in: productIds } },
        });

        await invalidateStoreCatalogCache(store);
        return NextResponse.json({
          success: true,
          deletedCount: result.count,
          message: `Permanently removed ${result.count} products from catalog.`,
        });
      }

      default:
        return NextResponse.json({ error: "Invalid bulk action" }, { status: 400 });
    }
  } catch (error: any) {
    console.error("Bulk product operation error:", error);
    return NextResponse.json({ error: error.message || "Failed to process bulk operation" }, { status: 500 });
  }
}
