export const META_PIXEL_ID =
  process.env.NEXT_PUBLIC_FACEBOOK_PIXEL_ID?.trim() || "1756041742756315";

type FbqFn = {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[];
  push?: (...args: unknown[]) => void;
  loaded?: boolean;
  version?: string;
};

declare global {
  interface Window {
    fbq?: FbqFn;
    _fbq?: FbqFn;
    __fcPixelQueue?: Array<unknown[]>;
  }
}

export function trackEvent(
  eventName: string,
  params?: Record<string, unknown>,
  eventId?: string
) {
  if (typeof window === "undefined") return;
  const args: unknown[] = eventId
    ? ["track", eventName, params ?? {}, { eventID: eventId }]
    : params
      ? ["track", eventName, params]
      : ["track", eventName];

  if (typeof window.fbq === "function") {
    window.fbq(...args);
  } else {
    // Buffer events fired before the pixel script finishes hydrating (e.g. direct ad landing on a product page).
    window.__fcPixelQueue = window.__fcPixelQueue || [];
    window.__fcPixelQueue.push(args);
  }
}

export function flushPixelQueue() {
  if (typeof window === "undefined" || typeof window.fbq !== "function") return;
  const queued = window.__fcPixelQueue;
  if (!queued || queued.length === 0) return;
  window.__fcPixelQueue = [];
  for (const args of queued) {
    window.fbq(...args);
  }
}

export function trackPageView() {
  trackEvent("PageView");
}

export function trackViewContent(data: {
  contentId: string;
  contentName: string;
  contentCategory?: string;
  value: number;
  currency?: string;
}) {
  trackEvent("ViewContent", {
    content_ids: [data.contentId],
    content_name: data.contentName,
    content_category: data.contentCategory,
    content_type: "product",
    value: Number(data.value) || 0,
    currency: data.currency || "INR",
  });
}

export function trackAddToCart(data: {
  contentId: string;
  contentName: string;
  value: number;
  quantity?: number;
  currency?: string;
}) {
  const qty = Math.max(1, Number(data.quantity) || 1);
  trackEvent("AddToCart", {
    content_ids: [data.contentId],
    content_name: data.contentName,
    content_type: "product",
    value: Number(data.value) * qty || 0,
    num_items: qty,
    currency: data.currency || "INR",
  });
}

export function trackInitiateCheckout(data: {
  contentIds: string[];
  numItems: number;
  value: number;
  currency?: string;
}) {
  trackEvent("InitiateCheckout", {
    content_ids: data.contentIds,
    content_type: "product",
    num_items: data.numItems,
    value: Number(data.value) || 0,
    currency: data.currency || "INR",
  });
}

export function trackPurchase(data: {
  orderId: string;
  contentIds?: string[];
  numItems?: number;
  value: number;
  currency?: string;
}) {
  if (typeof window === "undefined") return;

  const dedupeKey = `fc_fbq_purchased_${data.orderId}`;
  try {
    if (window.sessionStorage.getItem(dedupeKey) === "1") return;
  } catch {
    // ignore storage errors
  }

  trackEvent(
    "Purchase",
    {
      content_ids: data.contentIds && data.contentIds.length > 0 ? data.contentIds : [data.orderId],
      content_type: "product",
      ...(typeof data.numItems === "number" ? { num_items: data.numItems } : {}),
      value: Number(data.value) || 0,
      currency: data.currency || "INR",
    },
    `purchase_${data.orderId}`
  );

  try {
    window.sessionStorage.setItem(dedupeKey, "1");
  } catch {
    // ignore storage errors
  }
}
