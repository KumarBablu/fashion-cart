import { cache } from "react";
import crypto from "crypto";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { prisma, getDb } from "@/lib/db";
import type { User } from "@prisma/client";

export const SESSION_COOKIE = "fc_session";
export const SESSION_IDLE_COOKIE = "fc_idle_exp";
export const ADMIN_SEAL_COOKIE = "fc_admin_seal";
export const SESSION_IDLE_TTL_MS = 30 * 60 * 1000; // 30 minutes inactivity timeout
const SESSION_RENEW_THRESHOLD_MS = 25 * 60 * 1000; // Renew DB/cookie sliding window after 5 min of activity

function getSessionSecret(): string {
  return process.env.SESSION_SECRET || process.env.JWT_SECRET || "fc-auth-security-salt-v1";
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function signIdleExpiry(expiresAtMs: number): string {
  const payload = String(expiresAtMs);
  const sig = crypto.createHmac("sha256", getSessionSecret()).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function verifyIdleExpiry(value?: string | null): number | null {
  if (!value) return null;
  const dotIdx = value.indexOf(".");
  if (dotIdx <= 0) return null;
  const payload = value.slice(0, dotIdx);
  const sig = value.slice(dotIdx + 1);
  if (!/^\d+$/.test(payload) || !/^[a-f0-9]{64}$/i.test(sig)) return null;

  const expected = crypto.createHmac("sha256", getSessionSecret()).update(payload).digest("hex");
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expected, "hex"))) {
      return null;
    }
  } catch {
    return null;
  }

  const parsed = Number(payload);
  return Number.isFinite(parsed) ? parsed : null;
}

export function signAdminSeal(expiresAtMs: number): string {
  const payload = String(expiresAtMs);
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(`ADMIN:${payload}`)
    .digest("hex");
  return `${payload}.${sig}`;
}

export function verifyAdminSeal(value?: string | null): number | null {
  if (!value) return null;
  const dotIdx = value.indexOf(".");
  if (dotIdx <= 0) return null;
  const payload = value.slice(0, dotIdx);
  const sig = value.slice(dotIdx + 1);
  if (!/^\d+$/.test(payload) || !/^[a-f0-9]{64}$/i.test(sig)) return null;

  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(`ADMIN:${payload}`)
    .digest("hex");
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expected, "hex"))) {
      return null;
    }
  } catch {
    return null;
  }

  const parsed = Number(payload);
  return Number.isFinite(parsed) && parsed > Date.now() ? parsed : null;
}

/**
 * Creates a new session for a user and returns the raw token.
 * Only the SHA-256 hash of the token is stored in the database, so a
 * database leak alone cannot be used to impersonate a session.
 */
export async function createSession(userId: string, userAgent?: string | null) {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_IDLE_TTL_MS);

  await prisma.session.create({
    data: {
      userId,
      tokenHash: hashToken(rawToken),
      userAgent: userAgent ?? undefined,
      expiresAt,
    },
  });

  return { rawToken, expiresAt };
}

export async function setSessionCookie(rawToken: string, expiresAt?: Date, role?: string) {
  const cookieStore = await cookies();
  const isProd = process.env.NODE_ENV === "production";
  const idleDeadlineMs = expiresAt ? expiresAt.getTime() : Date.now() + SESSION_IDLE_TTL_MS;

  // Browser session cookies (no maxAge/expires) so closing the browser clears them cleanly
  cookieStore.set(SESSION_COOKIE, rawToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
  });
  cookieStore.set(SESSION_IDLE_COOKIE, signIdleExpiry(idleDeadlineMs), {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
  });

  if (role === "ADMIN") {
    cookieStore.set(ADMIN_SEAL_COOKIE, signAdminSeal(idleDeadlineMs), {
      httpOnly: true,
      secure: isProd,
      sameSite: "lax",
      path: "/",
    });
  } else if (role !== undefined) {
    cookieStore.delete(ADMIN_SEAL_COOKIE);
  }
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  cookieStore.delete(SESSION_IDLE_COOKIE);
  cookieStore.delete(ADMIN_SEAL_COOKIE);
}

export async function getRawSessionToken(req?: NextRequest): Promise<string | undefined> {
  if (req) {
    const tokenFromReq = req.cookies.get(SESSION_COOKIE)?.value;
    if (tokenFromReq) return tokenFromReq;
  }
  try {
    const cookieStore = await cookies();
    return cookieStore.get(SESSION_COOKIE)?.value;
  } catch {
    return undefined;
  }
}

async function getRawIdleCookie(req?: NextRequest): Promise<string | undefined> {
  if (req) {
    const fromReq = req.cookies.get(SESSION_IDLE_COOKIE)?.value;
    if (fromReq) return fromReq;
  }
  try {
    const cookieStore = await cookies();
    return cookieStore.get(SESSION_IDLE_COOKIE)?.value;
  } catch {
    return undefined;
  }
}

/** Resolves the current request's session to a User from either database. Memoized per request. */
export const getCurrentUser = cache(async (req?: NextRequest): Promise<User | null> => {
  const rawToken = await getRawSessionToken(req);
  if (!rawToken) return null;

  const tHash = hashToken(rawToken);
  const idleCookie = await getRawIdleCookie(req);

  // If the signed idle-deadline cookie exists and has expired or been tampered with, reject immediately
  if (idleCookie) {
    const idleDeadlineMs = verifyIdleExpiry(idleCookie);
    if (!idleDeadlineMs || idleDeadlineMs <= Date.now()) {
      await Promise.all([
        prisma.session.deleteMany({ where: { tokenHash: tHash } }).catch(() => {}),
        getDb("jewellery").session.deleteMany({ where: { tokenHash: tHash } }).catch(() => {}),
      ]);
      try {
        await clearSessionCookie();
      } catch {
        // cookie mutation is ignored during RSC render
      }
      return null;
    }
  }

  let sessionStore: "garments" | "jewellery" = "garments";
  let session = await prisma.session.findUnique({
    where: { tokenHash: tHash },
    include: { user: true },
  }).catch(() => null);

  if (!session) {
    try {
      session = await getDb("jewellery").session.findUnique({
        where: { tokenHash: tHash },
        include: { user: true },
      });
      if (session) sessionStore = "jewellery";
    } catch {
      // ignore
    }
  }

  if (!session || session.expiresAt <= new Date() || !session.user.isActive) {
    if (session) {
      await getDb(sessionStore).session.deleteMany({ where: { tokenHash: tHash } }).catch(() => {});
    }
    try {
      await clearSessionCookie();
    } catch {
      // ignore in RSC read
    }
    return null;
  }

  // Sliding inactivity renewal when user stays active (>5 min since last DB refresh)
  const remainingMs = session.expiresAt.getTime() - Date.now();
  if (remainingMs < SESSION_RENEW_THRESHOLD_MS) {
    const nextExpiry = new Date(Date.now() + SESSION_IDLE_TTL_MS);
    getDb(sessionStore).session
      .update({
        where: { id: session.id },
        data: { expiresAt: nextExpiry },
      })
      .catch(() => {});
  }

  return session.user;
});

/**
 * Validates and extends the current session's 30-minute idle timer (both DB & cookie).
 * Called by /api/auth/ping during active browsing/checkout.
 */
export async function touchCurrentSession(req?: NextRequest): Promise<{
  authenticated: boolean;
  expiresAt?: string;
  role?: string;
}> {
  const rawToken = await getRawSessionToken(req);
  if (!rawToken) return { authenticated: false };

  const user = await getCurrentUser(req);
  if (!user) return { authenticated: false };

  const tHash = hashToken(rawToken);
  const nextExpiry = new Date(Date.now() + SESSION_IDLE_TTL_MS);

  await Promise.all([
    prisma.session.updateMany({ where: { tokenHash: tHash }, data: { expiresAt: nextExpiry } }).catch(() => {}),
    getDb("jewellery").session.updateMany({ where: { tokenHash: tHash }, data: { expiresAt: nextExpiry } }).catch(() => {}),
  ]);

  await setSessionCookie(rawToken, nextExpiry, user.role);
  return {
    authenticated: true,
    expiresAt: nextExpiry.toISOString(),
    role: user.role,
  };
}

/**
 * Unified SSO helper: Resolves the authenticated user and automatically synchronizes
 * their profile into the target store's database (e.g. jewellery) so
 * foreign keys on Cart, Orders, Reviews, and Addresses work with zero friction.
 */
export async function getStoreUser(store: string = "garments", req?: NextRequest): Promise<User | null> {
  const masterUser = await getCurrentUser(req);
  if (!masterUser) return null;

  return await syncUserToStore(masterUser, store);
}

export async function syncUserToStore(masterUser: User, store: string = "garments"): Promise<User> {
  const targetStore = store === "jewellery" ? "jewellery" : "garments";
  const storeDb = getDb(targetStore);

  try {
    // 1. First check if user exists in target store by email
    const existingByEmail = await storeDb.user.findUnique({
      where: { email: masterUser.email },
    });

    if (existingByEmail) {
      // Update profile info and return this store's user record
      const updated = await storeDb.user.update({
        where: { id: existingByEmail.id },
        data: {
          name: masterUser.name,
          phone: masterUser.phone || existingByEmail.phone,
          role: masterUser.role,
          isActive: masterUser.isActive,
          passwordHash: masterUser.passwordHash,
        },
      });
      return updated;
    }

    // 2. Check if user exists in target store by ID
    const existingById = await storeDb.user.findUnique({
      where: { id: masterUser.id },
    });

    if (existingById) {
      const updated = await storeDb.user.update({
        where: { id: masterUser.id },
        data: {
          name: masterUser.name,
          email: masterUser.email,
          phone: masterUser.phone || existingById.phone,
          role: masterUser.role,
          isActive: masterUser.isActive,
          passwordHash: masterUser.passwordHash,
        },
      });
      return updated;
    }

    // 3. Create user in target store DB
    const created = await storeDb.user.create({
      data: {
        id: masterUser.id,
        name: masterUser.name,
        email: masterUser.email,
        phone: masterUser.phone,
        passwordHash: masterUser.passwordHash,
        role: masterUser.role,
        isActive: masterUser.isActive,
      },
    });
    return created;
  } catch (err) {
    console.error(`[syncUserToStore] Error syncing user to store '${targetStore}':`, err);
    return masterUser;
  }
}

export async function destroyCurrentSession(req?: NextRequest) {
  const rawToken = await getRawSessionToken(req);
  if (rawToken) {
    const tHash = hashToken(rawToken);
    await Promise.all([
      prisma.session.deleteMany({ where: { tokenHash: tHash } }).catch(() => {}),
      getDb("jewellery").session.deleteMany({ where: { tokenHash: tHash } }).catch(() => {}),
    ]);
  }
  await clearSessionCookie();
}

/** Throws-free helper: returns the user only if they are an active admin. Memoized per request. */
export const getCurrentAdmin = cache(async (req?: NextRequest): Promise<User | null> => {
  const user = await getCurrentUser(req);
  if (!user || user.role !== "ADMIN" || !user.isActive) return null;
  return user;
});
