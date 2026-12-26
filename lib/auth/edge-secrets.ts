/**
 * Edge- and Node-compatible server secret resolver.
 * Never ships a hardcoded production fallback secret.
 */

const DEV_EPHEMERAL_FALLBACK =
  typeof globalThis !== "undefined"
    ? (() => {
        const g = globalThis as typeof globalThis & { __jyomeraDevSecret?: string };
        if (!g.__jyomeraDevSecret) {
          const bytes = new Uint8Array(32);
          if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
            crypto.getRandomValues(bytes);
          }
          g.__jyomeraDevSecret = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
        }
        return g.__jyomeraDevSecret;
      })()
    : "dev-only-ephemeral-secret";

export function getAuthSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim() || process.env.JWT_SECRET?.trim();
  if (configured) {
    return configured;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "CRITICAL SECURITY ERROR: SESSION_SECRET or JWT_SECRET environment variable must be configured in production."
    );
  }

  // Test / local development convenience fallback (ephemeral per-process)
  return process.env.NODE_ENV === "test" ? "jyomera-vitest-local-secret" : DEV_EPHEMERAL_FALLBACK;
}
