# JYOMERA Security Incident Response Plan & Monitoring Guide

## 1. Security Telemetry & Event Logging
All critical authentication, administrative, payment, and webhook verification events emit structured JSON telemetry via `lib/security/audit.ts` (`channel: "JYOMERA_SECURITY_AUDIT"`).

**Monitored Event Categories:**
- `AUTH_LOGIN_SUCCESS` / `AUTH_LOGIN_FAILED`
- `AUTH_ADMIN_OTP_REQUIRED` / `AUTH_ADMIN_OTP_FAILED` / `AUTH_ADMIN_LOGIN_SUCCESS`
- `AUTH_PASSWORD_RESET_REQUESTED` / `AUTH_PASSWORD_RESET_COMPLETED`
- `PAYMENT_VERIFIED` / `PAYMENT_TAMPER_OR_REUSE_BLOCKED` / `PAYMENT_WEBHOOK_RECEIVED`
- `WEBHOOK_AUTH_FAILED`
- `SSRF_OR_UPLOAD_BLOCKED`
- `ACCESS_DENIED`

Logs mask IP octets and **never** emit passwords, tokens, session cookies, Razorpay secrets, or customer street addresses.

## 2. Recommended Alerting Rules (Vercel Log Drains / Webhook / Email)
Configure a Vercel Log Drain (e.g., Datadog, Better Stack, Axiom, or Grafana Cloud) filtering on `"channel":"JYOMERA_SECURITY_AUDIT"`:
1. **Critical Immediate Alert (`severity:"CRITICAL"`):** Page immediately on any `PAYMENT_TAMPER_OR_REUSE_BLOCKED` event.
2. **Brute-Force / Credential Stuffing (`AUTH_LOGIN_FAILED`):** Alert if >= 15 events occur within 5 minutes from a single masked `/24` prefix or targeting admin accounts.
3. **Webhook Spoofing (`WEBHOOK_AUTH_FAILED`):** Alert if >= 5 unauthorized webhook hits occur in 10 minutes on `/api/webhooks/logistics/*` or `/api/payments/razorpay/webhook`.
4. **SSRF / Malicious Upload Probes (`SSRF_OR_UPLOAD_BLOCKED`):** Alert immediately on any occurrence inside admin endpoints.

## 3. Incident Response Playbook (15-Minute Triage)
1. **Contain (0–5 min):**
   - Suspect compromised session/secret: Rotate `JWT_SECRET` / `SESSION_SECRET` in Vercel and execute `DELETE FROM "Session";` in both Supabase DBs to force global re-authentication.
   - Suspect compromised admin account: Set `"isActive" = false` on the admin `User` row in Garments & Jewellery DBs and rotate `SMTP_PASS` + Shiprocket API user password.
   - Suspect payment/webhook abuse: Check Vercel runtime logs for `PAYMENT_TAMPER_OR_REUSE_BLOCKED` and cross-check captured payments in Razorpay Dashboard.
2. **Eradicate & Verify (5–15 min):**
   - Identify offending IPs/paths in Vercel WAF / Log Drain and block IP ranges if needed.
   - Inspect latest orders/payments against Razorpay Dashboard settlements before fulfilling shipments.
3. **Recover & Post-Incident:**
   - Restore clean database snapshot via Supabase PITR / pre-change backup if data integrity was affected.
   - Notify affected users cleanly if personal data exposure occurred (in accordance with India DPDP Act 2023 obligations).
