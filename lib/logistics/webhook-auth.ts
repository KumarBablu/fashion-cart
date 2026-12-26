import crypto from "crypto";
import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies an incoming logistics webhook request using configured secrets from
 * environment variables or LogisticsSettings.webhookSecret in either store DB.
 * Fail-closed: rejects requests whenever no secret is configured or headers do not match.
 */
export async function verifyLogisticsWebhookRequest(
  req: NextRequest,
  rawBody: string
): Promise<{ authorized: boolean; reason?: string }> {
  const candidateSecrets = new Set<string>();

  for (const envKey of ["LOGISTICS_WEBHOOK_SECRET", "SHIPROCKET_WEBHOOK_SECRET"]) {
    const val = process.env[envKey]?.trim();
    if (val) candidateSecrets.add(val);
  }

  for (const store of ["garments", "jewellery"] as const) {
    try {
      const settings = await getDb(store).logisticsSettings.findFirst({
        select: { webhookSecret: true },
      });
      if (settings?.webhookSecret?.trim()) {
        candidateSecrets.add(settings.webhookSecret.trim());
      }
    } catch {
      // Ignore DB lookup errors and continue evaluating other sources
    }
  }

  if (candidateSecrets.size === 0) {
    return {
      authorized: false,
      reason: "Logistics webhook secret is not configured on the server.",
    };
  }

  const apiKeyHeader =
    req.headers.get("x-api-key")?.trim() ||
    req.headers.get("x-webhook-secret")?.trim() ||
    "";
  const authHeader = req.headers.get("authorization")?.trim() || "";
  const bearerToken = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const hmacHeader =
    req.headers.get("x-shiprocket-signature")?.trim() ||
    req.headers.get("x-webhook-signature")?.trim() ||
    "";

  for (const secret of candidateSecrets) {
    if (apiKeyHeader && safeEqual(apiKeyHeader, secret)) {
      return { authorized: true };
    }
    if (bearerToken && safeEqual(bearerToken, secret)) {
      return { authorized: true };
    }
    if (hmacHeader) {
      const expectedHex = crypto
        .createHmac("sha256", secret)
        .update(rawBody)
        .digest("hex");
      const expectedBase64 = crypto
        .createHmac("sha256", secret)
        .update(rawBody)
        .digest("base64");
      if (safeEqual(hmacHeader, expectedHex) || safeEqual(hmacHeader, expectedBase64)) {
        return { authorized: true };
      }
    }
  }

  return {
    authorized: false,
    reason: "Invalid or missing logistics webhook authentication token.",
  };
}
