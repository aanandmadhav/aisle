"use client";

import { useEffect, useMemo, useState } from "react";
import type { ProductVariant, StoreTemplate } from "@/types";
import { formatMoney, useShop } from "@/state/useShop";
import { shelfImageUrl } from "@/three/textures";
import { queuePick } from "@/three/cartState";

/**
 * Product details, docked beside the garment rather than thrown over it.
 *
 * The camera has already moved to frame the real shirt on the other half of
 * the screen, so this panel never covers what you came to look at. On a phone
 * it becomes a bottom sheet and the camera lifts the garment above it.
 */
export function ProductPanel({ template }: { template: StoreTemplate }) {
  const product = useShop((s) => s.selected);
  const select = useShop((s) => s.select);
  const add = useShop((s) => s.add);
  const [qty, setQty] = useState(1);
  const [size, setSize] = useState<ProductVariant | undefined>(undefined);

  const sizes = useMemo(
    () =>
      (product?.variants ?? []).filter(
        (v) => v.title && v.title !== "Default Title"
      ),
    [product]
  );

  useEffect(() => {
    setQty(1);
    setSize(sizes.find((v) => v.available) ?? sizes[0]);
  }, [product?.id, sizes]);

  useEffect(() => {
    if (!product) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") select(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [product, select]);

  if (!product) return null;

  const accent = template.palette.accent;
  const cool = template.palette.neonB ?? accent;
  const onOffer = product.compareAtPrice && product.compareAtPrice > product.price;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-40 flex items-end justify-center sm:items-stretch sm:justify-end"
      role="dialog"
      aria-label={product.title}
    >
      <aside
        className="pointer-events-auto flex max-h-[62vh] w-full flex-col overflow-hidden rounded-t-3xl border-t sm:m-4 sm:max-h-none sm:w-[min(27rem,42vw)] sm:rounded-2xl sm:border"
        style={{
          background: "rgba(9,11,16,0.9)",
          borderColor: "rgba(255,255,255,0.12)",
          backdropFilter: "blur(14px)",
          boxShadow: "0 24px 70px rgba(0,0,0,0.55)",
        }}
      >
        <div className="flex-1 overflow-y-auto">
          {product.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={shelfImageUrl(product.image, 900)}
              alt={product.title}
              className="h-44 w-full object-cover sm:h-64"
            />
          )}

          <div className="flex flex-col gap-3 p-5">
            <div className="flex items-center gap-2">
              <span
                className="font-mono text-[10px] font-bold uppercase tracking-[0.18em]"
                style={{ color: cool }}
              >
                {product.collection}
              </span>
              {product.available === false && (
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/35">
                  Sold out
                </span>
              )}
            </div>

            <h2 className="text-[20px] font-semibold leading-tight tracking-tight text-white">
              {product.title}
            </h2>

            <p className="flex items-baseline gap-2.5">
              <span className="text-[19px] font-semibold tabular-nums text-white">
                {formatMoney(size?.price ?? product.price, product.currency)}
              </span>
              {onOffer && (
                <span className="text-[13px] tabular-nums text-white/35 line-through">
                  {formatMoney(product.compareAtPrice!, product.currency)}
                </span>
              )}
            </p>

            {sizes.length > 0 && (
              <div className="mt-1 flex flex-col gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-white/40">
                  Size
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {sizes.map((variant) => {
                    const active = size?.id === variant.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        disabled={!variant.available}
                        onClick={() => setSize(variant)}
                        className="min-w-11 rounded-lg border px-3 py-2 font-mono text-[12px] font-bold uppercase transition-colors disabled:opacity-30"
                        style={{
                          borderColor: active ? accent : "rgba(255,255,255,0.16)",
                          background: active ? `${accent}30` : "transparent",
                          color: active ? "#fff" : "rgba(255,255,255,0.66)",
                        }}
                      >
                        {variant.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <p className="mt-1 text-[13px] leading-relaxed text-white/55">
              {product.description}
            </p>
          </div>
        </div>

        <div
          className="flex items-center gap-2.5 border-t p-4"
          style={{ borderColor: "rgba(255,255,255,0.1)" }}
        >
          <div
            className="flex items-center rounded-xl border"
            style={{ borderColor: "rgba(255,255,255,0.16)" }}
          >
            <Step label="Fewer" glyph="−" onClick={() => setQty((q) => Math.max(1, q - 1))} />
            <span className="w-7 text-center font-mono text-[13px] font-semibold tabular-nums text-white">
              {qty}
            </span>
            <Step label="More" glyph="+" onClick={() => setQty((q) => Math.min(20, q + 1))} />
          </div>

          <button
            type="button"
            onClick={() => {
              add(product, qty, size);
              queuePick(product, qty);
              select(null);
            }}
            className="flex-1 rounded-xl px-4 py-3 text-sm font-semibold text-white transition-transform active:scale-[0.98]"
            style={{ background: accent }}
          >
            Add to cart
          </button>

          <button
            type="button"
            onClick={() => select(null)}
            className="rounded-xl border px-4 py-3 text-sm font-semibold text-white/70"
            style={{ borderColor: "rgba(255,255,255,0.16)" }}
          >
            Back
          </button>
        </div>
      </aside>
    </div>
  );
}

function Step({
  label,
  glyph,
  onClick,
}: {
  label: string;
  glyph: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="px-3 py-2.5 text-base leading-none text-white/60 hover:text-white"
    >
      {glyph}
    </button>
  );
}
