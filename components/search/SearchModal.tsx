"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { formatINR } from "@/lib/format";
import { resolveClientStore, type StoreKey } from "@/lib/utils/storeContext";
import { normalizeJewellerySegment, type JewellerySegmentSlug } from "@/lib/jewellery/segments";
import { pushWithBrandLogo } from "@/lib/utils/navigateWithLogo";
import type { SearchSuggestionItem } from "@/lib/search/suggestions";

type SuggestProductCard = {
  id: string;
  name: string;
  slug: string;
  brand: string | null;
  category: { name: string; slug: string; parent?: { name: string; slug: string } | null } | null;
  imageUrl: string;
  minPrice: number;
  inStock: boolean;
};

type SuggestCategoryItem = {
  id: string;
  name: string;
  slug: string;
};

const GARMENTS_TRENDING = [
  { label: "Silk Sarees", query: "Silk" },
  { label: "Ethnic Kurtis", query: "Kurti" },
  { label: "French Linen", query: "Linen" },
  { label: "Anarkali Sets", query: "Anarkali" },
  { label: "Menswear Shirts", query: "Shirt" },
  { label: "Festive Cotton", query: "Cotton" },
];

const JEWELLERY_TRENDING = [
  { label: "Bridal Chokers", query: "Choker" },
  { label: "Kundan Sets", query: "Kundan" },
  { label: "Pearl Earrings", query: "Pearl" },
  { label: "Jhumkas & Drops", query: "Jhumka" },
  { label: "Bangles & Kadas", query: "Bangle" },
  { label: "Solitaire Rings", query: "Ring" },
];

function HighlightWord({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark
            key={i}
            className="bg-fc-highlight/60 text-fc-text font-extrabold rounded px-0.5 not-italic"
          >
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

export default function SearchModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SearchSuggestionItem[]>([]);
  const [categories, setCategories] = useState<SuggestCategoryItem[]>([]);
  const [results, setResults] = useState<SuggestProductCard[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [activeStore, setActiveStore] = useState<StoreKey>(() =>
    resolveClientStore(pathname, searchParams)
  );
  const [activeSegment, setActiveSegment] = useState<JewellerySegmentSlug | null>(() =>
    normalizeJewellerySegment(searchParams?.get("segment"))
  );

  const isJewellery = activeStore === "jewellery";
  const trendingChips = isJewellery ? JEWELLERY_TRENDING : GARMENTS_TRENDING;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const sync = () => {
      const nextStore = resolveClientStore(pathname, searchParams);
      setActiveStore(nextStore);
      setActiveSegment(
        nextStore === "jewellery" ? normalizeJewellerySegment(searchParams?.get("segment")) : null
      );
    };
    sync();
    const handleStoreSwitched = (e: Event) => {
      const customEvent = e as CustomEvent<{ store?: StoreKey }>;
      if (customEvent.detail?.store) setActiveStore(customEvent.detail.store);
      else sync();
    };
    window.addEventListener("store-switched", handleStoreSwitched);
    return () => window.removeEventListener("store-switched", handleStoreSwitched);
  }, [pathname, searchParams, isOpen]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      document.body.style.overflow = "unset";
      setQuery("");
      setSuggestions([]);
      setResults([]);
      setActiveIndex(-1);
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        if (isOpen) onClose();
      } else if (e.key === "Escape" && isOpen) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const fetchSuggestionsAndProducts = useCallback(
    async (qText: string, storeKey: StoreKey, seg: JewellerySegmentSlug | null, signal: AbortSignal) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ store: storeKey });
        if (storeKey === "jewellery" && seg) params.set("segment", seg);
        if (qText.trim()) params.set("q", qText.trim());

        const res = await fetch(`/api/products/suggest?${params.toString()}`, { signal });
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data.suggestions || []);
          setCategories(data.categories || []);
          setResults(data.products || []);
          setActiveIndex(-1);
        }
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== "AbortError") {
          // ignore network hiccup
        }
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    const delay = query.trim() ? 110 : 0;
    const timer = setTimeout(() => {
      fetchSuggestionsAndProducts(query, activeStore, activeSegment, controller.signal);
    }, delay);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, activeStore, activeSegment, isOpen, fetchSuggestionsAndProducts]);

  function buildSearchUrl(qStr: string, categorySlug?: string) {
    const params = new URLSearchParams();
    if (isJewellery) {
      params.set("store", "jewellery");
      if (activeSegment) params.set("segment", activeSegment);
    }
    if (categorySlug) {
      params.set("category", categorySlug);
    } else if (qStr.trim()) {
      params.set("q", qStr.trim());
    }
    const qs = params.toString();
    return qs ? `/shop?${qs}` : "/shop";
  }

  function handleFullSearch(e?: React.FormEvent, overrideQuery?: string) {
    if (e) e.preventDefault();
    const finalQ = (overrideQuery ?? query).trim();
    if (!finalQ) return;
    pushWithBrandLogo(router, buildSearchUrl(finalQ), activeStore);
    onClose();
  }

  function handleSelectSuggestion(item: SearchSuggestionItem) {
    if (item.categorySlug) {
      pushWithBrandLogo(router, buildSearchUrl("", item.categorySlug), activeStore);
      onClose();
      return;
    }
    setQuery(item.text);
    inputRef.current?.focus();
  }

  function handleInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === "Enter" && activeIndex >= 0 && suggestions[activeIndex]) {
      e.preventDefault();
      const chosen = suggestions[activeIndex];
      if (chosen.categorySlug) {
        handleSelectSuggestion(chosen);
      } else {
        handleFullSearch(undefined, chosen.text);
      }
    }
  }

  if (!isOpen || !mounted) return null;

  const headerSurface = isJewellery
    ? activeSegment === "gold"
      ? "from-[#281E09] via-[#3D2C0C] to-[#1D1505] border-[#E5B83B]/40"
      : activeSegment === "silver"
      ? "from-[#16202E] via-[#223044] to-[#131C28] border-[#CBD5E1]/35"
      : activeSegment === "artificial"
      ? "from-[#3D1027] via-[#591839] to-[#2B0A1B] border-[#F472B6]/45"
      : "from-[#181D27] via-[#242A38] to-[#141820] border-[#D4B46A]/35"
    : "from-[#0E1626] via-[#17243D] to-[#0D1422] border-[#A45D3D]/35";

  const activeThemeClass = isJewellery
    ? `theme-jewellery${activeSegment ? ` theme-jewellery-${activeSegment}` : ""}`
    : "theme-garments";

  const modalContent = (
    <div
      className={`fixed inset-0 z-[999999] overflow-y-auto p-3 sm:p-6 lg:p-10 flex items-start justify-center ${activeThemeClass}`}
      role="dialog"
      aria-modal="true"
      aria-label="Global Store Search & Word Suggestions"
    >
      {/* Silk Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#090C12]/80 backdrop-blur-xl transition-opacity duration-300 animate-in fade-in"
      />

      {/* Editorial Split-Panel Luxury Search Atelier */}
      <div className="relative w-full max-w-4xl rounded-[28px] bg-fc-bg border border-fc-border shadow-[0_32px_100px_rgba(0,0,0,0.52)] overflow-hidden z-10 animate-in zoom-in-95 duration-200 mt-4 sm:mt-10">
        {/* Dark Architectural Header + Store Selector + Search Input */}
        <div className={`bg-gradient-to-r border-b px-5 sm:px-7 pt-4 pb-5 text-white ${headerSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-extrabold uppercase tracking-[0.26em] text-white/80">
                ✦ JYOMERA Search
              </span>
              {isJewellery && activeSegment && (
                <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-white/12 text-white border border-white/20">
                  {activeSegment} Collection
                </span>
              )}
            </div>

            {/* Respective Store Scope Switcher inside Search */}
            <div className="flex items-center gap-1.5">
              <div className="inline-flex rounded-full bg-black/30 p-0.5 border border-white/15">
                <button
                  type="button"
                  onClick={() => {
                    setActiveStore("garments");
                    setActiveSegment(null);
                  }}
                  className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    !isJewellery ? "bg-white text-[#111D32] shadow-xs" : "text-white/75 hover:text-white"
                  }`}
                >
                  Garments
                </button>
                <button
                  type="button"
                  onClick={() => setActiveStore("jewellery")}
                  className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    isJewellery ? "bg-white text-[#181B22] shadow-xs" : "text-white/75 hover:text-white"
                  }`}
                >
                  Jewellery
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors text-xs font-bold cursor-pointer ml-1"
                aria-label="Close search"
              >
                ✕
              </button>
            </div>
          </div>

          <form
            onSubmit={(e) => handleFullSearch(e)}
            className="relative flex items-center gap-3 pb-2 border-b border-white/25 focus-within:border-white transition-colors"
          >
            <span className="text-white/80 shrink-0 flex items-center justify-center">
              {loading ? (
                <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin inline-block" />
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
              )}
            </span>

            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder={
                isJewellery
                  ? "Type a word — choker, pearl, kundan, jhumka, ring…"
                  : "Type a word — silk saree, kurti, linen, anarkali, denim…"
              }
              className="flex-1 bg-transparent text-base sm:text-xl font-medium text-white placeholder:text-white/45 outline-none border-0 ring-0 shadow-none focus:outline-none focus:ring-0 p-0"
              autoComplete="off"
              spellCheck={false}
            />

            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
                className="px-2.5 py-1 rounded-full bg-white/12 hover:bg-white/22 text-[10px] font-bold uppercase tracking-wider text-white transition-colors cursor-pointer"
              >
                Clear
              </button>
            )}
          </form>
        </div>

        {/* Two-Column Editorial Studio Body */}
        <div className="grid grid-cols-1 md:grid-cols-12 max-h-[62vh] overflow-y-auto divide-y md:divide-y-0 md:divide-x divide-fc-border">
          {/* Left Rail: Word-Based Live Suggestions OR Trending & Categories */}
          <div className="md:col-span-5 p-4 sm:p-5 bg-fc-surface space-y-4">
            {query.trim() ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-fc-text-dim">
                    Word Suggestions
                  </span>
                  <span className="text-[10px] text-fc-accent font-semibold">
                    {isJewellery ? "Jewellery" : "Garments"}
                  </span>
                </div>

                {suggestions.length > 0 ? (
                  <ul className="space-y-1">
                    {suggestions.map((s, idx) => {
                      const isFocused = idx === activeIndex;
                      return (
                        <li key={`${s.kind}-${s.text}-${idx}`}>
                          <button
                            type="button"
                            onClick={() => handleSelectSuggestion(s)}
                            className={`w-full text-left px-3 py-2 rounded-xl flex items-center justify-between gap-2 transition-all cursor-pointer ${
                              isFocused
                                ? "bg-fc-primary text-fc-primary-fg shadow-xs"
                                : "hover:bg-fc-bg-subtle text-fc-text"
                            }`}
                          >
                            <div className="min-w-0 flex items-center gap-2">
                              <span className="text-xs opacity-60">↗</span>
                              <span className="text-xs font-semibold truncate">
                                <HighlightWord text={s.text} query={query} />
                              </span>
                            </div>
                            {s.subtitle && (
                              <span
                                className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${
                                  isFocused
                                    ? "bg-white/15 text-white"
                                    : "bg-fc-badge-bg text-fc-badge-fg"
                                }`}
                              >
                                {s.subtitle}
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  !loading && (
                    <p className="text-xs text-fc-text-dim py-2">
                      Press <kbd className="px-1.5 py-0.5 rounded border border-fc-border font-mono text-[10px]">↵</kbd> to search all {isJewellery ? "Jewellery" : "Garments"} for &ldquo;{query}&rdquo;.
                    </p>
                  )
                )}

                {categories.length > 0 && (
                  <div className="pt-3 border-t border-fc-border space-y-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-fc-text-dim block">
                      Matching Collections
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {categories.map((cat) => (
                        <Link
                          key={cat.id}
                          href={buildSearchUrl("", cat.slug)}
                          onClick={onClose}
                          className="px-3 py-1 rounded-full text-[11px] font-semibold bg-fc-badge-bg text-fc-badge-fg border border-fc-border hover:border-fc-accent transition-colors"
                        >
                          {cat.name} →
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-fc-text-dim block">
                    Popular in {isJewellery ? "Jewellery" : "Garments"}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {trendingChips.map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => {
                          setQuery(chip.query);
                          inputRef.current?.focus();
                        }}
                        className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-fc-bg border border-fc-border text-fc-text hover:border-fc-accent hover:bg-fc-bg-subtle transition-all cursor-pointer active:scale-95"
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>

                {categories.length > 0 && (
                  <div className="pt-3 border-t border-fc-border space-y-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-fc-text-dim block">
                      Explore Categories
                    </span>
                    <div className="grid grid-cols-1 gap-1">
                      {categories.map((cat) => (
                        <Link
                          key={cat.id}
                          href={buildSearchUrl("", cat.slug)}
                          onClick={onClose}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold text-fc-text hover:bg-fc-bg-subtle hover:text-fc-accent flex items-center justify-between transition-colors"
                        >
                          <span className="truncate">{cat.name}</span>
                          <span className="text-[11px] opacity-60">→</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Stage: Instant Live Matching Products / Discovery Spotlight */}
          <div className="md:col-span-7 p-4 sm:p-5 bg-fc-bg space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-fc-text-dim">
                {query.trim()
                  ? `Curated Matches (${results.length})`
                  : `Spotlight in ${isJewellery ? "Jewellery" : "Garments"}`}
              </span>
              {query.trim() && (
                <button
                  type="button"
                  onClick={() => handleFullSearch()}
                  className="text-[11px] font-bold text-fc-accent hover:underline cursor-pointer"
                >
                  View all results →
                </button>
              )}
            </div>

            {loading && results.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <span className="w-6 h-6 border-2 border-fc-accent border-t-transparent rounded-full animate-spin inline-block" />
                <p className="text-xs text-fc-text-dim">Searching {isJewellery ? "Jewellery" : "Garments"}…</p>
              </div>
            ) : results.length === 0 ? (
              <div className="py-10 text-center space-y-2.5 bg-fc-surface rounded-2xl border border-fc-border p-6">
                <h4 className="font-display font-bold text-sm text-fc-text">
                  No direct matches for &ldquo;{query}&rdquo;
                </h4>
                <p className="text-xs text-fc-text-dim max-w-xs mx-auto leading-relaxed">
                  {isJewellery
                    ? "Try a keyword like Pearl, Kundan, Choker, Jhumka, Bangle, or Ring."
                    : "Try a keyword like Saree, Silk, Kurti, Linen, Anarkali, or Shirt."}
                </p>
                <Link
                  href={isJewellery ? "/jewellery" : "/shop"}
                  onClick={onClose}
                  className="inline-block mt-1 px-5 py-2 rounded-full text-xs font-bold uppercase tracking-wider bg-fc-primary text-fc-primary-fg hover:opacity-90 transition-opacity"
                >
                  Browse Full Collection →
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {results.map((prod) => (
                  <Link
                    key={prod.id}
                    href={`/products/${prod.slug}${isJewellery ? `?store=jewellery${activeSegment ? `&segment=${activeSegment}` : ""}` : ""}`}
                    onClick={onClose}
                    className="group flex gap-3 p-2.5 rounded-2xl bg-fc-surface hover:bg-white border border-fc-border hover:border-fc-accent transition-all duration-200 shadow-2xs hover:shadow-md"
                  >
                    <div className="relative h-20 w-16 shrink-0 rounded-xl overflow-hidden bg-fc-bg-subtle border border-fc-border">
                      {prod.imageUrl ? (
                        <Image
                          src={prod.imageUrl}
                          alt={prod.name}
                          fill
                          sizes="64px"
                          className="object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center text-[10px] text-fc-text-dim">
                          {isJewellery ? "Jewellery" : "Garment"}
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div className="space-y-0.5">
                        <span className="text-[9px] uppercase tracking-wider font-extrabold text-fc-accent block truncate">
                          {prod.category?.name || (isJewellery ? "Fine Jewellery" : "Apparel")}
                        </span>
                        <h5 className="text-xs font-bold text-fc-text group-hover:text-fc-accent transition-colors line-clamp-2 leading-snug">
                          <HighlightWord text={prod.name} query={query} />
                        </h5>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="font-mono text-xs font-black text-fc-text">
                          {formatINR(prod.minPrice)}
                        </span>
                        <span
                          className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                            prod.inStock ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-600"
                          }`}
                        >
                          {prod.inStock ? "In Stock" : "Sold Out"}
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer Hints & Direct Store Catalog CTA */}
        <div className="px-5 sm:px-7 py-3 border-t border-fc-border bg-fc-surface flex flex-wrap items-center justify-between gap-2 text-xs text-fc-text-dim">
          <div className="flex items-center gap-3">
            <span className="hidden sm:flex items-center gap-1">
              <kbd className="font-mono bg-fc-bg border border-fc-border px-1.5 py-0.5 rounded text-[10px] font-bold">↑↓</kbd>
              <span>navigate</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="font-mono bg-fc-bg border border-fc-border px-1.5 py-0.5 rounded text-[10px] font-bold">↵</kbd>
              <span>search</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="font-mono bg-fc-bg border border-fc-border px-1.5 py-0.5 rounded text-[10px] font-bold">ESC</kbd>
              <span>close</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              if (query.trim()) {
                handleFullSearch();
              } else {
                pushWithBrandLogo(router, buildSearchUrl(""), activeStore);
                onClose();
              }
            }}
            className="font-bold text-fc-text hover:text-fc-accent transition-colors cursor-pointer"
          >
            {isJewellery ? "Explore Full Jewellery Collection →" : "Explore Full Garments Collection →"}
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
