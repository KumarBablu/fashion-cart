"use client";

import { useEffect, useState } from "react";
import {
  clearClientSessionMarkers,
  verifyOrInheritOpenSession,
} from "@/lib/auth/client-session";

export default function AccountSessionGuard({ children }: { children?: React.ReactNode }) {
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    let active = true;
    async function verify() {
      const { alive } = await verifyOrInheritOpenSession(140);
      if (!active) return;

      if (!alive) {
        try {
          await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        } catch {
          // ignore
        }
        clearClientSessionMarkers("closed");
        const nextUrl = `${window.location.pathname}${window.location.search || ""}`;
        window.location.href = `/login?reason=closed&next=${encodeURIComponent(nextUrl)}`;
        return;
      }

      setVerified(true);
    }

    verify();
    return () => {
      active = false;
    };
  }, []);

  if (!verified) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center py-20 text-center">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-fc-primary/20 border-t-fc-primary mb-3" />
        <p className="text-xs font-semibold uppercase tracking-widest text-dim">
          Securing your JYOMERA session…
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
