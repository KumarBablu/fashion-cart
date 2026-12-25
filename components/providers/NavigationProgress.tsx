"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { usePathname, useSearchParams } from "next/navigation";

type TransitionPhase = "idle" | "active" | "vanishing";

export default function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [phase, setPhase] = useState<TransitionPhase>("idle");
  const [progress, setProgress] = useState(0);

  const phaseRef = useRef<TransitionPhase>("idle");
  const startedAtRef = useRef<number>(0);
  const progressTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const vanishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const failsafeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(false);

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
    // Allow brief editorial bloom before vanishing smoothly
    const minHoldMs = 180;
    const delayBeforeVanish = Math.max(0, minHoldMs - elapsed);

    if (vanishTimerRef.current) clearTimeout(vanishTimerRef.current);
    vanishTimerRef.current = setTimeout(() => {
      setProgress(100);
      updatePhase("vanishing");
      vanishTimerRef.current = setTimeout(() => {
        updatePhase("idle");
        setProgress(0);
      }, 390);
    }, delayBeforeVanish);
  }, [updatePhase]);

  const startNavigation = useCallback(() => {
    clearAllTimers();
    startedAtRef.current = Date.now();
    updatePhase("active");
    setProgress(28);

    progressTimersRef.current.push(
      setTimeout(() => setProgress(65), 110),
      setTimeout(() => setProgress(88), 320)
    );

    // Safety auto-vanish if navigation is aborted/cancelled
    failsafeTimerRef.current = setTimeout(() => {
      triggerVanish();
    }, 6000);
  }, [clearAllTimers, triggerVanish, updatePhase]);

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
    function handleClick(e: MouseEvent) {
      // Ignore modified clicks (new tab, context menu, etc.)
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;

      const target = (e.target as HTMLElement | null)?.closest("a, button[data-instant-nav]");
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
      }

      startNavigation();
    }

    const handleCustomStart = () => startNavigation();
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
  }, [startNavigation, triggerVanish, clearAllTimers]);

  if (phase === "idle" && progress === 0) return null;

  const isJewellery =
    pathname?.startsWith("/jewellery") || searchParams?.get("store") === "jewellery";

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
              : "linear-gradient(90deg, #0F3D3E, #C8A464, #FAF7F2)",
            boxShadow: "0 0 14px rgba(200, 164, 100, 0.55)",
          }}
        />
      </div>

      {/* Centered Vanishing JYOMERA Brand Emblem Veil */}
      <div
        data-phase={phase}
        className="jyomera-nav-veil fixed inset-0 z-[99998] pointer-events-none flex items-center justify-center bg-[#FAF7F2]/35 dark:bg-[#0B1718]/45 backdrop-blur-[5px]"
        aria-hidden="true"
      >
        <div className="jyomera-nav-emblem relative flex flex-col items-center gap-3">
          {/* Expanding Luxury Gold Halo */}
          <div
            className="jyomera-nav-halo absolute -inset-5 rounded-full pointer-events-none"
            style={{
              background: isJewellery
                ? "radial-gradient(circle, rgba(197,160,89,0.28) 0%, rgba(212,218,230,0.08) 55%, transparent 75%)"
                : "radial-gradient(circle, rgba(200,164,100,0.26) 0%, rgba(15,61,62,0.12) 55%, transparent 75%)",
            }}
          />

          {/* Orbital Ring & Deep Emerald Seal */}
          <div className="relative h-20 w-20 flex items-center justify-center">
            <div
              className="jyomera-nav-ring absolute inset-0 rounded-full border border-transparent"
              style={{
                borderTopColor: isJewellery ? "#D4B46A" : "#C8A464",
                borderRightColor: isJewellery ? "rgba(212,218,230,0.55)" : "rgba(200,164,100,0.35)",
              }}
            />
            <div className="relative h-16 w-16 rounded-full bg-[#0F3D3E] border border-[#C8A464]/70 shadow-[0_14px_34px_-8px_rgba(15,61,62,0.55)] flex items-center justify-center p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/jyomera-monogram.svg"
                alt=""
                width={40}
                height={40}
                className="w-full h-full object-contain"
              />
            </div>
          </div>

          {/* Editorial Brand Wordmark */}
          <div className="text-center space-y-0.5">
            <span
              className="block font-serif text-lg sm:text-xl font-semibold tracking-[0.34em] pl-[0.34em] text-[#0F3D3E] dark:text-[#FAF7F2]"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
            >
              JYOMERA
            </span>
            <span className="block text-[9px] font-bold uppercase tracking-[0.26em] text-[#8E6C0C] dark:text-[#C8A464]">
              {isJewellery ? "Imperial Jewels" : "Luxury Atelier"}
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
