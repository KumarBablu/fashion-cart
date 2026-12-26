"use client";

import { useRouter } from "next/navigation";
import { clearClientSessionMarkers } from "@/lib/auth/client-session";
import { pushWithBrandLogo } from "@/lib/utils/navigateWithLogo";

export default function LogoutButton() {
  const router = useRouter();
  async function logout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    clearClientSessionMarkers("manual");
    pushWithBrandLogo(router, "/");
    router.refresh();
  }
  return (
    <button onClick={logout} className="block py-1.5 text-left text-fc-red hover:underline cursor-pointer">
      Logout
    </button>
  );
}
