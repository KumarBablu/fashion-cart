import dns from "dns/promises";
import net from "net";

/** Returns true if an IPv4/IPv6 address belongs to private, loopback, link-local, or cloud metadata space. */
export function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    normalized === "::1" ||
    normalized === "::" ||
    normalized.startsWith("fe80:") ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd")
  ) {
    return true;
  }

  // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
  const v4Match = normalized.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (!v4Match) return false;

  const octets = v4Match[1].split(".").map(Number);
  if (octets.length !== 4 || octets.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }

  const [a, b] = octets;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // Cloud IMDS 169.254.169.254
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  if (a >= 224) return true; // Multicast / reserved

  return false;
}

/**
 * Validates that an external HTTP/HTTPS URL does not target localhost, private/internal
 * network ranges, or metadata endpoints (with DNS resolution check).
 */
export async function validateSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid URL format");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Only http and https URLs are allowed");
  }

  if (parsed.username || parsed.password) {
    throw new Error("URL credentials are not allowed");
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "metadata.google.internal"
  ) {
    throw new Error("Forbidden internal host");
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error("Forbidden private IP address");
    }
    return parsed;
  }

  try {
    const records = await dns.lookup(host, { all: true });
    if (!records.length || records.some((r) => isPrivateOrReservedIp(r.address))) {
      throw new Error("Host resolved to forbidden private IP");
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes("forbidden")) {
      throw err;
    }
    throw new Error("Could not safely resolve target hostname");
  }

  return parsed;
}
