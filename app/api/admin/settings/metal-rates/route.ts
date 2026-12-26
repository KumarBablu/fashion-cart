import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth/session";
import { invalidateStoreCatalogCache } from "@/lib/data/cache";
import {
  fetchLiveBullionSpotRates,
  getConfiguredMetalRates,
  getEffectivePublicMetalRates,
  saveMetalRates,
} from "@/lib/jewellery/metal-rates";
import { z } from "zod";

const updateSchema = z.object({
  gold24kPerGram: z.number().min(0).max(500000),
  gold22kPerGram: z.number().min(0).max(500000).optional(),
  gold21kPerGram: z.number().min(0).max(500000).optional(),
  gold20kPerGram: z.number().min(0).max(500000).optional(),
  gold18kPerGram: z.number().min(0).max(500000).optional(),
  gold14kPerGram: z.number().min(0).max(500000).optional(),
  silver999PerGram: z.number().min(0).max(50000),
  silver925PerGram: z.number().min(0).max(50000).optional(),
});

export async function GET(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const action = req.nextUrl.searchParams.get("action");
  if (action === "fetch-live") {
    const live = await fetchLiveBullionSpotRates();
    if (!live) {
      return NextResponse.json(
        { error: "Unable to reach external bullion feed right now. Please enter rates manually." },
        { status: 502 }
      );
    }
    return NextResponse.json({ live: live.rates, liveRates: live.rates, source: live.source });
  }

  const [configured, effective] = await Promise.all([
    getConfiguredMetalRates(),
    getEffectivePublicMetalRates(),
  ]);
  return NextResponse.json({
    rates: effective.rates,
    isAutoLive: configured.gold24kPerGram === 0 && configured.silver999PerGram === 0,
    source: effective.source,
  });
}

export async function POST(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid metal rate values" },
      { status: 400 }
    );
  }

  const rates = await saveMetalRates(parsed.data);
  await invalidateStoreCatalogCache("jewellery");

  return NextResponse.json({ success: true, rates });
}
