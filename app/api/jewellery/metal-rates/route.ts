import { NextRequest, NextResponse } from "next/server";
import { getEffectivePublicMetalRates } from "@/lib/jewellery/metal-rates";

export const dynamic = "force-dynamic";

/**
 * Public read-only endpoint exposing today's Gold & Silver bullion rates
 * to the customer Jewellery storefront (60s freshness; pass ?fresh=1 to force poll).
 */
export async function GET(req: NextRequest) {
  try {
    const forceFresh = req.nextUrl.searchParams.get("fresh") === "1";
    const result = await getEffectivePublicMetalRates(forceFresh);
    return NextResponse.json(result, {
      headers: {
        "Cache-Control": forceFresh
          ? "no-store"
          : "public, s-maxage=60, stale-while-revalidate=60",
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
