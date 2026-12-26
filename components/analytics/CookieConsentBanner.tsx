"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ANALYTICS_CONSENT_KEY, setAnalyticsConsent } from "@/lib/pixel";

export default function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(ANALYTICS_CONSENT_KEY);
      if (saved !== "granted" && saved !== "denied") {
        setVisible(true);
      }
    } catch {
      setVisible(false);
    }
  }, []);

  if (!visible) return null;

  const choose = (granted: boolean) => {
    setAnalyticsConsent(granted);
    setVisible(false);
  };

  return (
    <aside
      role="region"
      aria-label="Cookie and analytics privacy preferences"
      className="fixed bottom-4 left-4 z-40 max-w-sm rounded-2xl border border-fc-border bg-fc-surface/95 p-4 text-xs text-fc-text shadow-2xl backdrop-blur-md"
    >
      <div className="space-y-2.5">
        <p className="font-semibold text-fc-text">
          Privacy &amp; Cookie Preferences
        </p>
        <p className="leading-relaxed text-fc-text-muted">
          We use strictly necessary session cookies for sign-in, security, and your bag. With your consent, we may also load Meta Pixel analytics on browsing pages (never on login, account, or checkout pages).{" "}
          <Link href="/privacy-policy" className="underline text-fc-accent font-medium">
            Privacy Policy
          </Link>
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => choose(false)}
            className="rounded-lg border border-fc-border bg-fc-bg px-3 py-1.5 font-medium text-fc-text hover:bg-fc-surface transition-colors"
          >
            Essential Only
          </button>
          <button
            type="button"
            onClick={() => choose(true)}
            className="rounded-lg bg-fc-accent px-3 py-1.5 font-semibold text-fc-bg hover:opacity-90 transition-opacity"
          >
            Accept Analytics
          </button>
        </div>
      </div>
    </aside>
  );
}
