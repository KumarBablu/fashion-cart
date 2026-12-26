import { NextRequest, NextResponse } from "next/server";
import { getAdminPortalPath } from "@/lib/auth/admin-portal";
import { getAuthSecret } from "@/lib/auth/edge-secrets";

const SESSION_COOKIE = "fc_session";
const SESSION_IDLE_COOKIE = "fc_idle_exp";
const ADMIN_SEAL_COOKIE = "fc_admin_seal";

function getSessionSecret(): string {
  return getAuthSecret();
}

const CSRF_EXEMPT_WEBHOOKS = [
  "/api/payments/razorpay/webhook",
  "/api/webhooks/logistics/tracking",
  "/api/webhooks/logistics/shiprocket",
];

function isCrossSiteStateChange(req: NextRequest, pathname: string): boolean {
  if (!pathname.startsWith("/api/")) return false;
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return false;
  if (CSRF_EXEMPT_WEBHOOKS.some((p) => pathname.startsWith(p))) return false;

  const secFetchSite = req.headers.get("sec-fetch-site")?.toLowerCase();
  if (secFetchSite === "cross-site") {
    return true;
  }

  const origin = req.headers.get("origin");
  if (origin) {
    const reqHost = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").toLowerCase();
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (reqHost && originHost !== reqHost) {
        return true;
      }
    } catch {
      return true;
    }
  }

  return false;
}

function constantTimeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function verifySignedEdgeTimestamp(cookieValue: string | undefined, prefix = ""): Promise<boolean> {
  if (!cookieValue) return false;
  const dotIdx = cookieValue.indexOf(".");
  if (dotIdx <= 0) return false;

  const payload = cookieValue.slice(0, dotIdx);
  const sig = cookieValue.slice(dotIdx + 1).toLowerCase();
  if (!/^\d+$/.test(payload) || !/^[a-f0-9]{64}$/.test(sig)) return false;

  try {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(getSessionSecret()),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const macBuf = await crypto.subtle.sign("HMAC", key, encoder.encode(`${prefix}${payload}`));
    const expectedHex = Array.from(new Uint8Array(macBuf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    if (!constantTimeHexEqual(sig, expectedHex)) return false;
  } catch {
    return false;
  }

  const deadlineMs = Number(payload);
  return Number.isFinite(deadlineMs) && deadlineMs > Date.now();
}

function applyAdminSecurityHeaders(res: NextResponse) {
  res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
  res.headers.set("X-Frame-Options", "DENY");
  return res;
}

// Known vulnerability scanners and scraping attack user agents
const BLOCKED_BOT_AGENTS = [
  "sqlmap",
  "nikto",
  "wpscan",
  "masscan",
  "zgrab",
  "acunetix",
  "nessus",
  "dirbuster",
  "gobuster",
];

// Reconnaissance probe targets + retired legacy admin slug to block immediately
const PROBE_PATHS = [
  "/.env",
  "/.git",
  "/wp-login.php",
  "/wp-admin",
  "/xmlrpc.php",
  "/phpinfo.php",
  "/eval-stdin.php",
  "/actuator",
  "/.aws",
  "/atelier-studio-7k9x",
];

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const lowerPath = pathname.toLowerCase();
  const userAgent = (req.headers.get("user-agent") || "").toLowerCase();

  // 1. Anti-Reconnaissance: Block exploit probes and retired legacy admin paths
  if (PROBE_PATHS.some((probe) => lowerPath === probe || lowerPath.startsWith(`${probe}/`) || lowerPath.startsWith(probe))) {
    if (lowerPath.startsWith("/atelier-studio-7k9x")) {
      return applyAdminSecurityHeaders(new NextResponse("404 Not Found", { status: 404 }));
    }
    return new NextResponse("Access Denied", { status: 403 });
  }

  // 2. Anti-Scraping / Scanner: Block known attack bots
  if (BLOCKED_BOT_AGENTS.some((bot) => userAgent.includes(bot))) {
    return new NextResponse("Access Denied", { status: 403 });
  }

  // 2b. Edge CSRF Origin / Fetch-Metadata guard for state-changing API routes
  if (isCrossSiteStateChange(req, pathname)) {
    return NextResponse.json({ error: "Forbidden cross-origin request" }, { status: 403 });
  }

  const hasSessionCookie = req.cookies.has(SESSION_COOKIE);
  const idleCookie = req.cookies.get(SESSION_IDLE_COOKIE)?.value;
  const idleValid = hasSessionCookie && idleCookie ? await verifySignedEdgeTimestamp(idleCookie) : hasSessionCookie;
  const idleExpired = hasSessionCookie && Boolean(idleCookie) && !idleValid;
  const hasActiveSession = hasSessionCookie && !idleExpired;

  const adminSealCookie = req.cookies.get(ADMIN_SEAL_COOKIE)?.value;
  const hasActiveAdminSeal = hasActiveSession && (await verifySignedEdgeTimestamp(adminSealCookie, "ADMIN:"));

  const portalSlug = getAdminPortalPath();
  const portalPrefix = `/${portalSlug}`;

  // 3. Unique Private Admin Portal Routes (/${ADMIN_SECRET_PATH} & /${ADMIN_SECRET_PATH}/*)
  if (pathname === portalPrefix || pathname.startsWith(`${portalPrefix}/`)) {
    const subPath = pathname.slice(portalPrefix.length); // "" | "/login" | "/dashboard" | ...

    if (subPath === "" || subPath === "/") {
      if (hasActiveAdminSeal) {
        const dashUrl = req.nextUrl.clone();
        dashUrl.pathname = `${portalPrefix}/dashboard`;
        return applyAdminSecurityHeaders(NextResponse.redirect(dashUrl));
      }
      const loginRewriteUrl = req.nextUrl.clone();
      loginRewriteUrl.pathname = "/admin/login";
      const res = NextResponse.rewrite(loginRewriteUrl);
      if (idleExpired) {
        res.cookies.delete(SESSION_COOKIE);
        res.cookies.delete(SESSION_IDLE_COOKIE);
        res.cookies.delete(ADMIN_SEAL_COOKIE);
      }
      return applyAdminSecurityHeaders(res);
    }

    if (subPath === "/login") {
      if (hasActiveAdminSeal) {
        const dashUrl = req.nextUrl.clone();
        dashUrl.pathname = `${portalPrefix}/dashboard`;
        return applyAdminSecurityHeaders(NextResponse.redirect(dashUrl));
      }
      const loginRewriteUrl = req.nextUrl.clone();
      loginRewriteUrl.pathname = "/admin/login";
      const res = NextResponse.rewrite(loginRewriteUrl);
      if (idleExpired) {
        res.cookies.delete(SESSION_COOKIE);
        res.cookies.delete(SESSION_IDLE_COOKIE);
        res.cookies.delete(ADMIN_SEAL_COOKIE);
      }
      return applyAdminSecurityHeaders(res);
    }

    // Protected sub-routes accessed under the unique portal URL
    if (!hasActiveAdminSeal) {
      const loginUrl = req.nextUrl.clone();
      loginUrl.pathname = `${portalPrefix}/login`;
      loginUrl.searchParams.set("next", `${pathname}${search || ""}`);
      if (idleExpired) loginUrl.searchParams.set("reason", "timeout");
      const res = NextResponse.redirect(loginUrl);
      if (idleExpired) {
        res.cookies.delete(SESSION_COOKIE);
        res.cookies.delete(SESSION_IDLE_COOKIE);
        res.cookies.delete(ADMIN_SEAL_COOKIE);
      }
      return applyAdminSecurityHeaders(res);
    }

    const adminRewriteUrl = req.nextUrl.clone();
    adminRewriteUrl.pathname = `/admin${subPath}`;
    return applyAdminSecurityHeaders(NextResponse.rewrite(adminRewriteUrl));
  }

  // 4. Protect /api/admin/* at the Edge (allow security alert endpoint which has strict rate limiting)
  if (pathname.startsWith("/api/admin") && pathname !== "/api/admin/security/alert") {
    if (!hasActiveAdminSeal) {
      return applyAdminSecurityHeaders(
        NextResponse.json({ error: "Unauthorized" }, { status: 401 })
      );
    }
    return applyAdminSecurityHeaders(NextResponse.next());
  }

  // 5. Disguise ALL direct /admin and /admin/* paths from anyone without an authenticated Admin seal (Return 404, zero redirect leak)
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (!hasActiveAdminSeal) {
      const res = new NextResponse("404 Not Found", { status: 404 });
      if (idleExpired) {
        res.cookies.delete(SESSION_COOKIE);
        res.cookies.delete(SESSION_IDLE_COOKIE);
        res.cookies.delete(ADMIN_SEAL_COOKIE);
      }
      return applyAdminSecurityHeaders(res);
    }
    return applyAdminSecurityHeaders(NextResponse.next());
  }

  // 6. Fast Edge Auth Guard for protected customer account and checkout areas
  const isAccountArea = pathname.startsWith("/account") || pathname.startsWith("/checkout");
  if (isAccountArea && !hasActiveSession) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    if (idleExpired) url.searchParams.set("reason", "timeout");
    url.searchParams.set("next", `${pathname}${search || ""}`);
    const res = NextResponse.redirect(url);
    if (idleExpired) {
      res.cookies.delete(SESSION_COOKIE);
      res.cookies.delete(SESSION_IDLE_COOKIE);
      res.cookies.delete(ADMIN_SEAL_COOKIE);
    }
    res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    return res;
  }

  const response = NextResponse.next();
  if (idleExpired) {
    response.cookies.delete(SESSION_COOKIE);
    response.cookies.delete(SESSION_IDLE_COOKIE);
    response.cookies.delete(ADMIN_SEAL_COOKIE);
  }
  if (isAccountArea) {
    response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|css|js|woff|woff2|ttf)$).*)",
  ],
};
