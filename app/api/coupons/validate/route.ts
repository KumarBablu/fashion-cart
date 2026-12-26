import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { rateLimit, clientKeyFromRequest } from "@/lib/rate-limit";
import { z } from "zod";

const schema = z.object({
  code: z.string().trim().min(1).max(64),
  subtotal: z.number().positive(),
  store: z.enum(["garments", "jewellery"]).optional(),
});

export async function POST(req: NextRequest) {
  try {
    if (!rateLimit(clientKeyFromRequest(req, "coupon-validate"), 20, 15 * 60 * 1000)) {
      return NextResponse.json(
        { error: "Too many coupon checks. Please wait a few minutes before trying again." },
        { status: 429 }
      );
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please log in to apply promo coupons." }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid coupon code request" }, { status: 400 });
    }

    const { code, subtotal } = parsed.data;
    const requestedStore =
      parsed.data.store ||
      (req.cookies.get("fc_store")?.value === "jewellery" ? "jewellery" : "garments");
    const db = getDb(requestedStore);

    const coupon = await db.coupon.findUnique({
      where: { code: code.toUpperCase().trim() },
    });

    if (!coupon || !coupon.isActive) {
      return NextResponse.json({ error: "Invalid or expired coupon code." }, { status: 404 });
    }

    const now = new Date();
    if (coupon.startDate && new Date(coupon.startDate) > now) {
      return NextResponse.json({ error: "This coupon code is not active yet." }, { status: 400 });
    }

    if (coupon.endDate && new Date(coupon.endDate) < now) {
      return NextResponse.json({ error: "This coupon code has expired." }, { status: 400 });
    }

    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
      return NextResponse.json({ error: "Coupon code usage limit has been reached." }, { status: 400 });
    }

    if (coupon.minOrderAmount && subtotal < Number(coupon.minOrderAmount)) {
      return NextResponse.json(
        { error: `Minimum order subtotal of ₹${coupon.minOrderAmount} required for this coupon.` },
        { status: 400 }
      );
    }

    let discountAmount = 0;
    if (coupon.discountType === "PERCENTAGE") {
      discountAmount = (subtotal * Number(coupon.discountValue)) / 100;
      if (coupon.maxDiscountAmount && discountAmount > Number(coupon.maxDiscountAmount)) {
        discountAmount = Number(coupon.maxDiscountAmount);
      }
    } else {
      discountAmount = Number(coupon.discountValue);
    }

    // Ensure discount does not exceed subtotal
    discountAmount = Math.min(subtotal, Math.round(discountAmount * 100) / 100);

    return NextResponse.json({
      valid: true,
      coupon: {
        id: coupon.id,
        code: coupon.code,
        description: coupon.description,
        discountType: coupon.discountType,
        discountValue: Number(coupon.discountValue),
        discountAmount,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
