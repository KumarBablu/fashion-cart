import { NextRequest, NextResponse } from "next/server";
import { getDb, type StoreType } from "@/lib/db";
import { getCurrentAdmin } from "@/lib/auth/session";
import { variantSchema } from "@/lib/validation/schemas";
import { recomputeOrderFinanceLedger } from "@/lib/finance/ledger";

async function locateVariantStore(req: NextRequest, variantId: string) {
  const preferred: StoreType =
    (req.nextUrl.searchParams.get("store") || req.cookies.get("fc_admin_store")?.value) === "jewellery"
      ? "jewellery"
      : "garments";
  const order: StoreType[] = preferred === "jewellery" ? ["jewellery", "garments"] : ["garments", "jewellery"];

  for (const s of order) {
    const db = getDb(s);
    const current = await db.productVariant.findUnique({ where: { id: variantId } });
    if (current) {
      return { store: s, db, current };
    }
  }
  return null;
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; variantId: string }> }
) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { variantId } = await params;
  const body = await req.json().catch(() => null);
  const parsed = variantSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const located = await locateVariantStore(req, variantId);
  if (!located) return NextResponse.json({ error: "Variant not found" }, { status: 404 });

  const { store, db, current } = located;
  const { stockQuantity, ...rest } = parsed.data;

  const variant = await db.$transaction(async (tx) => {
    const updated = await tx.productVariant.update({
      where: { id: variantId },
      data: rest,
    });

    if (stockQuantity !== undefined && stockQuantity !== current.stockQuantity) {
      const delta = stockQuantity - current.stockQuantity;
      await tx.productVariant.update({
        where: { id: variantId },
        data: { stockQuantity },
      });
      await tx.inventoryTransaction.create({
        data: {
          variantId,
          type: "ADJUSTMENT",
          quantity: delta,
          notes: `Manual admin adjustment from ${current.stockQuantity} to ${stockQuantity}`,
        },
      });
    }

    return updated;
  });

  // If costPrice, gstRate, or packagingCost changed, sync existing order ledgers referencing this variant
  if (
    parsed.data.costPrice !== undefined ||
    parsed.data.gstRate !== undefined ||
    parsed.data.packagingCost !== undefined
  ) {
    const affectedItems = await db.orderItem.findMany({
      where: { variantId },
      select: { orderId: true },
      distinct: ["orderId"],
    });
    for (const item of affectedItems) {
      await recomputeOrderFinanceLedger(store, item.orderId, { forceVariantCostSync: true }, db).catch((err) =>
        console.error("Failed to sync order ledger after variant cost update:", err)
      );
    }
  }

  return NextResponse.json({ variant });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ variantId: string }> }
) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { variantId } = await params;
  const located = await locateVariantStore(req, variantId);
  if (!located) return NextResponse.json({ error: "Variant not found" }, { status: 404 });

  const variant = await located.db.productVariant.update({
    where: { id: variantId },
    data: { isActive: false },
  });
  return NextResponse.json({ variant });
}
