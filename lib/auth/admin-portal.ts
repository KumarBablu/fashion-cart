export const DEFAULT_ADMIN_PORTAL_SLUG = "jyomera-ops-9x4m7k";

/**
 * Resolves the private URL path segment for the Admin Portal (without leading/trailing slashes).
 * Can be customized per environment via ADMIN_SECRET_PATH in Vercel without exposing it in client JS or robots.txt.
 */
export function getAdminPortalPath(): string {
  const raw = (process.env.ADMIN_SECRET_PATH || "").trim().replace(/^\/+|\/+$/g, "");
  if (raw && /^[a-z0-9][a-z0-9-]{5,60}$/i.test(raw) && raw.toLowerCase() !== "admin") {
    return raw;
  }
  return DEFAULT_ADMIN_PORTAL_SLUG;
}

export function getAdminLoginUrl(): string {
  return `/${getAdminPortalPath()}/login`;
}

export function getAdminDashboardUrl(): string {
  return `/${getAdminPortalPath()}/dashboard`;
}
