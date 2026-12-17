"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { formatINR, discountPercent } from "@/lib/format";
import { normalizeImageUrl } from "@/lib/utils/imageUrl";

export type BuyNowVariant = {
  id: string;
  colour: string;
  size: string;
  price: number | string;
  compareAtPrice?: number | string | null;
  stockQuantity: number;
};

export type BuyNowProductInfo = {
  id: string;
  name: string;
  slug: string;
  brand?: string | null;
  images: { imageUrl: string; altText?: string | null }[];
  variants: BuyNowVariant[];
};

export default function BuyNowSizeModal({
  isOpen,
  product,
  initialColour,
  initialSize,
  initialQuantity = 1,
  confirmLabel = "Continue to Delivery Address →",
  loading = false,
  onClose,
  onConfirm,
  onOpenSizeGuide,
}: {
  isOpen: boolean;
  product: BuyNowProductInfo | null;
  initialColour?: string;
  initialSize?: string;
  initialQuantity?: number;
  confirmLabel?: string;
  loading?: boolean;
  onClose: () => void;
  onConfirm: (variant: BuyNowVariant, quantity: number) => void;
  onOpenSizeGuide?: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const colours = useMemo(
    () => (product ? Array.from(new Set(product.variants.map((v) => v.colour))) : []),
    [product]
  );

  const [colour, setColour] = useState(initialColour || colours[0] || "");
  const [size, setSize] = useState(initialSize || "");
  const [quantity, setQuantity] = useState(initialQuantity);

  // Sync defaults whenever modal opens or initial selection changes
  useEffect(() => {
    if (!isOpen || !product) return;
    const defaultColour =
      initialColour && colours.includes(initialColour) ? initialColour : colours[0] || "";
    setColour(defaultColour);

    const matchingSizes = product.variants.filter((v) => v.colour === defaultColour);
    const hasInitialSize = matchingSizes.some(
      (v) => v.size === initialSize && v.stockQuantity > 0
    );
    const defaultSize = hasInitialSize
      ? initialSize!
      : matchingSizes.find((v) => v.stockQuantity > 0)?.size || matchingSizes[0]?.size || "";
    setSize(defaultSize);
    setQuantity(Math.max(1, initialQuantity));
  }, [isOpen, product, initialColour, initialSize, initialQuantity, colours]);

  // Open / close native <dialog> via showModal() for top-layer accessibility & Esc support
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Light-dismiss fallback for browsers lacking <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  if (!product) return null;

  const sizesForColour = product.variants.filter((v) => v.colour === colour);
  const selectedVariant =
    product.variants.find((v) => v.colour === colour && v.size === size) || null;
  const price = Number(selectedVariant?.price ?? product.variants[0]?.price ?? 0);
  const compareAt = selectedVariant?.compareAtPrice
    ? Number(selectedVariant.compareAtPrice)
    : null;
  const pct = discountPercent(price, compareAt);
  const thumbUrl = product.images[0]?.imageUrl
    ? normalizeImageUrl(product.images[0].imageUrl)
    : "/fashion-cart-logo-transparent.svg";

  function handleColourSelect(newColour: string) {
    if (!product) return;
    setColour(newColour);
    const nextSizes = product.variants.filter((v) => v.colour === newColour);
    const firstAvailable =
      nextSizes.find((v) => v.stockQuantity > 0)?.size || nextSizes[0]?.size || "";
    setSize(firstAvailable);
    setQuantity(1);
  }

  function handleContinue() {
    if (!selectedVariant || selectedVariant.stockQuantity <= 0) return;
    onConfirm(selectedVariant, quantity);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="buy-now-size-title"
      closedby="any"
      onClose={() => {
        if (dialogRef.current) {
          dialogRef.current.returnValue = "";
        }
        onClose();
      }}
      className="fc-modal-dialog w-full max-w-md rounded-3xl border border-fc-border bg-white p-0 text-fc-text shadow-2xl overflow-y-auto"
    >
      <div className="p-5 sm:p-6 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-fc-border pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-xl border border-fc-border bg-fc-bg">
              <Image src={thumbUrl} alt={product.name} fill sizes="56px" className="object-cover" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-fc-accent">
                Step 1 · Select Size &amp; Quantity
              </span>
              <h1
                id="buy-now-size-title"
                className="font-display text-base font-bold text-fc-text truncate"
              >
                {product.name}
              </h1>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-lg font-black text-fc-text">
                  {formatINR(price * quantity)}
                </span>
                {compareAt && compareAt > price && (
                  <span className="font-mono text-xs text-fc-text-dim line-through">
                    {formatINR(compareAt * quantity)}
                  </span>
                )}
                {pct && (
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-fc-badge-bg text-fc-badge-fg border border-fc-accent/40">
                    {pct}% OFF
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close size selector"
            className="h-8 w-8 shrink-0 rounded-full bg-fc-bg border border-fc-border hover:bg-fc-primary hover:text-white flex items-center justify-center text-xs font-bold transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Colour Selector (shown when product has variants) */}
        {colours.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-fc-text-dim">
              Colour / Finish: <span className="text-fc-text">{colour}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {colours.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => handleColourSelect(c)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    c === colour
                      ? "border-fc-primary bg-fc-primary text-white shadow-xs"
                      : "border-fc-border bg-white text-fc-text hover:border-fc-accent"
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      c === colour ? "bg-fc-accent" : "bg-fc-accent/60"
                    }`}
                  />
                  <span>{c}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Size Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-fc-text-dim">
              Choose Size: <span className="text-fc-text">{size || "Select"}</span>
            </p>
            {onOpenSizeGuide && (
              <button
                type="button"
                onClick={() => {
                  dialogRef.current?.close();
                  onOpenSizeGuide();
                }}
                className="text-xs font-bold text-fc-accent hover:underline cursor-pointer"
              >
                📏 Size Chart
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {sizesForColour.map((v) => {
              const isSelected = v.size === size;
              const isOut = v.stockQuantity <= 0;
              return (
                <button
                  key={v.id}
                  type="button"
                  disabled={isOut}
                  autoFocus={isSelected}
                  onClick={() => {
                    setSize(v.size);
                    setQuantity((q) => Math.min(Math.max(1, q), v.stockQuantity));
                  }}
                  className={`min-w-12 rounded-xl border px-4 py-2.5 text-xs font-bold transition-all disabled:opacity-35 disabled:line-through cursor-pointer ${
                    isSelected
                      ? "border-fc-primary bg-fc-primary text-white shadow-sm ring-2 ring-fc-accent/40"
                      : "border-fc-border bg-fc-bg text-fc-text hover:border-fc-accent"
                  }`}
                >
                  {v.size}
                </button>
              );
            })}
          </div>

          {selectedVariant && (
            <p className="text-[11px] font-semibold">
              {selectedVariant.stockQuantity > 0 ? (
                <span className="text-emerald-700">
                  ✓ In Stock ({selectedVariant.stockQuantity} left) · Ready to dispatch
                </span>
              ) : (
                <span className="text-rose-600">✕ This size is currently out of stock</span>
              )}
            </p>
          )}
        </div>

        {/* Quantity Selector */}
        <div className="flex items-center justify-between rounded-2xl border border-fc-border bg-fc-bg px-4 py-3">
          <span className="text-xs font-bold uppercase tracking-wider text-fc-text-dim">
            Quantity
          </span>
          <div className="flex items-center border border-fc-border rounded-xl overflow-hidden bg-white">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="px-3.5 py-1.5 text-sm font-bold hover:bg-fc-bg cursor-pointer"
            >
              −
            </button>
            <span className="w-9 text-center text-xs font-bold">{quantity}</span>
            <button
              type="button"
              onClick={() =>
                setQuantity((q) => Math.min(selectedVariant?.stockQuantity || 1, q + 1))
              }
              className="px-3.5 py-1.5 text-sm font-bold hover:bg-fc-bg cursor-pointer"
            >
              +
            </button>
          </div>
        </div>

        {/* Confirm CTA */}
        <div className="space-y-2 pt-1">
          <button
            type="button"
            disabled={!selectedVariant || selectedVariant.stockQuantity <= 0 || loading}
            onClick={handleContinue}
            className="w-full py-3.5 rounded-full font-bold text-xs uppercase tracking-wider bg-fc-primary hover:bg-fc-accent text-white shadow-lg transition-all disabled:opacity-40 cursor-pointer flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <span className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                <span>Proceeding…</span>
              </>
            ) : (
              <span>{confirmLabel}</span>
            )}
          </button>
          <p className="text-center text-[10px] text-fc-text-dim">
            Next: Choose or add your delivery address before payment
          </p>
        </div>
      </div>
    </dialog>
  );
}
