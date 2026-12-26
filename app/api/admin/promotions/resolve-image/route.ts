import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth/session";
import { validateSafePublicUrl } from "@/lib/security/ssrf";
import { logSecurityEvent, getRequestIp } from "@/lib/security/audit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const targetUrl = searchParams.get("url")?.trim();

  if (!targetUrl) {
    return NextResponse.json({ error: "No URL provided" }, { status: 400 });
  }

  try {
    // 1. Validate URL is safe external HTTP/HTTPS (blocks SSRF to private/IMDS networks)
    await validateSafePublicUrl(targetUrl);

    // 2. Check if URL already contains Google imgurl parameter
    const imgUrlMatch = targetUrl.match(/[?&]imgurl=([^&]+)/);
    if (imgUrlMatch && imgUrlMatch[1]) {
      const candidate = decodeURIComponent(imgUrlMatch[1]);
      await validateSafePublicUrl(candidate);
      return NextResponse.json({ resolvedUrl: candidate });
    }

    // 3. Manually follow redirects while re-validating every hop against SSRF
    let currentUrl = targetUrl;
    let res: Response | null = null;
    for (let hop = 0; hop < 5; hop++) {
      await validateSafePublicUrl(currentUrl);
      const r = await fetch(currentUrl, {
        redirect: "manual",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        },
        signal: AbortSignal.timeout(8000),
      });

      if (r.status >= 300 && r.status < 400) {
        const location = r.headers.get("location");
        if (!location) break;
        currentUrl = new URL(location, currentUrl).toString();
        continue;
      }

      res = r;
      break;
    }

    if (!res) {
      return NextResponse.json({ error: "Too many redirects resolving image URL" }, { status: 502 });
    }

    const finalUrl = res.url || currentUrl;
    await validateSafePublicUrl(finalUrl);

    const finalImgUrlMatch = finalUrl.match(/[?&]imgurl=([^&]+)/);
    if (finalImgUrlMatch && finalImgUrlMatch[1]) {
      const candidate = decodeURIComponent(finalImgUrlMatch[1]);
      await validateSafePublicUrl(candidate);
      return NextResponse.json({ resolvedUrl: candidate });
    }

    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    if (contentType.startsWith("image/") && !contentType.includes("svg")) {
      return NextResponse.json({ resolvedUrl: finalUrl });
    }

    const html = await res.text();
    const ogImageMatch =
      html.match(/<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']/i) ||
      html.match(/<meta\s+content=["']([^"']+)["']\s+property=["']og:image["']/i) ||
      html.match(/<meta\s+name=["']twitter:image["']\s+content=["']([^"']+)["']/i);

    if (ogImageMatch && ogImageMatch[1]) {
      let ogUrl = ogImageMatch[1];
      if (ogUrl.startsWith("//")) ogUrl = "https:" + ogUrl;
      await validateSafePublicUrl(ogUrl);
      return NextResponse.json({ resolvedUrl: ogUrl });
    }

    return NextResponse.json({ resolvedUrl: finalUrl });
  } catch (error: any) {
    logSecurityEvent({
      event: "SSRF_OR_UPLOAD_BLOCKED",
      severity: "WARN",
      actorId: admin.id,
      actorRole: admin.role,
      ip: getRequestIp(req.headers),
      details: { endpoint: "admin/promotions/resolve-image", reason: error?.message || "Invalid URL" },
    });
    return NextResponse.json({ error: error?.message || "Invalid or unsafe URL" }, { status: 400 });
  }
}
