"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { formatINR } from "@/lib/format";
import { useToast } from "@/components/providers/ToastProvider";
import { normalizeImageUrl } from "@/lib/utils/imageUrl";

export interface ShareProductButtonProps {
  slug: string;
  name: string;
  price?: number;
  compareAtPrice?: number | null;
  imageUrl?: string | null;
  store?: "garments" | "jewellery";
  variant?: "icon" | "pill" | "bar";
  className?: string;
}

export default function ShareProductButton({
  slug,
  name,
  price,
  compareAtPrice,
  imageUrl,
  store,
  variant = "icon",
  className = "",
}: ShareProductButtonProps) {
  const { success } = useToast();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  function resolveStore(): "garments" | "jewellery" {
    if (store === "jewellery" || store === "garments") return store;
    if (typeof window !== "undefined") {
      if (
        window.location.pathname.startsWith("/jewellery") ||
        window.location.search.includes("store=jewellery")
      ) {
        return "jewellery";
      }
    }
    return "garments";
  }

  function getShareUrl(): string {
    const resolvedStore = resolveStore();
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://jyomera.vercel.app";
    return `${origin}/products/${slug}${resolvedStore === "jewellery" ? "?store=jewellery" : ""}`;
  }

  function getShareMessage(url: string): string {
    const priceLabel = price && price > 0 ? ` (${formatINR(price)})` : "";
    const discountNote =
      compareAtPrice && price && compareAtPrice > price
        ? ` — ${Math.round(((compareAtPrice - price) / compareAtPrice) * 100)}% OFF`
        : "";
    return `Check out "${name}" on JYOMERA${priceLabel}${discountNote}. Order directly here: ${url}`;
  }

  async function handleCopy() {
    const url = getShareUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      success("Link Copied!", "Anyone with this link can view & purchase this item.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this product link:", url);
    }
  }

  async function handleTrigger(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();

    const url = getShareUrl();
    const isCoarsePointer =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(pointer: coarse)").matches;

    if (isCoarsePointer && typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `${name} | JYOMERA`,
          text: getShareMessage(url),
          url,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }

    setOpen(true);
  }

  function shareWhatsApp() {
    const url = getShareUrl();
    const text = encodeURIComponent(getShareMessage(url));
    window.open(`https://api.whatsapp.com/send?text=${text}`, "_blank", "noopener,noreferrer");
  }

  function shareTelegram() {
    const url = getShareUrl();
    const priceLabel = price && price > 0 ? ` (${formatINR(price)})` : "";
    const text = encodeURIComponent(`Check out "${name}" on JYOMERA${priceLabel}`);
    window.open(
      `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${text}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  function shareTwitter() {
    const url = getShareUrl();
    const priceLabel = price && price > 0 ? ` (${formatINR(price)})` : "";
    const text = encodeURIComponent(`Found this on JYOMERA: ${name}${priceLabel}`);
    window.open(
      `https://twitter.com/intent/tweet?text=${text}&url=${encodeURIComponent(url)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  function shareFacebook() {
    const url = getShareUrl();
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  function shareEmail() {
    const url = getShareUrl();
    const subject = encodeURIComponent(`Look at ${name} on JYOMERA`);
    const body = encodeURIComponent(getShareMessage(url));
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  }

  async function triggerSystemShare() {
    const url = getShareUrl();
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `${name} | JYOMERA`,
          text: getShareMessage(url),
          url,
        });
      } catch {
        // ignore cancel
      }
    }
  }

  const normalizedThumb = normalizeImageUrl(imageUrl);
  const canSystemShare =
    mounted && typeof navigator !== "undefined" && typeof navigator.share === "function";

  const modal =
    open && mounted
      ? createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setOpen(false);
            }}
          >
            <div
              className="w-full max-w-md rounded-3xl border border-[#E7DFD5] bg-white p-6 shadow-2xl space-y-5 text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#9A7732]">
                    ✦ Share Product
                  </span>
                  <h3 className="font-display text-lg font-bold text-[#141416] mt-0.5">
                    Send to Friends &amp; Family
                  </h3>
                  <p className="text-xs text-[#6E778A]">
                    Anyone opening this link can view &amp; purchase directly.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="h-8 w-8 rounded-full border border-[#E7DFD5] text-xs font-bold text-[#6E778A] hover:text-[#141416] flex items-center justify-center cursor-pointer"
                  aria-label="Close share window"
                >
                  ✕
                </button>
              </div>

              {/* Product Preview Card */}
              <div className="flex items-center gap-3 p-3 rounded-2xl border border-[#E7DFD5] bg-[#FAF8F5]">
                {normalizedThumb ? (
                  <div className="relative h-14 w-12 rounded-xl overflow-hidden border border-[#E7DFD5] bg-white shrink-0">
                    <Image
                      src={normalizedThumb}
                      alt={name}
                      fill
                      sizes="48px"
                      className="object-cover"
                    />
                  </div>
                ) : (
                  <div className="h-14 w-12 rounded-xl border border-[#E7DFD5] bg-white flex items-center justify-center text-lg shrink-0">
                    🛍️
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#141416] line-clamp-2 leading-snug">
                    {name}
                  </p>
                  {price && price > 0 ? (
                    <p className="text-xs font-mono font-extrabold text-[#0F3D3E] mt-0.5">
                      {formatINR(price)}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Share Channels */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <button
                  type="button"
                  onClick={shareWhatsApp}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#25D366]/12 border border-[#25D366]/35 text-[#0F5132] font-bold hover:bg-[#25D366] hover:text-white transition-all cursor-pointer"
                >
                  <WhatsAppIcon />
                  <span>WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#141416] text-white font-bold hover:bg-[#2B2E36] transition-all cursor-pointer"
                >
                  <CopyIcon />
                  <span>{copied ? "Copied ✓" : "Copy Link"}</span>
                </button>

                <button
                  type="button"
                  onClick={shareTelegram}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 font-semibold hover:bg-sky-100 transition-all cursor-pointer"
                >
                  <TelegramIcon />
                  <span>Telegram</span>
                </button>

                <button
                  type="button"
                  onClick={shareEmail}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-semibold hover:bg-amber-100 transition-all cursor-pointer"
                >
                  <span>✉️</span>
                  <span>Email</span>
                </button>

                <button
                  type="button"
                  onClick={shareFacebook}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 font-semibold hover:bg-blue-100 transition-all cursor-pointer"
                >
                  <FacebookIcon />
                  <span>Facebook</span>
                </button>

                <button
                  type="button"
                  onClick={shareTwitter}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-100 border border-slate-200 text-slate-900 font-semibold hover:bg-slate-200 transition-all cursor-pointer"
                >
                  <XIcon />
                  <span>Share on X</span>
                </button>
              </div>

              {canSystemShare && (
                <button
                  type="button"
                  onClick={triggerSystemShare}
                  className="w-full py-2.5 rounded-xl border border-[#E7DFD5] text-xs font-bold text-[#141416] hover:bg-[#FAF8F5] transition-colors cursor-pointer"
                >
                  More Device Share Apps ↗
                </button>
              )}
            </div>
          </div>,
          document.body
        )
      : null;

  if (variant === "bar") {
    return (
      <>
        <div
          className={`pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs ${className}`}
        >
          <span className="font-bold text-slate-700 flex items-center gap-1.5">
            <ShareIcon />
            <span>Share with Friends to Order:</span>
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={shareWhatsApp}
              className="px-2.5 py-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors flex items-center gap-1 font-bold text-[11px] cursor-pointer"
              title="Share on WhatsApp"
              aria-label="Share on WhatsApp"
            >
              <WhatsAppIcon />
              <span className="hidden sm:inline">WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={shareTelegram}
              className="p-2 rounded-lg bg-sky-50 text-sky-600 hover:bg-sky-100 transition-colors cursor-pointer"
              title="Share on Telegram"
              aria-label="Share on Telegram"
            >
              <TelegramIcon />
            </button>
            <button
              type="button"
              onClick={shareTwitter}
              className="p-2 rounded-lg bg-slate-100 text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer"
              title="Share on X"
              aria-label="Share on X"
            >
              <XIcon />
            </button>
            <button
              type="button"
              onClick={shareFacebook}
              className="p-2 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer"
              title="Share on Facebook"
              aria-label="Share on Facebook"
            >
              <FacebookIcon />
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-[11px] transition-colors flex items-center gap-1 shadow-xs cursor-pointer"
              title="Copy Direct Link"
            >
              <CopyIcon />
              <span>{copied ? "Copied ✓" : "Copy Link"}</span>
            </button>
            {canSystemShare && (
              <button
                type="button"
                onClick={triggerSystemShare}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-[11px] transition-colors flex items-center gap-1 shadow-xs cursor-pointer"
                title="Share via Device Apps"
              >
                <ShareIcon />
                <span>Share</span>
              </button>
            )}
          </div>
        </div>
        {modal}
      </>
    );
  }

  if (variant === "pill") {
    return (
      <>
        <button
          type="button"
          onClick={handleTrigger}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-fc-border bg-white/95 hover:border-fc-primary text-xs font-bold text-fc-text shadow-2xs transition-colors cursor-pointer active:scale-95 ${className}`}
          aria-label={`Share ${name}`}
          title="Share this product"
        >
          <ShareIcon />
          <span>Share</span>
        </button>
        {modal}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleTrigger}
        className={`h-8 w-8 rounded-full border border-fc-border bg-white/90 text-fc-text-dim hover:text-fc-primary hover:scale-105 flex items-center justify-center backdrop-blur-md transition-all shadow-2xs cursor-pointer active:scale-90 ${className}`}
        aria-label={`Share ${name}`}
        title="Share product with friends"
      >
        <ShareIcon />
      </button>
      {modal}
    </>
  );
}

function ShareIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2m.01 1.67c2.2 0 4.26.86 5.82 2.42a8.23 8.23 0 0 1 2.41 5.83c0 4.54-3.7 8.24-8.24 8.24-1.45 0-2.87-.38-4.12-1.1l-.3-.17-3.12.82.83-3.04-.2-.31a8.19 8.19 0 0 1-1.26-4.44c0-4.54 3.7-8.24 8.24-8.24m4.52 11.66c-.25-.13-1.47-.72-1.7-.81-.23-.08-.39-.13-.56.13-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.13-1.06-.39-2.02-1.25-.75-.67-1.26-1.5-1.4-1.75-.15-.25-.02-.39.11-.51.11-.11.25-.29.37-.44.13-.14.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.13-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.47c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1 0 1.24.9 2.44 1.03 2.61.13.17 1.78 2.72 4.31 3.81.6.26 1.07.42 1.44.54.6.19 1.15.16 1.58.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.15-1.18-.06-.11-.22-.18-.47-.3" />
    </svg>
  );
}

function TelegramIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69.01-.03.01-.14-.07-.19-.08-.05-.19-.02-.27 0-.12.03-1.99 1.27-5.62 3.72-.53.36-1.01.54-1.44.53-.47-.01-1.38-.27-2.06-.49-.83-.27-1.49-.42-1.43-.88.03-.24.37-.49 1.02-.75 3.99-1.74 6.66-2.88 8.01-3.44 3.81-1.58 4.6-1.86 5.12-1.87.11 0 .37.03.54.17.14.12.18.28.2.45-.01.07-.01.19-.04.37z" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}
