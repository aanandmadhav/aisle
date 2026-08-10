"use client";

import { useEffect, useState } from "react";
import type { Product, StoreTemplate } from "@/types";
import { formatMoney, useShop } from "@/state/useShop";
import { shelfImageUrl } from "@/three/textures";
import { queuePick } from "@/three/cartState";

export function ProductPanel({ template }: { template: StoreTemplate }) {
  const product = useShop((s) => s.selected);
  const select = useShop((s) => s.select);
  const add = useShop((s) => s.add);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setQty(1);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") select(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [product, select]);

  if (!product) return null;

  return (
    <div className="absolute inset-0 z-40 flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label="Close product"
        onClick={() => select(null)}
        className="absolute inset-0 cursor-default bg-neutral-900/35 backdrop-blur-[2px]"
      />

      <div className="relative m-3 w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-[0_24px_70px_rgba(0,0,0,0.28)] sm:m-0">
        <div className="flex gap-4 p-4 sm:p-5">
          <Facing product={product} />

          <div className="min-w-0 flex-1">
            <p
              className="text-[10px] font-bold uppercase tracking-[0.14em]"
              style={{ color: template.palette.accent }}
            >
              {product.collection}
            </p>
            <h2 className="mt-1 text-[19px] font-semibold leading-tight tracking-tight text-neutral-900">
              {product.title}
            </h2>
            <p className="mt-1.5 text-[17px] font-semibold tabular-nums text-neutral-900">
              {formatMoney(product.price, product.currency)}
            </p>
            <p className="mt-2.5 text-[13px] leading-relaxed text-neutral-600">
              {product.description}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 border-t border-neutral-150 bg-neutral-50 p-4 sm:p-5">
          <div className="flex items-center rounded-xl border border-neutral-200 bg-white">
            <Step label="−" onClick={() => setQty((q) => Math.max(1, q - 1))} />
            <span className="w-8 text-center text-sm font-semibold tabular-nums text-neutral-900">
              {qty}
            </span>
            <Step label="+" onClick={() => setQty((q) => Math.min(99, q + 1))} />
          </div>

          <button
            type="button"
            onClick={() => {
              add(product, qty);
              queuePick(product, qty);
              select(null);
            }}
            className="flex-1 rounded-xl px-4 py-3 text-sm font-semibold text-white transition-transform active:scale-[0.98]"
            style={{ background: template.palette.accent }}
          >
            Add to cart
          </button>

          <button
            type="button"
            onClick={() => select(null)}
            className="rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm font-semibold text-neutral-700"
          >
            Back
          </button>
        </div>
      </div>
    </div>
  );
}

/** The same facing the shopper just tapped, at readable size. */
function Facing({ product }: { product: Product }) {
  if (product.image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={shelfImageUrl(product.image, 640)}
        alt={product.title}
        className="h-[136px] w-[78px] shrink-0 rounded-lg object-cover"
      />
    );
  }
  return (
    <div
      className="flex h-[136px] w-[78px] shrink-0 flex-col items-center justify-center rounded-lg px-2 text-center"
      style={{
        background: product.labelColor ?? "#4a3529",
        color: product.labelInk ?? "#f6efe6",
        boxShadow: "inset 0 0 0 1.5px rgba(255,255,255,0.22)",
      }}
    >
      <span className="text-[11px] font-bold uppercase leading-tight tracking-wide">
        {product.title}
      </span>
      {product.labelNote && (
        <span className="mt-1.5 text-[8px] font-semibold uppercase tracking-[0.12em] opacity-80">
          {product.labelNote}
        </span>
      )}
    </div>
  );
}

function Step({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="px-3 py-2.5 text-base font-semibold leading-none text-neutral-600"
    >
      {label}
    </button>
  );
}
