"use client";

import { useEffect, useState } from "react";
import type { StoreData, StoreTemplate } from "@/types";
import { cartCount, useShop } from "@/state/useShop";
import { pointer } from "@/three/input";

export function Hud({
  store,
  template,
}: {
  store: StoreData;
  template: StoreTemplate;
}) {
  const cart = useShop((s) => s.cart);
  const mode = useShop((s) => s.mode);
  const setMode = useShop((s) => s.setMode);
  const setCartOpen = useShop((s) => s.setCartOpen);
  const hasMoved = useShop((s) => s.hasMoved);
  const count = cartCount(cart);

  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-4 p-4 sm:p-6">
        <div className="pointer-events-auto rounded-2xl bg-white/78 px-4 py-3 shadow-[0_8px_30px_rgba(0,0,0,0.10)] backdrop-blur-md">
          <p className="text-[15px] font-semibold tracking-tight text-neutral-900">
            {store.name}
          </p>
          {store.tagline && (
            <p className="mt-0.5 hidden max-w-[15rem] text-[11px] leading-snug text-neutral-500 sm:block">
              {store.tagline}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="pointer-events-auto flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-[0_8px_30px_rgba(0,0,0,0.18)] transition-transform active:scale-95"
          style={{ background: template.palette.accent }}
        >
          <CartIcon />
          <span className="tabular-nums">{count}</span>
        </button>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-3 p-4 sm:p-6">
        {!hasMoved && (
          <p className="rounded-full bg-neutral-900/78 px-4 py-2 text-[12px] font-medium text-white/90 backdrop-blur-sm">
            Tap the floor to walk. Drag to look around. Tap a product to open it.
          </p>
        )}

        <div className="pointer-events-auto flex rounded-full bg-white/82 p-1 shadow-[0_8px_30px_rgba(0,0,0,0.12)] backdrop-blur-md">
          {(
            [
              ["point", "Tap to move"],
              ["free", "Free roam"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setMode(value)}
              className="rounded-full px-4 py-2 text-[12px] font-semibold transition-colors"
              style={
                mode === value
                  ? { background: template.palette.accent, color: "#fff" }
                  : { color: "#57534e" }
              }
            >
              {label}
            </button>
          ))}
        </div>

        {mode === "free" && (
          <p className="text-[11px] font-medium text-neutral-600">
            WASD to walk, shift to jog, Esc to release the cursor
          </p>
        )}
      </div>

      <HoverTag />
    </>
  );
}

/** Product name that follows the cursor. Cheaper than an in-scene label. */
function HoverTag() {
  const hovered = useShop((s) => s.hovered);
  const [at, setAt] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!hovered) return;
    let frame = 0;
    const tick = () => {
      setAt({ x: pointer.x, y: pointer.y });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [hovered]);

  if (!hovered) return null;

  return (
    <div
      className="pointer-events-none absolute z-30 -translate-x-1/2 translate-y-4 whitespace-nowrap rounded-lg bg-neutral-900/86 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-lg backdrop-blur-sm"
      style={{ left: at.x, top: at.y }}
    >
      {hovered.title}
    </div>
  );
}

function CartIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M3 4h2l2.2 10.4a2 2 0 0 0 2 1.6h7.2a2 2 0 0 0 2-1.55L20 8H6.2"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="10" cy="20" r="1.4" fill="currentColor" />
      <circle cx="17.5" cy="20" r="1.4" fill="currentColor" />
    </svg>
  );
}
