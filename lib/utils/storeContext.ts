export type StoreKey = "garments" | "jewellery";

/**
 * Resolves the active store consistently across Header, ThemeWrapper, SearchModal, CartDrawer, and StoreSwitcherPill.
 */
export function resolveClientStore(
  pathname: string,
  searchParams?: { get(key: string): string | null } | null
): StoreKey {
  const storeParam = searchParams?.get("store") ?? null;
  if (storeParam === "jewellery") return "jewellery";
  if (storeParam === "garments") return "garments";

  if (pathname.startsWith("/jewellery")) return "jewellery";
  if (pathname.startsWith("/garments")) return "garments";

  // Catalog pages without an explicit ?store= parameter match their Server Component default ("garments")
  if (pathname === "/shop" || pathname === "/categories") {
    return "garments";
  }

  if (typeof document !== "undefined") {
    if (pathname.startsWith("/products")) {
      const prodStore =
        document.querySelector("main [data-product-store]")?.getAttribute("data-product-store") ??
        document.querySelector("[data-product-store]")?.getAttribute("data-product-store");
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
    if (cookieMatch?.[1] === "jewellery") return "jewellery";
    if (cookieMatch?.[1] === "garments") return "garments";

    const saved = sessionStorage.getItem("fc_active_store");
    if (saved === "jewellery") return "jewellery";
    if (saved === "garments") return "garments";
  }

  return "garments";
}

/**
 * Persists the selected store to cookie + sessionStorage and notifies all mounted storefront listeners.
 */
export function persistAndBroadcastStore(target: StoreKey) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem("fc_active_store", target);
  document.cookie = `fc_store=${target}; path=/; max-age=31536000; SameSite=Lax`;
  window.dispatchEvent(new CustomEvent("store-switched", { detail: { store: target } }));
  window.dispatchEvent(new CustomEvent("cart-updated"));
}

const IN_PLACE_ROUTES = [
  "/about",
  "/contact",
  "/shipping-policy",
  "/return-policy",
  "/privacy-policy",
  "/terms",
  "/account",
  "/account/wishlist",
  "/account/addresses",
  "/account/profile",
];

/**
 * Computes the smoothest destination URL when switching between stores from any route.
 * Returns null if the current route supports instant in-place switching without navigation.
 */
export function getStoreSwitchDestination(
  target: StoreKey,
  pathname: string,
  searchParams?: URLSearchParams | { get(key: string): string | null; toString(): string } | null
): { href: string; replace?: boolean } | null {
  // Entering Jewellery from Garments routes through the 3D Segment Selection Gateway (/jewellery)
  if (
    target === "jewellery" &&
    (pathname === "/shop" || pathname === "/categories" || pathname === "/garments" || pathname === "/")
  ) {
    return { href: "/jewellery" };
  }

  if (pathname === "/shop") {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : "");
    params.set("store", target);
    params.delete("category");
    params.delete("subcategory");
    params.delete("segment");
    params.delete("colour");
    params.delete("size");
    params.delete("page");
    return { href: `/shop?${params.toString()}` };
  }

  if (pathname === "/categories") {
    return { href: target === "jewellery" ? "/jewellery" : "/categories" };
  }

  if (pathname === "/cart") {
    return { href: `/cart?store=${target}`, replace: true };
  }

  if (pathname === "/checkout") {
    if (searchParams?.get("direct") === "true") {
      return { href: target === "jewellery" ? "/jewellery" : "/garments" };
    }
    return { href: `/checkout?store=${target}`, replace: true };
  }

  if (IN_PLACE_ROUTES.includes(pathname)) {
    if (searchParams?.get("store")) {
      const params = new URLSearchParams(searchParams.toString());
      params.set("store", target);
      return { href: `${pathname}?${params.toString()}`, replace: true };
    }
    return null;
  }

  return { href: target === "jewellery" ? "/jewellery" : "/garments" };
}
