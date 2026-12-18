"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { resolveClientStore, type StoreKey } from "@/lib/utils/storeContext";

export default function ShopThemeWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();

  const [store, setStore] = useState<StoreKey>(() =>
    resolveClientStore(pathname, searchParams)
  );

  useEffect(() => {
    const sync = () => {
      setStore(resolveClientStore(pathname, searchParams));
    };

    sync();
    const rafId = requestAnimationFrame(sync);

    const mainEl = document.querySelector("main");
    let observer: MutationObserver | null = null;
    if (mainEl && (pathname.startsWith("/products") || pathname.startsWith("/account/orders"))) {
      observer = new MutationObserver(() => sync());
      observer.observe(mainEl, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["data-product-store", "data-order-store"],
      });
    }

    const handleStoreSwitched = (e: Event) => {
      const customEvent = e as CustomEvent<{ store?: StoreKey }>;
      if (customEvent.detail?.store === "jewellery" || customEvent.detail?.store === "garments") {
        setStore(customEvent.detail.store);
      } else {
        sync();
      }
    };

    window.addEventListener("store-switched", handleStoreSwitched);
    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener("store-switched", handleStoreSwitched);
    };
  }, [pathname, searchParams]);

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
