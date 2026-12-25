"use client";

import { useEffect, useState } from "react";
import {
  clearClientSessionMarkers,
  verifyOrInheritOpenSession,
} from "@/lib/auth/client-session";

export default function AdminWindowSessionGuard({ children }: { children?: React.ReactNode }) {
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
        window.location.href = "/atelier-studio-7k9x/login?reason=closed";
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
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#FAF8F5] text-[#0F3D3E]">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#0F3D3E]/20 border-t-[#0F3D3E]" />
          <p className="font-display text-sm font-semibold tracking-wider uppercase text-[#0F3D3E]">
            Verifying JYOMERA Atelier Session…
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
