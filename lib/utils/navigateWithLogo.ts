"use client";

import type { StoreKey } from "@/lib/utils/storeContext";

type BrandNavRouter = {
  push: (href: string) => void;
  replace?: (href: string, options?: { scroll?: boolean }) => void;
};

/**
 * Triggers the JYOMERA surfing brand emblem transition overlay immediately (0ms).
 */
export function triggerBrandLogoTransition(options?: {
  targetStore?: StoreKey;
  storeSwitch?: boolean;
  autoComplete?: boolean;
  mode?: "nav" | "entrance";
}) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("start-navigation-progress", {
      detail: options,
    })
  );
}

/**
 * Shows the JYOMERA surfing brand emblem immediately before calling router.push.
 */
export function pushWithBrandLogo(
  router: BrandNavRouter,
  href: string,
  targetStore?: StoreKey
) {
  triggerBrandLogoTransition({ targetStore });
  router.push(href);
}

/**
 * Shows the JYOMERA surfing brand emblem immediately before calling router.replace.
 */
export function replaceWithBrandLogo(
  router: BrandNavRouter,
  href: string,
  targetStore?: StoreKey
) {
  triggerBrandLogoTransition({ targetStore });
  if (router.replace) {
    router.replace(href, { scroll: false });
  } else {
    router.push(href);
  }
}
