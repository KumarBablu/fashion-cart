"use client";

export const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
export const IDLE_WARNING_MS = 28 * 60 * 1000; // Warn 2 minutes before expiry
export const PING_INTERVAL_MS = 2 * 60 * 1000; // Refresh server sliding window every 2 min when active
const TAB_HEARTBEAT_STALE_MS = 18 * 1000; // A closed/crashed tab goes stale after 18s

const TAB_ID_KEY = "jyomera_tab_id";
const TAB_SESSION_KEY = "jyomera_tab_session";
const OPEN_TABS_KEY = "jyomera_open_tabs";
const LAST_ACTIVITY_KEY = "jyomera_last_activity";
const CHANNEL_NAME = "jyomera_session_channel";

export type SessionBroadcastMessage =
  | { type: "ACTIVITY"; timestamp: number }
  | { type: "LOGOUT"; reason: "timeout" | "closed" | "manual" }
  | { type: "PING_ACTIVE_TAB"; requesterId: string }
  | { type: "PONG_ACTIVE_TAB"; responderId: string; isAdmin: boolean; lastActivity: number };

export function getOrCreateTabId(): string {
  if (typeof window === "undefined") return "ssr";
  let tabId = sessionStorage.getItem(TAB_ID_KEY);
  if (!tabId) {
    tabId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(TAB_ID_KEY, tabId);
  }
  return tabId;
}

export function getSessionChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;
  try {
    return new BroadcastChannel(CHANNEL_NAME);
  } catch {
    return null;
  }
}

export function hasLocalTabSession(): boolean {
  if (typeof window === "undefined") return false;
  return (
    sessionStorage.getItem(TAB_SESSION_KEY) === "active" ||
    sessionStorage.getItem("fc_user_session") === "active" ||
    sessionStorage.getItem("fc_window_session") === "active"
  );
}

export function getLastActivityTimestamp(): number {
  if (typeof window === "undefined") return Date.now();
  const raw = localStorage.getItem(LAST_ACTIVITY_KEY);
  const parsed = raw ? Number(raw) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function recordActivityTimestamp(now: number = Date.now(), broadcast = true) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
  if (broadcast) {
    const ch = getSessionChannel();
    if (ch) {
      ch.postMessage({ type: "ACTIVITY", timestamp: now } satisfies SessionBroadcastMessage);
      ch.close();
    }
  }
}

export function registerCurrentTabHeartbeat(now: number = Date.now()) {
  if (typeof window === "undefined" || !hasLocalTabSession()) return;
  const tabId = getOrCreateTabId();
  try {
    const raw = localStorage.getItem(OPEN_TABS_KEY);
    const tabs: Record<string, number> = raw ? JSON.parse(raw) : {};
    const cleaned: Record<string, number> = {};
    for (const [id, ts] of Object.entries(tabs)) {
      if (typeof ts === "number" && now - ts < TAB_HEARTBEAT_STALE_MS) {
        cleaned[id] = ts;
      }
    }
    cleaned[tabId] = now;
    localStorage.setItem(OPEN_TABS_KEY, JSON.stringify(cleaned));
  } catch {
    // ignore storage quota errors
  }
}

export function unregisterCurrentTabHeartbeat() {
  if (typeof window === "undefined") return;
  const tabId = sessionStorage.getItem(TAB_ID_KEY);
  if (!tabId) return;
  try {
    const raw = localStorage.getItem(OPEN_TABS_KEY);
    if (!raw) return;
    const tabs: Record<string, number> = JSON.parse(raw);
    delete tabs[tabId];
    localStorage.setItem(OPEN_TABS_KEY, JSON.stringify(tabs));
  } catch {
    // ignore
  }
}

export function hasOtherFreshOpenTab(now: number = Date.now()): boolean {
  if (typeof window === "undefined") return false;
  const selfId = getOrCreateTabId();
  try {
    const raw = localStorage.getItem(OPEN_TABS_KEY);
    if (!raw) return false;
    const tabs: Record<string, number> = JSON.parse(raw);
    return Object.entries(tabs).some(
      ([id, ts]) => id !== selfId && typeof ts === "number" && now - ts < TAB_HEARTBEAT_STALE_MS
    );
  } catch {
    return false;
  }
}

export function markClientSessionActive(isAdmin: boolean = false) {
  if (typeof window === "undefined") return;
  const now = Date.now();
  getOrCreateTabId();
  sessionStorage.setItem(TAB_SESSION_KEY, "active");
  sessionStorage.setItem("fc_user_session", "active");
  sessionStorage.setItem("fc_window_session", "active");
  if (isAdmin) {
    sessionStorage.setItem("fc_admin_session", "active");
  }
  recordActivityTimestamp(now, true);
  registerCurrentTabHeartbeat(now);
}

export function clearClientSessionMarkers(reason?: "timeout" | "closed" | "manual") {
  if (typeof window === "undefined") return;
  unregisterCurrentTabHeartbeat();
  sessionStorage.removeItem(TAB_SESSION_KEY);
  sessionStorage.removeItem("fc_user_session");
  sessionStorage.removeItem("fc_admin_session");
  sessionStorage.removeItem("fc_window_session");
  sessionStorage.removeItem("fc_just_logged_in");
  localStorage.removeItem(LAST_ACTIVITY_KEY);
  if (reason) {
    const ch = getSessionChannel();
    if (ch) {
      ch.postMessage({ type: "LOGOUT", reason } satisfies SessionBroadcastMessage);
      ch.close();
    }
  }
}

/**
 * Resolves whether this newly opened tab belongs to an existing active browser session
 * (e.g., user opened link in new tab while site is open), vs. the site having been closed & reopened.
 */
export async function verifyOrInheritOpenSession(timeoutMs: number = 140): Promise<{
  alive: boolean;
  isAdmin: boolean;
}> {
  if (typeof window === "undefined") return { alive: false, isAdmin: false };

  const lastActivity = getLastActivityTimestamp();
  if (lastActivity > 0 && Date.now() - lastActivity >= IDLE_TIMEOUT_MS) {
    return { alive: false, isAdmin: false };
  }

  if (hasLocalTabSession()) {
    const isAdmin = sessionStorage.getItem("fc_admin_session") === "active";
    markClientSessionActive(isAdmin);
    return { alive: true, isAdmin };
  }

  // Ask any currently open tab over BroadcastChannel
  const requesterId = getOrCreateTabId();
  const ch = getSessionChannel();
  if (ch) {
    const reply = await new Promise<{ alive: boolean; isAdmin: boolean }>((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve({ alive: false, isAdmin: false });
        }
      }, timeoutMs);

      ch.onmessage = (ev: MessageEvent<SessionBroadcastMessage>) => {
        const msg = ev.data;
        if (msg?.type === "PONG_ACTIVE_TAB" && !settled) {
          settled = true;
          clearTimeout(timer);
          const validIdle = Date.now() - msg.lastActivity < IDLE_TIMEOUT_MS;
          resolve({ alive: validIdle, isAdmin: msg.isAdmin });
        }
      };

      ch.postMessage({ type: "PING_ACTIVE_TAB", requesterId } satisfies SessionBroadcastMessage);
    });

    ch.close();
    if (reply.alive) {
      markClientSessionActive(reply.isAdmin);
      return reply;
    }
  }

  // Fallback check via recent heartbeat (for browsers with delayed BroadcastChannel wake)
  if (hasOtherFreshOpenTab() && lastActivity > 0 && Date.now() - lastActivity < IDLE_TIMEOUT_MS) {
    markClientSessionActive(false);
    return { alive: true, isAdmin: false };
  }

  return { alive: false, isAdmin: false };
}
