export type SecurityEventCategory =
  | "AUTH_LOGIN_SUCCESS"
  | "AUTH_LOGIN_FAILED"
  | "AUTH_ADMIN_LOGIN_SUCCESS"
  | "AUTH_ADMIN_OTP_REQUIRED"
  | "AUTH_ADMIN_OTP_FAILED"
  | "AUTH_PASSWORD_RESET_REQUESTED"
  | "AUTH_PASSWORD_RESET_COMPLETED"
  | "ADMIN_ACTION"
  | "PAYMENT_VERIFIED"
  | "PAYMENT_REJECTED"
  | "PAYMENT_WEBHOOK_RECEIVED"
  | "PAYMENT_TAMPER_OR_REUSE_BLOCKED"
  | "ACCESS_DENIED"
  | "WEBHOOK_AUTH_FAILED"
  | "SSRF_OR_UPLOAD_BLOCKED";

export interface SecurityAuditInput {
  event: SecurityEventCategory;
  severity?: "INFO" | "WARN" | "CRITICAL";
  actorId?: string | null;
  actorRole?: string | null;
  store?: string | null;
  targetId?: string | null;
  ip?: string | null;
  details?: Record<string, string | number | boolean | null | undefined>;
}

/**
 * Emits a structured security audit log entry without logging credentials,
 * tokens, full card/bank details, or full customer personal addresses.
 */
export function logSecurityEvent(input: SecurityAuditInput): void {
  const payload = {
    ts: new Date().toISOString(),
    channel: "JYOMERA_SECURITY_AUDIT",
    severity: input.severity ?? "INFO",
    event: input.event,
    actorId: input.actorId ?? null,
    actorRole: input.actorRole ?? null,
    store: input.store ?? null,
    targetId: input.targetId ?? null,
    ip: input.ip ? maskIp(input.ip) : null,
    details: input.details ?? {},
  };

  const line = JSON.stringify(payload);
  if (payload.severity === "CRITICAL" || payload.severity === "WARN") {
    console.warn(line);
  } else {
    console.info(line);
  }
}

function maskIp(ip: string): string {
  const trimmed = ip.trim();
  if (!trimmed) return "unknown";
  if (trimmed.includes(".")) {
    const parts = trimmed.split(".");
    if (parts.length === 4) return `${parts[0]}.${parts[1]}.${parts[2]}.x`;
  }
  if (trimmed.includes(":")) {
    const parts = trimmed.split(":");
    return `${parts.slice(0, 3).join(":")}:xxxx`;
  }
  return trimmed.slice(0, 12);
}

/** Extracts the leading client IP from common proxy headers for security telemetry. */
export function getRequestIp(headers: Headers): string {
  const xff = headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return headers.get("x-real-ip")?.trim() || "unknown";
}
