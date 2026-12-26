"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { resolveClientStore, type StoreKey } from "@/lib/utils/storeContext";
import { normalizeJewellerySegment, type JewellerySegmentSlug } from "@/lib/jewellery/segments";

const SEGMENT_THEME_CLASSES = [
  "theme-jewellery-gold",
  "theme-jewellery-silver",
  "theme-jewellery-artificial",
];

function resolveSegmentTheme(
  store: StoreKey,
  pathname: string,
  searchParams: ReturnType<typeof useSearchParams>
): JewellerySegmentSlug | null {
  if (store !== "jewellery") return null;
  const fromQuery = normalizeJewellerySegment(searchParams?.get("segment"));
  if (fromQuery) {
    if (typeof window !== "undefined") sessionStorage.setItem("fc_jewellery_segment", fromQuery);
    return fromQuery;
  }
  const rawSeg = searchParams?.get("segment")?.trim().toLowerCase();
  if (rawSeg === "all" || pathname === "/jewellery") {
    if (typeof window !== "undefined") sessionStorage.removeItem("fc_jewellery_segment");
    return null;
  }
  if (pathname.startsWith("/products") && typeof window !== "undefined") {
    return normalizeJewellerySegment(sessionStorage.getItem("fc_jewellery_segment"));
  }
  return null;
}

export default function ShopThemeWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();

  const [store, setStore] = useState<StoreKey>(() =>
    resolveClientStore(pathname, searchParams)
  );
  const [segmentTheme, setSegmentTheme] = useState<JewellerySegmentSlug | null>(() =>
    resolveSegmentTheme(resolveClientStore(pathname, searchParams), pathname, searchParams)
  );

  useEffect(() => {
    const sync = () => {
      const nextStore = resolveClientStore(pathname, searchParams);
      setStore(nextStore);
      setSegmentTheme(resolveSegmentTheme(nextStore, pathname, searchParams));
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
        setSegmentTheme(resolveSegmentTheme(customEvent.detail.store, pathname, searchParams));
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
    body.classList.remove("theme-garments", "theme-jewellery", ...SEGMENT_THEME_CLASSES);
    if (store === "jewellery") {
      body.classList.add("theme-jewellery");
      if (segmentTheme) body.classList.add(`theme-jewellery-${segmentTheme}`);
    } else {
      body.classList.add("theme-garments");
    }

    return () => {
      body.classList.remove("theme-garments", "theme-jewellery", ...SEGMENT_THEME_CLASSES);
    };
  }, [store, segmentTheme]);

  const wrapperTheme =
    store === "jewellery"
      ? `theme-jewellery${segmentTheme ? ` theme-jewellery-${segmentTheme}` : ""}`
      : "theme-garments";

  return (
    <div
      className={`flex min-h-full flex-col flex-1 ${wrapperTheme}`}
      data-store-theme={store}
      data-segment-theme={segmentTheme || ""}
    >
      {children}
    </div>
  );
}
