import { NextRequest, NextResponse } from "next/server";
import { getEffectivePublicMetalRates, parseAllIndiaBullionHtml, parseIbjaRatesHtml } from "@/lib/jewellery/metal-rates";

export const dynamic = "force-dynamic";

/**
 * Public read-only endpoint exposing today's Gold & Silver bullion rates
 * to the customer Jewellery storefront (3s freshness; pass ?fresh=1 to force poll).
 */
export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const forceFresh = sp.get("fresh") === "1";

    if (sp.get("diag") === "1") {
      const checks = await Promise.all([
        fetch("https://allindiabullion.com/", {
          cache: "no-store",
          signal: AbortSignal.timeout(6000),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0 Safari/537.36" },
        })
          .then(async (r) => ({ status: r.status, parsed: Boolean(parseAllIndiaBullionHtml(await r.text())) }))
          .catch((e: any) => ({ error: String(e?.message || e) })),
        fetch("https://www.ibjarates.com/", {
          cache: "no-store",
          signal: AbortSignal.timeout(6000),
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0 Safari/537.36" },
        })
          .then(async (r) => ({ status: r.status, parsed: Boolean(parseIbjaRatesHtml(await r.text())) }))
          .catch((e: any) => ({ error: String(e?.message || e) })),
      ]);
      return NextResponse.json({ aib: checks[0], ibja: checks[1] }, { headers: { "Cache-Control": "no-store" } });
    }

    const result = await getEffectivePublicMetalRates(forceFresh);
    return NextResponse.json(result, {
      headers: {
        "Cache-Control": forceFresh
          ? "no-store"
          : "public, s-maxage=3, stale-while-revalidate=5",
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
