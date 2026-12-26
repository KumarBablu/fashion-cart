"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { resolveClientStore, type StoreKey } from "@/lib/utils/storeContext";

type TransitionPhase = "idle" | "active" | "vanishing";
type VeilMode = "nav" | "entrance";

type NavProgressDetail = {
  targetStore?: StoreKey;
  storeSwitch?: boolean;
  autoComplete?: boolean;
  mode?: VeilMode;
};

function isStorefrontLandingRoute(pathname: string): boolean {
  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/jyomera-") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/checkout") ||
    pathname.startsWith("/account") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/forgot-password") ||
    pathname.startsWith("/reset-password")
  ) {
    return false;
  }
  return true;
}

export default function NavigationProgress() {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const [phase, setPhase] = useState<TransitionPhase>("idle");
  const [progress, setProgress] = useState(0);
  const [displayStore, setDisplayStore] = useState<StoreKey>("garments");
  const [isStoreSwitch, setIsStoreSwitch] = useState(false);
  const [mode, setMode] = useState<VeilMode>("nav");

  const phaseRef = useRef<TransitionPhase>("idle");
  const modeRef = useRef<VeilMode>("nav");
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
    const minHoldMs =
      modeRef.current === "entrance"
        ? 720
        : isStoreSwitchRef.current
        ? 460
        : 200;
    const delayBeforeVanish = Math.max(0, minHoldMs - elapsed);
    const vanishDurationMs = modeRef.current === "entrance" ? 580 : 420;

    if (vanishTimerRef.current) clearTimeout(vanishTimerRef.current);
    vanishTimerRef.current = setTimeout(() => {
      setProgress(100);
      updatePhase("vanishing");
      vanishTimerRef.current = setTimeout(() => {
        updatePhase("idle");
        setProgress(0);
        isStoreSwitchRef.current = false;
        setIsStoreSwitch(false);
        modeRef.current = "nav";
        setMode("nav");
      }, vanishDurationMs);
    }, delayBeforeVanish);
  }, [updatePhase]);

  const startNavigation = useCallback(
    (detail?: NavProgressDetail) => {
      clearAllTimers();
      startedAtRef.current = Date.now();

      const nextStore = detail?.targetStore ?? currentResolvedStore;
      const switching = Boolean(detail?.storeSwitch);
      const nextMode: VeilMode = detail?.mode || "nav";

      isStoreSwitchRef.current = switching;
      modeRef.current = nextMode;
      setDisplayStore(nextStore);
      setIsStoreSwitch(switching);
      setMode(nextMode);

      updatePhase("active");
      setProgress(nextMode === "entrance" ? 20 : 28);

      progressTimersRef.current.push(
        setTimeout(() => setProgress(62), 130),
        setTimeout(() => setProgress(90), 360)
      );

      if (detail?.autoComplete) {
        triggerVanish();
        return;
      }

      // Safety auto-vanish if navigation is aborted/cancelled
      failsafeTimerRef.current = setTimeout(() => {
        triggerVanish();
      }, 5000);
    },
    [clearAllTimers, currentResolvedStore, triggerVanish, updatePhase]
  );

  // Play the ceremonial JYOMERA vanishing entrance when initially opening the storefront/homepage
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      if (isStorefrontLandingRoute(pathname)) {
        startNavigation({
          targetStore: currentResolvedStore,
          mode: "entrance",
          autoComplete: true,
        });
      }
      return;
    }

    if (phaseRef.current === "active") {
      triggerVanish();
    }
  }, [pathname, searchParams, currentResolvedStore, startNavigation, triggerVanish]);

  useEffect(() => {
    function inferTargetFromHref(href: string): {
      targetStore: StoreKey;
      storeSwitch: boolean;
      mode: VeilMode;
      normalizedPath: string;
    } {
      let normalizedPath = href;
      if (href.startsWith("http") && typeof window !== "undefined") {
        try {
          const parsed = new URL(href);
          if (parsed.origin === window.location.origin) {
            normalizedPath = `${parsed.pathname}${parsed.search}`;
          }
        } catch {
          // keep href
        }
      }

      const explicitJewellery =
        normalizedPath.startsWith("/jewellery") || normalizedPath.includes("store=jewellery");
      const explicitGarments =
        normalizedPath.startsWith("/garments") || normalizedPath.includes("store=garments");

      let targetStore: StoreKey = currentResolvedStore;
      if (explicitJewellery) targetStore = "jewellery";
      else if (explicitGarments) targetStore = "garments";

      const isAdminSwitch = normalizedPath.includes("/admin") && (explicitJewellery || explicitGarments);
      const isHomeOrHousePortal =
        normalizedPath === "/" ||
        normalizedPath === "/garments" ||
        normalizedPath === "/jewellery";
      const isGatewayEntry =
        pathname === "/" && (explicitJewellery || explicitGarments);
      const isCrossHouse =
        (explicitJewellery && currentResolvedStore !== "jewellery") ||
        (explicitGarments && currentResolvedStore !== "garments");

      return {
        targetStore,
        storeSwitch: isGatewayEntry || isCrossHouse || isAdminSwitch,
        mode: isHomeOrHousePortal ? "entrance" : "nav",
        normalizedPath,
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
        const rawHref = anchor.getAttribute("href");
        if (
          !rawHref ||
          rawHref.startsWith("#") ||
          rawHref.startsWith("mailto:") ||
          rawHref.startsWith("tel:") ||
          anchor.hasAttribute("download") ||
          anchor.target === "_blank"
        ) {
          return;
        }

        if (rawHref.startsWith("http") && typeof window !== "undefined") {
          try {
            if (new URL(rawHref).origin !== window.location.origin) {
              return;
            }
          } catch {
            return;
          }
        }

        const inferred = inferTargetFromHref(rawHref);
        const currentFull = window.location.pathname + window.location.search;

        // If user clicks Home (/) or the brand logo while already on Home, smoothly scroll up and replay the entrance veil
        if (inferred.normalizedPath === currentFull) {
          if (inferred.mode === "entrance") {
            window.scrollTo({ top: 0, behavior: "smooth" });
            startNavigation({
              targetStore: inferred.targetStore,
              storeSwitch: inferred.storeSwitch,
              mode: "entrance",
              autoComplete: true,
            });
          }
          return;
        }

        startNavigation({
          targetStore: inferred.targetStore,
          storeSwitch: inferred.storeSwitch,
          mode: inferred.mode,
        });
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
  const isEntrance = mode === "entrance";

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
        data-mode={mode}
        className={`jyomera-nav-veil fixed inset-0 z-[99998] pointer-events-none flex items-center justify-center ${
          isEntrance ? "backdrop-blur-[14px]" : "backdrop-blur-[7px]"
        } ${
          isJewellery
            ? isEntrance
              ? "bg-[#F5F6FA]/86"
              : "bg-[#F5F6FA]/58"
            : isEntrance
            ? "bg-[#FAF6F0]/88"
            : "bg-[#FAF6F0]/55"
        }`}
        aria-hidden="true"
      >
        <div className="jyomera-nav-emblem relative flex flex-col items-center gap-4 px-6">
          {/* Expanding Luxury Halo */}
          <div
            className="jyomera-nav-halo absolute -inset-12 rounded-full pointer-events-none"
            style={{
              background: isJewellery
                ? "radial-gradient(circle, rgba(197,160,89,0.42) 0%, rgba(212,218,230,0.2) 52%, transparent 74%)"
                : "radial-gradient(circle, rgba(164,93,61,0.36) 0%, rgba(17,29,50,0.16) 52%, transparent 74%)",
            }}
          />

          {/* Respective House Orbital Crest */}
          <div className={`relative flex items-center justify-center ${isEntrance ? "h-28 w-28" : "h-24 w-24"}`}>
            {/* Outer Counter-Rotating Filigree Ring on Entrance */}
            {isEntrance && (
              <div
                className="jyomera-nav-ring-outer absolute -inset-2.5 rounded-full border border-dashed"
                style={{
                  borderColor: isJewellery
                    ? "rgba(184, 147, 72, 0.45)"
                    : "rgba(164, 93, 61, 0.38)",
                }}
              />
            )}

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
              className={`relative rounded-full flex items-center justify-center shadow-2xl border ${
                isEntrance ? "h-[86px] w-[86px] p-4" : "h-[74px] w-[74px] p-3.5"
              } ${
                isJewellery
                  ? "bg-gradient-to-br from-[#171B24] via-[#252C3B] to-[#11141C] border-[#D4B46A]/85 shadow-[0_18px_48px_-8px_rgba(23,27,36,0.62)]"
                  : "bg-gradient-to-br from-[#111D32] via-[#1B2C4A] to-[#0B1220] border-[#E6C4AD]/75 shadow-[0_18px_48px_-8px_rgba(17,29,50,0.6)]"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/jyomera-monogram.svg"
                alt=""
                width={48}
                height={48}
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
          <div className="text-center space-y-1.5 flex flex-col items-center">
            <span
              className={`block font-serif font-semibold tracking-[0.38em] pl-[0.38em] ${
                isEntrance ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl"
              } ${isJewellery ? "text-[#171B24]" : "text-[#111D32]"}`}
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
            >
              JYOMERA
            </span>

            {/* Fine Metallic Entrance Hairline */}
            <div
              className="jyomera-nav-divider h-[1px] w-28"
              style={{
                background: isJewellery
                  ? "linear-gradient(90deg, transparent, #B89348, transparent)"
                  : "linear-gradient(90deg, transparent, #A45D3D, transparent)",
              }}
            />

            <p
              className={`jyomera-nav-subline text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.28em] pl-[0.28em] ${
                isJewellery ? "text-[#6D5627]" : "text-[#7A432A]"
              }`}
            >
              {isEntrance
                ? "Couture Apparel & Imperial Jewels"
                : isStoreSwitch
                ? isJewellery
                  ? "Imperial Jewellery House"
                  : "Garments Couture Atelier"
                : isJewellery
                ? "Imperial Jewels"
                : "Luxury Atelier"}
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
