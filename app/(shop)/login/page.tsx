"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AuthCard from "@/components/AuthCard";
import GoogleSignInButton from "@/components/auth/GoogleSignInButton";
import { useToast } from "@/components/providers/ToastProvider";
import { triggerBrandLogoTransition } from "@/lib/utils/navigateWithLogo";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Admin 2FA OTP challenge state (if an admin signs in via /login)
  const [otpStep, setOtpStep] = useState(false);
  const [challengeToken, setChallengeToken] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [resending, setResending] = useState(false);

  const { success } = useToast();
  const next = searchParams.get("next") || "/";
  const reason = searchParams.get("reason");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setErrorCode(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      const data = await res.json();
      setLoading(false);

      if (!res.ok) {
        setError(data.error ?? "Invalid email/mobile number or password.");
        setErrorCode(data.code ?? null);
        return;
      }

      if (data.requiresOtp && data.challengeToken) {
        setChallengeToken(data.challengeToken);
        setMaskedEmail(data.maskedEmail || "your admin email");
        setOtp("");
        setOtpStep(true);
        success("Admin 2FA Required 🔐", `Enter the 6-digit OTP sent to ${data.maskedEmail || "your email"}.`);
        return;
      }

      if (typeof window !== "undefined") {
        const { markClientSessionActive } = await import("@/lib/auth/client-session");
        markClientSessionActive(data.user?.role === "ADMIN");
        sessionStorage.setItem("fc_just_logged_in", "true");
        sessionStorage.setItem("fc_session_start_time", Date.now().toString());
        sessionStorage.removeItem("fc_promo_modal_closed_in_view");
        sessionStorage.removeItem("fc_promo_banner_dismissed");
      }

      if (data.user?.role === "ADMIN") {
        success("Administrator Portal 👑", "Redirecting to Admin Management Console...");
        triggerBrandLogoTransition();
        window.location.href = "/admin/dashboard";
        return;
      }

      success("Welcome Back! 👋", `Logged in as ${data.user?.name || "Customer"}`);
      triggerBrandLogoTransition({
        targetStore: next.includes("store=jewellery") ? "jewellery" : undefined,
      });
      window.location.href = next;
    } catch {
      setError("Network error while attempting to login.");
      setLoading(false);
    }
  }

  async function onSubmitOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/admin-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeToken, otp: otp.trim() }),
      });
      const data = await res.json();
      setLoading(false);

      if (!res.ok) {
        setError(data.error ?? "Invalid verification code.");
        return;
      }

      if (typeof window !== "undefined") {
        const { markClientSessionActive } = await import("@/lib/auth/client-session");
        markClientSessionActive(true);
      }

      success("Administrator Portal 👑", "OTP verified. Redirecting to Admin Console...");
      window.location.href = "/admin/dashboard";
    } catch {
      setError("Network error while verifying OTP.");
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    if (resending) return;
    setResending(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/admin-otp/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeToken }),
      });
      const data = await res.json();
      setResending(false);
      if (!res.ok) {
        setError(data.error ?? "Could not resend OTP.");
        return;
      }
      if (data.challengeToken) setChallengeToken(data.challengeToken);
      setOtp("");
      success("New OTP Sent ✉️", `Fresh code sent to ${data.maskedEmail || maskedEmail}`);
    } catch {
      setResending(false);
      setError("Network error while resending OTP.");
    }
  }

  if (otpStep) {
    return (
      <form onSubmit={onSubmitOtp} className="space-y-4">
        <div className="p-3.5 rounded-2xl border text-xs space-y-1" style={{ backgroundColor: "var(--fc-bg)", borderColor: "var(--fc-border)" }}>
          <p className="font-bold text-primary uppercase tracking-wider text-[11px]">🔐 Admin 2-Factor Verification</p>
          <p className="text-dim">
            Enter the 6-digit verification code sent to <strong>{maskedEmail}</strong>.
          </p>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-dim mb-1">
            6-Digit OTP Code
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
            className="w-full px-4 py-3 rounded-xl border text-center font-mono text-lg font-bold tracking-[0.4em] outline-none focus:border-primary transition-all"
            style={{
              backgroundColor: "var(--fc-bg)",
              borderColor: "var(--fc-border)",
            }}
          />
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500 font-semibold">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading || otp.length !== 6}
          className="w-full py-3.5 rounded-full font-bold text-xs uppercase tracking-wider text-white shadow-lg transition-all hover:brightness-105 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
          style={{ backgroundColor: "var(--fc-primary)" }}
        >
          {loading ? "Verifying OTP…" : "Verify OTP & Continue →"}
        </button>

        <div className="flex items-center justify-between text-xs pt-1">
          <button
            type="button"
            onClick={() => {
              setOtpStep(false);
              setChallengeToken("");
              setOtp("");
              setError(null);
            }}
            className="text-dim hover:text-primary cursor-pointer"
          >
            ← Back
          </button>
          <button
            type="button"
            disabled={resending}
            onClick={handleResendOtp}
            className="font-bold text-primary hover:underline disabled:opacity-50 cursor-pointer"
          >
            {resending ? "Sending…" : "Resend OTP"}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-5">
      {(reason === "timeout" || reason === "closed") && (
        <div className="p-3.5 rounded-2xl border border-[#C8A464]/50 bg-[#C8A464]/10 text-xs text-fc-text space-y-1">
          <p className="font-bold uppercase tracking-wider text-[10px] text-[#8E6C0C] dark:text-[#C8A464]">
            {reason === "timeout" ? "Session Timed Out (30 Min Inactivity)" : "Session Locked on Close"}
          </p>
          <p className="leading-relaxed text-dim">
            {reason === "timeout"
              ? "For your security, you were signed out after 30 minutes of inactivity. Sign in to resume seamlessly."
              : "Your previous session ended when the site was closed. Sign in below to continue right where you left off."}
          </p>
        </div>
      )}
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-dim mb-1">
            Email Address or Mobile Number
          </label>
          <input
            type="text"
            required
            autoFocus
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="e.g. your.email@example.com or 9876543210"
            className="w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none focus:border-primary transition-all"
            style={{
              backgroundColor: "var(--fc-bg)",
              borderColor: "var(--fc-border)",
            }}
          />
          <p className="text-[10px] text-dim mt-1">
            Enter your registered email address or 10-digit mobile phone number.
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-bold uppercase tracking-wider text-dim">
              Password
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                className="text-[11px] text-dim hover:text-primary transition-colors cursor-pointer"
              >
                {showPassword ? "🙈 Hide" : "👁️ Show"}
              </button>
              <Link
                href="/forgot-password"
                className="text-[11px] font-bold text-primary hover:underline"
              >
                Forgot password?
              </Link>
            </div>
          </div>
          <input
            type={showPassword ? "text" : "password"}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none focus:border-primary transition-all"
            style={{
              backgroundColor: "var(--fc-bg)",
              borderColor: "var(--fc-border)",
            }}
          />
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500 font-semibold space-y-2">
            <div className="flex items-start gap-2">
              <span className="text-sm">⚠️</span>
              <p className="flex-1 leading-relaxed">{error}</p>
            </div>
            {errorCode === "ACCOUNT_NOT_FOUND" && (
              <div className="pt-2 border-t border-rose-500/20 flex items-center justify-between">
                <span className="text-[11px] font-normal text-dim">New to JYOMERA?</span>
                <Link
                  href="/register"
                  className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1"
                >
                  Create an Account now →
                </Link>
              </div>
            )}
            {errorCode === "INVALID_PASSWORD" && (
              <div className="pt-2 border-t border-rose-500/20 flex items-center justify-between">
                <span className="text-[11px] font-normal text-dim">Forgot your password?</span>
                <Link
                  href="/forgot-password"
                  className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1"
                >
                  Reset password →
                </Link>
              </div>
            )}
          </div>
        )}

        {/* High-visibility themed button */}
        <button
          type="submit"
          disabled={loading || !identifier || !password}
          className="w-full py-3.5 rounded-full font-bold text-xs uppercase tracking-wider text-white shadow-lg transition-all hover:brightness-105 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer mt-2"
          style={{
            backgroundColor: "var(--fc-primary)",
          }}
        >
          {loading ? (
            <>
              <span className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
              <span>Logging in…</span>
            </>
          ) : (
            <span>Sign In to Account →</span>
          )}
        </button>

        <div className="relative py-2 flex items-center">
          <div className="flex-grow border-t" style={{ borderColor: "var(--fc-border)" }} />
          <span className="mx-3 text-[10px] font-bold uppercase tracking-widest text-dim">or</span>
          <div className="flex-grow border-t" style={{ borderColor: "var(--fc-border)" }} />
        </div>

        <GoogleSignInButton text="continue_with" next={next} label="Continue with Google" />

        {/* Forgot Details & Sign Up Links */}
        <div className="pt-4 border-t space-y-2 text-center" style={{ borderColor: "var(--fc-border)" }}>
          <p className="text-xs text-dim">
            Don&apos;t have an account yet?{" "}
            <Link href="/register" className="font-bold text-primary hover:underline">
              Create an Account
            </Link>
          </p>

          <p className="text-[11px] text-dim">
            Trouble logging in?{" "}
            <Link href="/forgot-password" className="text-primary hover:underline">
              Recover your password
            </Link>
          </p>
        </div>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <AuthCard
      title="Welcome Back"
      subtitle="Sign in to your JYOMERA account with your email or mobile number"
    >
      <Suspense fallback={<div className="text-xs text-dim text-center py-6">Loading sign in portal…</div>}>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
