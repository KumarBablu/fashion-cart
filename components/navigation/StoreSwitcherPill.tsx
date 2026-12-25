"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  getStoreSwitchDestination,
  persistAndBroadcastStore,
  resolveClientStore,
  type StoreKey,
} from "@/lib/utils/storeContext";

type StoreStatusMap = {
  garments: { isActive: boolean };
  jewellery: { isActive: boolean };
};

let cachedStatuses: StoreStatusMap | null = null;
let cachedAt = 0;
let inFlightStatusPromise: Promise<StoreStatusMap | null> | null = null;

async function fetchStoreStatuses(): Promise<StoreStatusMap | null> {
  const now = Date.now();
  if (cachedStatuses && now - cachedAt < 30_000) {
    return cachedStatuses;
  }
  if (!inFlightStatusPromise) {
    inFlightStatusPromise = fetch("/api/stores/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.stores) {
          cachedStatuses = {
            garments: { isActive: data.stores.garments?.isActive ?? true },
            jewellery: { isActive: data.stores.jewellery?.isActive ?? true },
          };
          cachedAt = Date.now();
          return cachedStatuses;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => {
        inFlightStatusPromise = null;
      });
  }
  return inFlightStatusPromise;
}

export default function StoreSwitcherPill({
  className = "",
  onSwitch,
  showSingleBadge = false,
}: {
  className?: string;
  onSwitch?: (store: StoreKey) => void;
  showSingleBadge?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();

  const [activeStore, setActiveStore] = useState<StoreKey>(() =>
    resolveClientStore(pathname, searchParams)
  );
  const [storeStatuses, setStoreStatuses] = useState<StoreStatusMap>(
    () =>
      cachedStatuses ?? {
        garments: { isActive: true },
        jewellery: { isActive: true },
      }
  );

  useEffect(() => {
    let active = true;
    fetchStoreStatuses().then((statuses) => {
      if (active && statuses) setStoreStatuses(statuses);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const sync = () => {
      const currentStore = resolveClientStore(pathname, searchParams);
      setActiveStore(currentStore);
      if (typeof window !== "undefined") {
        sessionStorage.setItem("fc_active_store", currentStore);
        document.cookie = `fc_store=${currentStore}; path=/; max-age=31536000; SameSite=Lax`;
      }
    };

    sync();

    // Watch main content for streamed product/order DOM store markers
    const mainEl = document.querySelector("main");
    let observer: MutationObserver | null = null;
    if (mainEl && (pathname.startsWith("/products") || pathname.startsWith("/account/orders"))) {
      observer = new MutationObserver(() => sync());
      observer.observe(mainEl, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-product-store", "data-order-store"] });
    }

    return () => {
      observer?.disconnect();
    };
  }, [pathname, searchParams]);

  useEffect(() => {
    const handleStoreSwitched = (e: Event) => {
      const customEvent = e as CustomEvent<{ store?: StoreKey }>;
      if (customEvent.detail?.store) {
        setActiveStore(customEvent.detail.store);
      }
    };
    window.addEventListener("store-switched", handleStoreSwitched);
    return () => window.removeEventListener("store-switched", handleStoreSwitched);
  }, []);

  const isJewellery = activeStore === "jewellery";
  const isGarmentsActive = storeStatuses.garments.isActive;
  const isJewelleryActive = storeStatuses.jewellery.isActive;

  if (!isGarmentsActive || !isJewelleryActive) {
    if (!showSingleBadge) return null;
    const onlyJewellery = isJewelleryActive && !isGarmentsActive;
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-fc-badge-bg text-fc-badge-fg border border-fc-accent/30">
        <span>{onlyJewellery ? "💍" : "👗"}</span>
        <span>{onlyJewellery ? "Jewellery House" : "Garments House"}</span>
      </span>
    );
  }

  function handleSelectStore(target: StoreKey) {
    const isChangingHouse = target !== activeStore;
    setActiveStore(target);
    persistAndBroadcastStore(target);
    onSwitch?.(target);

    const dest = getStoreSwitchDestination(target, pathname, searchParams);
    const currentFull = searchParams?.toString() ? `${pathname}?${searchParams.toString()}` : pathname;
    const isActualRouteChange = Boolean(dest && dest.href !== currentFull && !dest.replace);

    if (typeof window !== "undefined" && isChangingHouse) {
      window.dispatchEvent(
        new CustomEvent("start-navigation-progress", {
          detail: {
            targetStore: target,
            storeSwitch: true,
            autoComplete: !isActualRouteChange,
          },
        })
      );
    }

    if (!dest || dest.href === currentFull) return;

    if (dest.replace) {
      router.replace(dest.href, { scroll: false });
    } else {
      router.push(dest.href);
    }
  }

  return (
    <div
      className={`inline-flex items-center p-1 rounded-full border shadow-2xs backdrop-blur-lg transition-all duration-300 select-none ${
        isJewellery
          ? "bg-gradient-to-r from-[#1E232E] via-[#262C3A] to-[#1E232E] border-[#C5A059]/45 shadow-[0_2px_14px_rgba(197,160,89,0.18)]"
          : "bg-[#FCFBF8]/95 border-[#E5DFD5] shadow-[0_2px_10px_rgba(17,29,50,0.06)]"
      } ${className}`}
      role="group"
      aria-label="Select Store"
    >
      <button
        type="button"
        onClick={() => handleSelectStore("garments")}
        aria-pressed={!isJewellery}
        className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-full transition-all duration-200 cursor-pointer outline-none focus:outline-none ${
          !isJewellery
            ? "bg-[#111D32] text-white shadow-sm scale-[1.02]"
            : "text-[#CFD4DE] hover:text-white hover:bg-white/10"
        }`}
      >
        <span>👗</span>
        <span className="tracking-wide">Garments</span>
      </button>

      <button
        type="button"
        onClick={() => handleSelectStore("jewellery")}
        aria-pressed={isJewellery}
        className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-full transition-all duration-200 cursor-pointer outline-none focus:outline-none ${
          isJewellery
            ? "bg-gradient-to-r from-[#E6D2A2] via-[#C5A059] to-[#D8DCE6] text-[#181B22] shadow-sm font-extrabold scale-[1.02]"
            : "text-[#6E778A] hover:text-[#111D32] hover:bg-[#F4F0EA]"
        }`}
      >
        <span>💍</span>
        <span className="tracking-wide">Jewellery</span>
      </button>
    </div>
  );
}
