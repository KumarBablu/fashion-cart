"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  IDLE_TIMEOUT_MS,
  IDLE_WARNING_MS,
  PING_INTERVAL_MS,
  clearClientSessionMarkers,
  getLastActivityTimestamp,
  getOrCreateTabId,
  getSessionChannel,
  hasLocalTabSession,
  markClientSessionActive,
  recordActivityTimestamp,
  registerCurrentTabHeartbeat,
  unregisterCurrentTabHeartbeat,
  verifyOrInheritOpenSession,
  type SessionBroadcastMessage,
} from "@/lib/auth/client-session";

function isLoginRoute(pathname: string): boolean {
  return (
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password" ||
    pathname === "/admin/login" ||
    pathname.endsWith("/login")
  );
}

function isProtectedAdminRoute(pathname: string): boolean {
  if (pathname.startsWith("/admin") && pathname !== "/admin/login") return true;
  if (typeof document !== "undefined" && document.querySelector('[data-admin-workspace="1"]')) {
    return !pathname.endsWith("/login");
  }
  return false;
}

function isProtectedCustomerRoute(pathname: string): boolean {
  return pathname.startsWith("/account") || pathname.startsWith("/checkout");
}

export default function SessionSecurityGuard() {
  const pathname = usePathname() || "/";
  const router = useRouter();

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [showIdleWarning, setShowIdleWarning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(120);

  const lastPingSentRef = useRef<number>(0);
  const lastLocalTouchRef = useRef<number>(0);
  const signingOutRef = useRef<boolean>(false);

  const performSecureSignOut = useCallback(
    async (reason: "timeout" | "closed", broadcast: boolean = true) => {
      if (signingOutRef.current) return;
      signingOutRef.current = true;
      setShowIdleWarning(false);

      try {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
      } catch {
        // ignore network failures while clearing client markers
      }

      clearClientSessionMarkers(broadcast ? reason : undefined);
      setIsAuthenticated(false);
      setUserRole(null);

      if (isProtectedAdminRoute(pathname)) {
        const seg = window.location.pathname.split("/").filter(Boolean)[0];
        window.location.href = seg && seg !== "admin" ? `/${seg}/login?reason=${reason}` : "/";
        return;
      }

      if (isProtectedCustomerRoute(pathname)) {
        const nextUrl = `${window.location.pathname}${window.location.search || ""}`;
        window.location.href = `/login?reason=${reason}&next=${encodeURIComponent(nextUrl)}`;
        return;
      }

      // Public storefront page: silently refresh header/menu state so user can keep browsing uninterrupted
      if (!isLoginRoute(pathname)) {
        router.refresh();
      }
      signingOutRef.current = false;
    },
    [pathname, router]
  );

  // 1. Validate server + tab session state on mount, route changes, and bfcache restore
  const verifySession = useCallback(async () => {
    if (isLoginRoute(pathname)) {
      setIsAuthenticated(false);
      setShowIdleWarning(false);
      signingOutRef.current = false;
      return;
    }

    try {
      const res = await fetch("/api/auth/me", {
        method: "GET",
        cache: "no-store",
        credentials: "same-origin",
      });
      if (!res.ok) return;
      const data = await res.json();
      const user = data?.user;

      if (!user) {
        setIsAuthenticated(false);
        setUserRole(null);
        setShowIdleWarning(false);
        if (hasLocalTabSession()) {
          clearClientSessionMarkers();
        }
        if (isProtectedAdminRoute(pathname)) {
          const seg = window.location.pathname.split("/").filter(Boolean)[0];
          window.location.href = seg && seg !== "admin" ? `/${seg}/login?reason=timeout` : "/";
        } else if (isProtectedCustomerRoute(pathname)) {
          const nextUrl = `${window.location.pathname}${window.location.search || ""}`;
          window.location.href = `/login?reason=timeout&next=${encodeURIComponent(nextUrl)}`;
        }
        return;
      }

      // Server has a session cookie — check if site/all tabs were previously closed OR 30m idle exceeded
      const { alive } = await verifyOrInheritOpenSession();
      if (!alive) {
        await performSecureSignOut("closed", true);
        return;
      }

      const lastAct = getLastActivityTimestamp();
      if (lastAct > 0 && Date.now() - lastAct >= IDLE_TIMEOUT_MS) {
        await performSecureSignOut("timeout", true);
        return;
      }

      markClientSessionActive(user.role === "ADMIN");
      setIsAuthenticated(true);
      setUserRole(user.role || "CUSTOMER");
      signingOutRef.current = false;

      // Sync server sliding TTL + fc_idle_exp cookie cleanly if needed
      if (Date.now() - lastPingSentRef.current > PING_INTERVAL_MS) {
        lastPingSentRef.current = Date.now();
        fetch("/api/auth/ping", { method: "POST", credentials: "same-origin" }).catch(() => {});
      }
    } catch {
      // ignore transient offline errors
    }
  }, [pathname, performSecureSignOut]);

  useEffect(() => {
    verifySession();
  }, [verifySession]);

  // 2. Manage live multi-tab BroadcastChannel, heartbeat, activity tracking & 30-min inactivity monitor
  useEffect(() => {
    if (!isAuthenticated) return;

    const tabId = getOrCreateTabId();
    const channel = getSessionChannel();

    if (channel) {
      channel.onmessage = (ev: MessageEvent<SessionBroadcastMessage>) => {
        const msg = ev.data;
        if (!msg) return;

        if (msg.type === "PING_ACTIVE_TAB" && msg.requesterId !== tabId && hasLocalTabSession()) {
          channel.postMessage({
            type: "PONG_ACTIVE_TAB",
            responderId: tabId,
            isAdmin: userRole === "ADMIN",
            lastActivity: getLastActivityTimestamp() || Date.now(),
          } satisfies SessionBroadcastMessage);
        } else if (msg.type === "ACTIVITY") {
          setShowIdleWarning(false);
        } else if (msg.type === "LOGOUT") {
          performSecureSignOut(msg.reason === "timeout" ? "timeout" : "closed", false);
        }
      };
    }

    const handleActivity = () => {
      const now = Date.now();
      if (now - lastLocalTouchRef.current < 2000) return;
      lastLocalTouchRef.current = now;

      recordActivityTimestamp(now, true);
      registerCurrentTabHeartbeat(now);
      setShowIdleWarning(false);

      if (now - lastPingSentRef.current >= PING_INTERVAL_MS) {
        lastPingSentRef.current = now;
        fetch("/api/auth/ping", { method: "POST", credentials: "same-origin" })
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (data && data.authenticated === false) {
              performSecureSignOut("timeout", true);
            }
          })
          .catch(() => {});
      }
    };

    const activityEvents: (keyof WindowEventMap)[] = [
      "pointerdown",
      "keydown",
      "scroll",
      "touchstart",
    ];
    for (const evt of activityEvents) {
      window.addEventListener(evt, handleActivity, { passive: true });
    }

    const handleVisibilityOrWake = () => {
      if (document.visibilityState === "visible") {
        const lastAct = getLastActivityTimestamp();
        if (lastAct > 0 && Date.now() - lastAct >= IDLE_TIMEOUT_MS) {
          performSecureSignOut("timeout", true);
          return;
        }
        verifySession();
      }
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        verifySession();
      }
    };

    const handlePageHide = () => {
      unregisterCurrentTabHeartbeat();
    };

    document.addEventListener("visibilitychange", handleVisibilityOrWake);
    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("beforeunload", handlePageHide);

    const interval = setInterval(() => {
      const now = Date.now();
      registerCurrentTabHeartbeat(now);

      const lastAct = getLastActivityTimestamp() || now;
      const elapsed = now - lastAct;

      if (elapsed >= IDLE_TIMEOUT_MS) {
        performSecureSignOut("timeout", true);
      } else if (elapsed >= IDLE_WARNING_MS) {
        setShowIdleWarning(true);
        setSecondsLeft(Math.max(1, Math.ceil((IDLE_TIMEOUT_MS - elapsed) / 1000)));
      } else {
        setShowIdleWarning(false);
      }
    }, 1000);

    return () => {
      clearInterval(interval);
      for (const evt of activityEvents) {
        window.removeEventListener(evt, handleActivity);
      }
      document.removeEventListener("visibilitychange", handleVisibilityOrWake);
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("beforeunload", handlePageHide);
      unregisterCurrentTabHeartbeat();
      channel?.close();
    };
  }, [isAuthenticated, userRole, performSecureSignOut, verifySession]);

  if (!isAuthenticated || !showIdleWarning) return null;

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-[9999] max-w-sm rounded-2xl border border-[#C8A464]/50 bg-[#0F3D3E] px-4 py-3.5 text-[#FAF7F2] shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#C8A464]">
            Session Security Check
          </p>
          <p className="text-xs leading-relaxed text-[#FAF7F2]/90">
            Inactive for 28 minutes. Auto-locking in{" "}
            <span className="font-mono font-bold text-white">
              {mins}:{secs}
            </span>{" "}
            for your privacy.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            const now = Date.now();
            recordActivityTimestamp(now, true);
            lastPingSentRef.current = now;
            setShowIdleWarning(false);
            fetch("/api/auth/ping", { method: "POST", credentials: "same-origin" }).catch(() => {});
          }}
          className="shrink-0 rounded-full bg-[#C8A464] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0F3D3E] transition-all hover:brightness-110 cursor-pointer"
        >
          Stay Signed In
        </button>
      </div>
    </div>
  );
}
