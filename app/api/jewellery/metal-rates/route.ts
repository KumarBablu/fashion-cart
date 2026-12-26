import { NextResponse } from "next/server";
import { getEffectivePublicMetalRates } from "@/lib/jewellery/metal-rates";

export const dynamic = "force-dynamic";

/**
 * Public read-only endpoint exposing today's Gold & Silver bullion rates
 * to the customer Jewellery storefront.
 */
export async function GET() {
  try {
    const result = await getEffectivePublicMetalRates();
    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (err) {
    console.error("[GET /api/jewellery/metal-rates]", err);
    return NextResponse.json(
      { error: "Unable to load live bullion rates right now." },
      { status: 500 }
    );
  }
}
