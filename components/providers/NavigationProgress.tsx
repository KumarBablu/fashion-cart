"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { resolveClientStore, type StoreKey } from "@/lib/utils/storeContext";

type TransitionPhase = "idle" | "active" | "vanishing";

type NavProgressDetail = {
  targetStore?: StoreKey;
  storeSwitch?: boolean;
  autoComplete?: boolean;
};

export default function NavigationProgress() {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const [phase, setPhase] = useState<TransitionPhase>("idle");
  const [progress, setProgress] = useState(0);
  const [displayStore, setDisplayStore] = useState<StoreKey>("garments");
  const [isStoreSwitch, setIsStoreSwitch] = useState(false);

  const phaseRef = useRef<TransitionPhase>("idle");
  const isStoreSwitchRef = useRef(false);
  const startedAtRef = useRef<number>(0);
  const progressTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const vanishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const failsafeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(false);

  const currentResolvedStore = resolveClientStore(pathname, searchParams);

  const updatePhase = useCallback((next: TransitionPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const clearAllTimers = useCallback(() => {
    for (const t of progressTimersRef.current) clearTimeout(t);
    progressTimersRef.current = [];
    if (vanishTimerRef.current) {
      clearTimeout(vanishTimerRef.current);
      vanishTimerRef.current = null;
    }
    if (failsafeTimerRef.current) {
      clearTimeout(failsafeTimerRef.current);
      failsafeTimerRef.current = null;
    }
  }, []);

  const triggerVanish = useCallback(() => {
    if (phaseRef.current === "idle") return;
    const elapsed = Date.now() - startedAtRef.current;
    // Allow a slightly richer bloom when switching between Garments and Jewellery houses
    const minHoldMs = isStoreSwitchRef.current ? 460 : 180;
    const delayBeforeVanish = Math.max(0, minHoldMs - elapsed);

    if (vanishTimerRef.current) clearTimeout(vanishTimerRef.current);
    vanishTimerRef.current = setTimeout(() => {
      setProgress(100);
      updatePhase("vanishing");
      vanishTimerRef.current = setTimeout(() => {
        updatePhase("idle");
        setProgress(0);
        isStoreSwitchRef.current = false;
        setIsStoreSwitch(false);
      }, 390);
    }, delayBeforeVanish);
  }, [updatePhase]);

  const startNavigation = useCallback(
    (detail?: NavProgressDetail) => {
      clearAllTimers();
      startedAtRef.current = Date.now();

      const nextStore = detail?.targetStore ?? currentResolvedStore;
      const switching = Boolean(detail?.storeSwitch);
      isStoreSwitchRef.current = switching;
      setDisplayStore(nextStore);
      setIsStoreSwitch(switching);

      updatePhase("active");
      setProgress(28);

      progressTimersRef.current.push(
        setTimeout(() => setProgress(65), 110),
        setTimeout(() => setProgress(88), 320)
      );

      if (detail?.autoComplete) {
        triggerVanish();
        return;
      }

      // Safety auto-vanish if navigation is aborted/cancelled
      failsafeTimerRef.current = setTimeout(() => {
        triggerVanish();
      }, 6000);
    },
    [clearAllTimers, currentResolvedStore, triggerVanish, updatePhase]
  );

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    if (phaseRef.current === "active") {
      triggerVanish();
    }
  }, [pathname, searchParams, triggerVanish]);

  useEffect(() => {
    function inferTargetFromHref(href: string): {
      targetStore: StoreKey;
      storeSwitch: boolean;
    } {
      const explicitJewellery =
        href.startsWith("/jewellery") || href.includes("store=jewellery");
      const explicitGarments =
        href.startsWith("/garments") || href.includes("store=garments");

      let targetStore: StoreKey = currentResolvedStore;
      if (explicitJewellery) targetStore = "jewellery";
      else if (explicitGarments) targetStore = "garments";

      const isAdminSwitch = href.includes("/admin") && (explicitJewellery || explicitGarments);
      const isGatewayEntry =
        pathname === "/" && (explicitJewellery || explicitGarments);
      const isCrossHouse =
        (explicitJewellery && currentResolvedStore !== "jewellery") ||
        (explicitGarments && currentResolvedStore !== "garments");

      return {
        targetStore,
        storeSwitch: isGatewayEntry || isCrossHouse || isAdminSwitch,
      };
    }

    function handleClick(e: MouseEvent) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;

      const target = (e.target as HTMLElement | null)?.closest(
        "a, button[data-instant-nav]"
      );
      if (!target) return;

      if (target.tagName.toLowerCase() === "a") {
        const anchor = target as HTMLAnchorElement;
        const href = anchor.getAttribute("href");
        if (
          !href ||
          href.startsWith("#") ||
          href.startsWith("http") ||
          href.startsWith("mailto:") ||
          href.startsWith("tel:") ||
          anchor.hasAttribute("download") ||
          anchor.target === "_blank"
        ) {
          return;
        }

        if (href === window.location.pathname + window.location.search) {
          return;
        }

        startNavigation(inferTargetFromHref(href));
        return;
      }

      const btnStore = (target as HTMLElement).getAttribute("data-target-store");
      if (btnStore === "jewellery" || btnStore === "garments") {
        startNavigation({
          targetStore: btnStore,
          storeSwitch: btnStore !== currentResolvedStore,
        });
      } else {
        startNavigation();
      }
    }

    const handleCustomStart = (e: Event) => {
      const ce = e as CustomEvent<NavProgressDetail | undefined>;
      startNavigation(ce.detail);
    };
    const handleCustomComplete = () => triggerVanish();

    window.addEventListener("start-navigation-progress", handleCustomStart);
    window.addEventListener("complete-navigation-progress", handleCustomComplete);
    document.addEventListener("click", handleClick, { capture: true });

    return () => {
      clearAllTimers();
      window.removeEventListener("start-navigation-progress", handleCustomStart);
      window.removeEventListener("complete-navigation-progress", handleCustomComplete);
      document.removeEventListener("click", handleClick, { capture: true });
    };
  }, [currentResolvedStore, pathname, startNavigation, triggerVanish, clearAllTimers]);

  if (phase === "idle" && progress === 0) return null;

  const isJewellery = displayStore === "jewellery";

  return (
    <>
      {/* Top Hairline Shimmer Progress Bar */}
      <div
        className="fixed top-0 left-0 right-0 z-[99999] pointer-events-none h-[3px] bg-transparent overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="h-full relative transition-all duration-200 ease-out"
          style={{
            width: `${progress}%`,
            opacity: phase === "vanishing" ? 0 : 1,
            background: isJewellery
              ? "linear-gradient(90deg, #B89348, #F2E3BF, #D4DAE6)"
              : "linear-gradient(90deg, #111D32, #A45D3D, #E6C4AD)",
            boxShadow: isJewellery
              ? "0 0 14px rgba(197, 160, 89, 0.6)"
              : "0 0 14px rgba(164, 93, 61, 0.5)",
          }}
        />
      </div>

      {/* Centered Vanishing JYOMERA Brand & Respective House Crest Veil */}
      <div
        data-phase={phase}
        className={`jyomera-nav-veil fixed inset-0 z-[99998] pointer-events-none flex items-center justify-center backdrop-blur-[7px] ${
          isJewellery ? "bg-[#F5F6FA]/58" : "bg-[#FAF6F0]/55"
        }`}
        aria-hidden="true"
      >
        <div className="jyomera-nav-emblem relative flex flex-col items-center gap-3.5 px-6">
          {/* Expanding Luxury Halo */}
          <div
            className="jyomera-nav-halo absolute -inset-8 rounded-full pointer-events-none"
            style={{
              background: isJewellery
                ? "radial-gradient(circle, rgba(197,160,89,0.34) 0%, rgba(212,218,230,0.16) 52%, transparent 74%)"
                : "radial-gradient(circle, rgba(164,93,61,0.28) 0%, rgba(17,29,50,0.14) 52%, transparent 74%)",
            }}
          />

          {/* Respective House Orbital Crest */}
          <div className="relative h-24 w-24 flex items-center justify-center">
            <div
              className="jyomera-nav-ring absolute inset-0 rounded-full border-2 border-transparent"
              style={{
                borderTopColor: isJewellery ? "#D4B46A" : "#A45D3D",
                borderRightColor: isJewellery
                  ? "rgba(212,218,230,0.75)"
                  : "rgba(230,196,173,0.7)",
              }}
            />

            {/* Inner House Medallion */}
            <div
              className={`relative h-[74px] w-[74px] rounded-full flex items-center justify-center p-3.5 shadow-2xl border ${
                isJewellery
                  ? "bg-gradient-to-br from-[#171B24] via-[#252C3B] to-[#11141C] border-[#D4B46A]/85 shadow-[0_16px_40px_-8px_rgba(23,27,36,0.6)]"
                  : "bg-gradient-to-br from-[#111D32] via-[#1B2C4A] to-[#0B1220] border-[#E6C4AD]/75 shadow-[0_16px_40px_-8px_rgba(17,29,50,0.58)]"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/jyomera-monogram.svg"
                alt=""
                width={44}
                height={44}
                className="w-full h-full object-contain"
              />

              {/* Respective Store House Crest Emblem */}
              <span
                className={`absolute -bottom-1 -right-1 h-7 w-7 rounded-full flex items-center justify-center text-xs shadow-md border ${
                  isJewellery
                    ? "bg-gradient-to-br from-[#F7EED7] to-[#D4B46A] border-[#171B24] text-[#171B24]"
                    : "bg-gradient-to-br from-[#FAF6F1] to-[#E6C4AD] border-[#111D32] text-[#111D32]"
                }`}
              >
                {isJewellery ? "💍" : "👗"}
              </span>
            </div>
          </div>

          {/* Editorial Brand & House Wordmark */}
          <div className="text-center space-y-1">
            <span
              className={`block font-serif text-xl sm:text-2xl font-semibold tracking-[0.34em] pl-[0.34em] ${
                isJewellery ? "text-[#171B24]" : "text-[#111D32]"
              }`}
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
            >
              JYOMERA
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[9px] sm:text-[10px] font-extrabold uppercase tracking-[0.22em] border shadow-2xs ${
                isJewellery
                  ? "bg-[#171B24] text-[#F2E3BF] border-[#D4B46A]/65"
                  : "bg-[#111D32] text-[#F5E4D8] border-[#A45D3D]/60"
              }`}
            >
              <span>{isJewellery ? "💍" : "👗"}</span>
              <span>
                {isStoreSwitch
                  ? isJewellery
                    ? "Imperial Jewellery House"
                    : "Garments Couture Atelier"
                  : isJewellery
                  ? "Imperial Jewels"
                  : "Luxury Atelier"}
              </span>
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
