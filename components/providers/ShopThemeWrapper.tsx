"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

function resolveActiveStore(pathname: string, storeParam: string | null): "garments" | "jewellery" {
  if (storeParam === "jewellery" || pathname.startsWith("/jewellery")) {
    return "jewellery";
  }
  if (
    storeParam === "garments" ||
    pathname.startsWith("/garments") ||
    pathname === "/" ||
    (pathname === "/shop" && storeParam !== "jewellery") ||
    (pathname === "/categories" && storeParam !== "jewellery")
  ) {
    return "garments";
  }

  if (typeof document !== "undefined") {
    if (pathname.startsWith("/products")) {
      const prodStore = document.querySelector("[data-product-store]")?.getAttribute("data-product-store");
      if (prodStore === "jewellery") return "jewellery";
      if (prodStore === "garments") return "garments";
      if (document.querySelector("main .theme-jewellery")) return "jewellery";
      return "garments";
    }

    if (pathname.startsWith("/account/orders")) {
      const orderStore = document.querySelector("[data-order-store]")?.getAttribute("data-order-store");
      if (orderStore === "jewellery") return "jewellery";
      if (orderStore === "garments") return "garments";
    }

    const cookieMatch = document.cookie.match(/(?:^|;\s*)fc_store=([^;]+)/);
    if (cookieMatch && cookieMatch[1] === "jewellery") return "jewellery";
    if (cookieMatch && cookieMatch[1] === "garments") return "garments";

    const saved = sessionStorage.getItem("fc_active_store");
    if (saved === "jewellery") return "jewellery";
  }

  return "garments";
}

export default function ShopThemeWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const storeParam = searchParams?.get("store") ?? null;

  const [store, setStore] = useState<"garments" | "jewellery">(() =>
    storeParam === "jewellery" || pathname.startsWith("/jewellery") ? "jewellery" : "garments"
  );

  useEffect(() => {
    const sync = () => {
      setStore(resolveActiveStore(pathname, storeParam));
    };

    sync();
    // Re-check after hydration in case product/order data attributes mounted in children
    const rafId = requestAnimationFrame(sync);

    const handleStoreSwitched = (e: Event) => {
      const customEvent = e as CustomEvent<{ store?: "garments" | "jewellery" }>;
      if (customEvent.detail?.store === "jewellery" || customEvent.detail?.store === "garments") {
        setStore(customEvent.detail.store);
      } else {
        sync();
      }
    };

    window.addEventListener("store-switched", handleStoreSwitched);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("store-switched", handleStoreSwitched);
    };
  }, [pathname, storeParam]);

  useEffect(() => {
    const body = document.body;
    if (store === "jewellery") {
      body.classList.add("theme-jewellery");
      body.classList.remove("theme-garments");
    } else {
      body.classList.add("theme-garments");
      body.classList.remove("theme-jewellery");
    }

    return () => {
      body.classList.remove("theme-garments", "theme-jewellery");
    };
  }, [store]);

  return (
    <div
      className={`flex min-h-full flex-col flex-1 ${
        store === "jewellery" ? "theme-jewellery" : "theme-garments"
      }`}
      data-store-theme={store}
    >
      {children}
    </div>
  );
}
