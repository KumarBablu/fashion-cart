import { NextRequest, NextResponse } from "next/server";
import { parseAllIndiaBullionHtml } from "@/lib/jewellery/bullion-parser";

export const runtime = "edge";
export const preferredRegion = ["bom1", "sin1"];
export const dynamic = "force-dynamic";

const AIB_URLS = [
  "https://allindiabullion.com/",
  "https://allindiabullion.com/gold-rate-today",
] as const;

const AIB_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "en-IN,en-GB;q=0.9,en-US;q=0.8,en;q=0.7",
  "Cache-Control": "no-cache",
  Pragma: "no-cache",
  "Sec-Fetch-Dest": "document",
  "Sec-Fetch-Mode": "navigate",
  "Sec-Fetch-Site": "none",
  "Sec-Fetch-User": "?1",
  "Upgrade-Insecure-Requests": "1",
};

/**
 * Edge relay running in Mumbai (bom1) PoP to fetch All India Bullion live rates
 * directly over Indian transit without crossing US-East datacenter hops.
 */
export async function GET(req: NextRequest) {
  const diagMode = req.nextUrl.searchParams.get("diag") === "1";
  const attempts: { url: string; status: number | null; parsed: boolean; error?: string }[] = [];

  for (const url of AIB_URLS) {
    try {
      const res = await fetch(url, {
        cache: "no-store",
        headers: AIB_HEADERS,
        signal:
          typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
            ? AbortSignal.timeout(5500)
            : undefined,
      });

      if (!res.ok) {
        attempts.push({ url, status: res.status, parsed: false });
        continue;
      }

      const html = await res.text();
      const parsed = parseAllIndiaBullionHtml(html);
      if (parsed) {
        return NextResponse.json(
          {
            ok: true,
            rates: { ...parsed.rates, updatedAtIso: new Date().toISOString() },
            previousCloseRates: parsed.previousCloseRates,
            source: "live-spot" as const,
            feedLabel: parsed.source,
            ...(diagMode ? { attempts } : {}),
          },
          { headers: { "Cache-Control": "no-store" } }
        );
      }

      attempts.push({ url, status: res.status, parsed: false, error: `HTML parsed empty (${html.length}B)` });
    } catch (err: any) {
      attempts.push({
        url,
        status: null,
        parsed: false,
        error: err?.message || "fetch error",
      });
    }
  }

  return NextResponse.json(
    { ok: false, ...(diagMode ? { attempts } : {}) },
    { status: 502, headers: { "Cache-Control": "no-store" } }
  );
}
