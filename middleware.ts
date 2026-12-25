import { NextRequest, NextResponse } from "next/server";

const SESSION_COOKIE = "fc_session";
const SESSION_IDLE_COOKIE = "fc_idle_exp";

// Secret randomized admin portal path (customizable in .env via ADMIN_SECRET_PATH)
const ADMIN_SECRET_PATH = process.env.ADMIN_SECRET_PATH || "atelier-studio-7k9x";

function getSessionSecret(): string {
  return process.env.SESSION_SECRET || process.env.JWT_SECRET || "fc-auth-security-salt-v1";
}

function constantTimeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function isSignedIdleCookieExpired(cookieValue?: string): Promise<boolean> {
  if (!cookieValue) return false;
  const dotIdx = cookieValue.indexOf(".");
  if (dotIdx <= 0) return true;

  const payload = cookieValue.slice(0, dotIdx);
  const sig = cookieValue.slice(dotIdx + 1).toLowerCase();
  if (!/^\d+$/.test(payload) || !/^[a-f0-9]{64}$/.test(sig)) return true;

  try {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(getSessionSecret()),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const macBuf = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
    const expectedHex = Array.from(new Uint8Array(macBuf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    if (!constantTimeHexEqual(sig, expectedHex)) return true;
  } catch {
    return false;
  }

  const deadlineMs = Number(payload);
  return !Number.isFinite(deadlineMs) || deadlineMs <= Date.now();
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

// Reconnaissance probe targets to block instantly with 403 Forbidden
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
];

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const userAgent = (req.headers.get("user-agent") || "").toLowerCase();
  const hasSessionCookie = req.cookies.has(SESSION_COOKIE);
  const idleCookie = req.cookies.get(SESSION_IDLE_COOKIE)?.value;
  const idleExpired = hasSessionCookie && idleCookie ? await isSignedIdleCookieExpired(idleCookie) : false;
  const hasActiveSession = hasSessionCookie && !idleExpired;

  // 1. Anti-Reconnaissance: Block exploit probes
  if (PROBE_PATHS.some((probe) => pathname.toLowerCase().startsWith(probe))) {
    return new NextResponse("Access Denied", { status: 403 });
  }

  // 2. Anti-Scraping / Scanner: Block known attack bots
  if (BLOCKED_BOT_AGENTS.some((bot) => userAgent.includes(bot))) {
    return new NextResponse("Access Denied", { status: 403 });
  }

  // 3. Secret Admin Login & Portal Routes: Allow immediate execution
  if (pathname === `/${ADMIN_SECRET_PATH}` || pathname.startsWith(`/${ADMIN_SECRET_PATH}/`)) {
    const res = NextResponse.next();
    if (idleExpired) {
      res.cookies.delete(SESSION_COOKIE);
      res.cookies.delete(SESSION_IDLE_COOKIE);
    }
    return res;
  }

  // 4. Disguise default /admin/login from unauthenticated visitors/bots (Return 404)
  if (pathname === "/admin/login" && !hasActiveSession) {
    return new NextResponse("404 Not Found", { status: 404 });
  }

  // 5. Protect direct unauthenticated /admin/* access
  const isAdminArea = pathname.startsWith("/admin") && pathname !== "/admin/login";
  if (isAdminArea && !hasActiveSession) {
    const url = req.nextUrl.clone();
    url.pathname = `/${ADMIN_SECRET_PATH}/login`;
    if (idleExpired) url.searchParams.set("reason", "timeout");
    const res = NextResponse.redirect(url);
    if (idleExpired) {
      res.cookies.delete(SESSION_COOKIE);
      res.cookies.delete(SESSION_IDLE_COOKIE);
    }
    res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    return res;
  }

  // 6. Fast Edge Auth Guard for protected account and checkout areas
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
    }
    res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    return res;
  }

  const response = NextResponse.next();
  if (idleExpired) {
    response.cookies.delete(SESSION_COOKIE);
    response.cookies.delete(SESSION_IDLE_COOKIE);
  }
  if (isAdminArea || isAccountArea) {
    response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
  }
  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public static files (svg, png, jpg, jpeg, gif, webp, avif, ico, css, js, woff, woff2, ttf)
     */
    "/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|css|js|woff|woff2|ttf)$).*)",
  ],
};
