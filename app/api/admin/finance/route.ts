import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentAdmin } from "@/lib/auth/session";
import { getDb, type StoreType } from "@/lib/db";
import { backfillStoreFinanceLedgers, recomputeOrderFinanceLedger } from "@/lib/finance/ledger";
import { getCombinedFinanceDashboard } from "@/lib/finance/analytics";

const updateLedgerSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update-order-ledger"),
    store: z.enum(["garments", "jewellery"]),
    orderId: z.string().min(1),
    actualShippingCost: z.number().min(0).optional(),
    gatewayFee: z.number().min(0).optional(),
    codFee: z.number().min(0).optional(),
    packagingCost: z.number().min(0).optional(),
    otherCharges: z.number().min(0).optional(),
    otherChargesNotes: z.string().max(400).optional().nullable(),
  }),
  z.object({
    action: z.literal("update-variant-cost"),
    store: z.enum(["garments", "jewellery"]),
    variantId: z.string().min(1),
    costPrice: z.number().min(0).nullable(),
    gstRate: z.number().min(0).max(28).nullable().optional(),
    packagingCost: z.number().min(0).nullable().optional(),
    syncHistoricalOrders: z.boolean().optional(),
  }),
]);

export async function GET(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const daysParam = req.nextUrl.searchParams.get("days");
  const rangeDays =
    daysParam === "all" ? null : Math.max(1, Math.min(365, Number(daysParam || 30) || 30));

  const data = await getCombinedFinanceDashboard(rangeDays);
  return NextResponse.json(data);
}

export async function PATCH(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = updateLedgerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid finance update payload" },
      { status: 400 }
    );
  }

  const payload = parsed.data;
  const store: StoreType = payload.store;
  const db = getDb(store);

  if (payload.action === "update-order-ledger") {
    const ledger = await recomputeOrderFinanceLedger(
      store,
      payload.orderId,
      {
        actualShippingCost: payload.actualShippingCost,
        shippingCostOverridden: payload.actualShippingCost !== undefined ? true : undefined,
        gatewayFee: payload.gatewayFee,
        codFee: payload.codFee,
        packagingCost: payload.packagingCost,
        otherCharges: payload.otherCharges,
        otherChargesNotes: payload.otherChargesNotes,
      },
      db
    );
    if (!ledger) {
      return NextResponse.json({ error: "Order not found in selected store" }, { status: 404 });
    }
    return NextResponse.json({ success: true, ledger });
  }

  // action === "update-variant-cost"
  const updatedVariant = await db.productVariant.update({
    where: { id: payload.variantId },
    data: {
      costPrice: payload.costPrice,
      ...(payload.gstRate !== undefined ? { gstRate: payload.gstRate } : {}),
      ...(payload.packagingCost !== undefined ? { packagingCost: payload.packagingCost } : {}),
    },
  });

  let syncedOrders = 0;
  if (payload.syncHistoricalOrders !== false) {
    const items = await db.orderItem.findMany({
      where: { variantId: payload.variantId },
      select: { orderId: true },
      distinct: ["orderId"],
    });
    for (const it of items) {
      await recomputeOrderFinanceLedger(store, it.orderId, { forceVariantCostSync: true }, db);
      syncedOrders += 1;
    }
  }

  return NextResponse.json({ success: true, variant: updatedVariant, syncedOrders });
}

export async function POST(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const forceVariantCostSync = Boolean(body?.forceVariantCostSync);

  const [garmentsSynced, jewellerySynced] = await Promise.all([
    backfillStoreFinanceLedgers("garments", { forceVariantCostSync }),
    backfillStoreFinanceLedgers("jewellery", { forceVariantCostSync }),
  ]);

  return NextResponse.json({
    success: true,
    garmentsSynced,
    jewellerySynced,
  });
}
