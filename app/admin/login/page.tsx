"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";

export default function AdminLoginPage() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Two-Factor OTP state
  const [otpStep, setOtpStep] = useState(false);
  const [challengeToken, setChallengeToken] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reason = new URLSearchParams(window.location.search).get("reason");
    if (reason === "timeout") {
      setInfoMessage("For security, your Atelier session locked after 30 minutes of inactivity. Please sign in again.");
    } else if (reason === "closed") {
      setInfoMessage("Your previous Atelier session was securely closed when the window exited. Please re-authenticate.");
    }
  }, []);

  useEffect(() => {
    if (!otpStep || otpCountdown <= 0) return;
    const timer = setInterval(() => {
      setOtpCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpStep, otpCountdown]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  function formatCountdown(seconds: number) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  }

  function resolveAdminPostLoginUrl() {
    if (typeof window === "undefined") return "/admin/dashboard";
    const sp = new URLSearchParams(window.location.search);
    const next = sp.get("next");
    if (next && next.startsWith("/") && !next.startsWith("//") && !next.endsWith("/login")) {
      return next;
    }
    const segs = window.location.pathname.split("/").filter(Boolean);
    if (segs.length >= 1 && segs[0] !== "admin") {
      return `/${segs[0]}/dashboard`;
    }
    return "/admin/dashboard";
  }

  async function onSubmitCredentials(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfoMessage(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), password, portal: "admin" }),
      });
      const data = await res.json();

      if (!res.ok) {
        setLoading(false);
        setError(data.error ?? "Login failed.");
        return;
      }

      if (data.requiresOtp && data.challengeToken) {
        setChallengeToken(data.challengeToken);
        setMaskedEmail(data.maskedEmail || "your registered admin email");
        setOtpCountdown(Number(data.expiresInSeconds || 600));
        setResendCooldown(30);
        setOtp("");
        setOtpStep(true);
        setLoading(false);
        setInfoMessage(`A 6-digit verification code has been sent to ${data.maskedEmail || "your email"}.`);
        return;
      }

      if (!data.user || data.user.role !== "ADMIN") {
        // Dispatch security warning to super admin
        fetch("/api/admin/security/alert", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ attemptEmail: identifier.trim() }),
        }).catch(() => {});

        await fetch("/api/auth/logout", { method: "POST" });
        setLoading(false);
        setError(
          "⚠️ Access Denied: This account does not possess administrator privileges. A security event notice has been dispatched to the administrator."
        );
        return;
      }

      if (typeof window !== "undefined") {
        const { markClientSessionActive } = await import("@/lib/auth/client-session");
        markClientSessionActive(true);
      }

      window.location.href = resolveAdminPostLoginUrl();
    } catch {
      setError("Network error while trying to login to admin console.");
      setLoading(false);
    }
  }

  async function onSubmitOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfoMessage(null);

    try {
      const res = await fetch("/api/auth/admin-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeToken, otp: otp.trim() }),
      });
      const data = await res.json();

      if (!res.ok) {
        setLoading(false);
        setError(data.error ?? "Invalid verification code.");
        return;
      }

      if (typeof window !== "undefined") {
        const { markClientSessionActive } = await import("@/lib/auth/client-session");
        markClientSessionActive(true);
      }

      window.location.href = resolveAdminPostLoginUrl();
    } catch {
      setError("Network error while verifying OTP code.");
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    if (resendCooldown > 0 || resending) return;
    setResending(true);
    setError(null);
    setInfoMessage(null);

    try {
      const res = await fetch("/api/auth/admin-otp/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeToken }),
      });
      const data = await res.json();
      setResending(false);

      if (!res.ok) {
        setError(data.error ?? "Failed to resend OTP.");
        return;
      }

      if (data.challengeToken) {
        setChallengeToken(data.challengeToken);
      }
      setMaskedEmail(data.maskedEmail || maskedEmail);
      setOtpCountdown(Number(data.expiresInSeconds || 600));
      setResendCooldown(30);
      setOtp("");
      setInfoMessage(`New 6-digit OTP sent to ${data.maskedEmail || maskedEmail}.`);
    } catch {
      setResending(false);
      setError("Network error while requesting a new OTP.");
    }
  }

  function handleBackToPassword() {
    setOtpStep(false);
    setChallengeToken("");
    setOtp("");
    setError(null);
    setInfoMessage(null);
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-[#FAF8F5] text-[#141416]">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-3">
          <Link href="/" className="inline-flex flex-col items-center gap-1.5 group">
            <div className="relative h-14 w-14 rounded-2xl bg-[#0F3D3E] p-2.5 overflow-hidden transition-transform duration-200 group-hover:scale-105">
              <Image
                src="/jyomera-monogram.svg"
                alt="JYOMERA Official Logo"
                fill
                sizes="56px"
                priority
                className="object-contain p-2.5"
              />
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#141416]">
              JYOMERA Admin
            </h1>
          </Link>
          <p className="text-xs text-[#787C87]">
            {otpStep
              ? "Two-Factor Security Verification (Step 2 of 2)"
              : "Secure administrative console for boutique operations"}
          </p>
        </div>

        <div className="rounded-3xl border border-[#E7DFD5] bg-white p-6 sm:p-8 shadow-2xl space-y-5">
          {!otpStep ? (
            <form onSubmit={onSubmitCredentials} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#787C87] mb-1">
                  Admin Email or Mobile Number
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="admin@jyomera.shop or 9771039201"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E7DFD5] bg-[#FAF8F5] text-xs outline-none focus:border-[#C59B27] transition-all text-[#141416]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#787C87]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="text-[11px] text-[#787C87] hover:text-[#141416] transition-colors cursor-pointer"
                  >
                    {showPassword ? "🙈 Hide" : "👁️ Show"}
                  </button>
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E7DFD5] bg-[#FAF8F5] text-xs outline-none focus:border-[#C59B27] transition-all text-[#141416]"
                />
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">
                  {error}
                </div>
              )}

              {infoMessage && !error && (
                <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#C8A464]/50 text-xs text-[#0F3D3E] font-medium">
                  {infoMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !identifier || !password}
                className="w-full py-3.5 rounded-full font-bold text-xs uppercase tracking-wider bg-[#141416] text-white hover:bg-[#25262B] shadow-lg transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer mt-2"
              >
                {loading ? (
                  <>
                    <span className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    <span>Verifying &amp; Sending OTP…</span>
                  </>
                ) : (
                  <span>Continue with OTP Verification →</span>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={onSubmitOtp} className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-[#FAF8F5] border border-[#E7DFD5] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#8E6C0C]">
                    🔐 Email OTP Sent
                  </span>
                  <span
                    className={`text-[11px] font-mono font-bold ${
                      otpCountdown > 0 ? "text-emerald-700" : "text-rose-600"
                    }`}
                  >
                    {otpCountdown > 0 ? `Expires in ${formatCountdown(otpCountdown)}` : "Expired"}
                  </span>
                </div>
                <p className="text-xs text-[#3A3D45] leading-relaxed">
                  Enter the 6-digit one-time passcode sent to{" "}
                  <strong className="text-[#141416]">{maskedEmail}</strong>.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#787C87] mb-1.5">
                  6-Digit Verification Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  autoFocus
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="• • • • • •"
                  className="w-full px-4 py-3 rounded-xl border border-[#E7DFD5] bg-[#FAF8F5] text-center font-mono text-xl font-bold tracking-[0.45em] outline-none focus:border-[#C59B27] transition-all text-[#141416]"
                />
              </div>

              {infoMessage && !error && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
                  {infoMessage}
                </div>
              )}

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">
                  {error}
                </div>
              )}

              {infoMessage && !error && (
                <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#C8A464]/50 text-xs text-[#0F3D3E] font-medium">
                  {infoMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || otp.length !== 6}
                className="w-full py-3.5 rounded-full font-bold text-xs uppercase tracking-wider bg-[#141416] text-white hover:bg-[#25262B] shadow-lg transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <>
                    <span className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    <span>Verifying OTP…</span>
                  </>
                ) : (
                  <span>Verify OTP &amp; Enter Console →</span>
                )}
              </button>

              <div className="flex items-center justify-between pt-1 text-xs">
                <button
                  type="button"
                  onClick={handleBackToPassword}
                  className="text-[#787C87] hover:text-[#141416] font-medium cursor-pointer"
                >
                  ← Back to Password
                </button>
                <button
                  type="button"
                  disabled={resendCooldown > 0 || resending}
                  onClick={handleResendOtp}
                  className="font-bold text-[#8E6C0C] hover:underline disabled:opacity-50 disabled:no-underline cursor-pointer"
                >
                  {resending
                    ? "Sending…"
                    : resendCooldown > 0
                    ? `Resend OTP (${resendCooldown}s)`
                    : "Resend OTP"}
                </button>
              </div>
            </form>
          )}

          <div className="pt-4 border-t border-[#E7DFD5] text-center">
            <Link
              href="/"
              className="text-xs text-[#787C87] hover:text-[#141416] transition-colors font-medium"
            >
              ← Return to Customer Storefront
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
