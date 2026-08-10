"use client";

import { useEffect, useState } from "react";
import type { StoreData, StoreTemplate } from "@/types";
import { cartCount, useShop } from "@/state/useShop";
import { pointer } from "@/three/input";
import { Compass, DriveControls } from "./DriveControls";

export function Hud({
  store,
  template,
  muted,
  onToggleMute,
}: {
  store: StoreData;
  template: StoreTemplate;
  muted: boolean;
  onToggleMute: () => void;
}) {
  const cart = useShop((s) => s.cart);
  const setCartOpen = useShop((s) => s.setCartOpen);
  const hasMoved = useShop((s) => s.hasMoved);
  const atCounter = useShop((s) => s.atCounter);
  const count = cartCount(cart);
  const dark = Boolean(template.reflectiveFloor);

  // Finishing at the till should not mean hunting for a button, so the key
  // already under a driving hand does it too.
  useEffect(() => {
    if (!atCounter || count === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "e" && e.key !== "Enter") return;
      e.preventDefault();
      setCartOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [atCounter, count, setCartOpen]);

  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-4 p-4 sm:p-6">
        <div
          className="pointer-events-auto rounded-2xl px-4 py-3 backdrop-blur-md"
          style={
            dark
              ? { background: "rgba(10,12,17,0.62)", border: "1px solid rgba(255,255,255,0.12)" }
              : { background: "rgba(255,255,255,0.78)", boxShadow: "0 8px 30px rgba(0,0,0,0.10)" }
          }
        >
          <p
            className="text-[15px] font-semibold tracking-tight"
            style={{ color: dark ? "#fff" : "#171717" }}
          >
            {store.name}
          </p>
          {store.tagline && (
            <p
              className="mt-0.5 hidden max-w-[15rem] text-[11px] leading-snug sm:block"
              style={{ color: dark ? "rgba(255,255,255,0.42)" : "#737373" }}
            >
              {store.tagline}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-pressed={muted}
            aria-label={muted ? "Turn the music on" : "Turn the music off"}
            className="pointer-events-auto rounded-2xl p-3 backdrop-blur-md transition-colors"
            style={
              dark
                ? {
                    background: "rgba(10,12,17,0.62)",
                    border: "1px solid rgba(255,255,255,0.12)",
                    color: muted ? "rgba(255,255,255,0.38)" : "#fff",
                  }
                : {
                    background: "rgba(255,255,255,0.78)",
                    boxShadow: "0 8px 30px rgba(0,0,0,0.10)",
                    color: muted ? "#a3a3a3" : "#171717",
                  }
            }
          >
            <SpeakerIcon muted={muted} />
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="pointer-events-auto flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-[0_8px_30px_rgba(0,0,0,0.28)] transition-transform active:scale-95"
            style={{ background: template.palette.accent }}
          >
            <CartIcon />
            <span className="tabular-nums">{count}</span>
          </button>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-3 p-4 sm:p-6">
        <Compass template={template} />
        <DriveControls template={template} />
      </div>

      {atCounter ? (
        <CounterPrompt
          template={template}
          count={count}
          onCheckout={() => setCartOpen(true)}
        />
      ) : (
        !hasMoved && (
          <div className="pointer-events-none absolute inset-x-0 bottom-44 z-20 flex justify-center px-4 sm:bottom-32">
            <p className="max-w-md rounded-2xl bg-neutral-950/78 px-4 py-2.5 text-center text-[12px] font-medium leading-relaxed text-white/80 backdrop-blur-sm">
              <span className="font-mono">WASD</span> or the arrow keys to
              drive. Drag anywhere to look around, scroll or pinch to zoom. Tap
              the floor to go there, tap a garment to see it. When you are done,
              take the trolley to the counter by the entrance.
            </p>
          </div>
        )
      )}

      <HoverTag />
    </>
  );
}

/**
 * What the counter says when you park at it.
 *
 * An empty trolley gets told so plainly rather than being offered a dead
 * checkout button, which is the difference between a shop and a form.
 */
function CounterPrompt({
  template,
  count,
  onCheckout,
}: {
  template: StoreTemplate;
  count: number;
  onCheckout: () => void;
}) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-44 z-20 flex justify-center px-4 sm:bottom-32">
      <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-white/12 bg-neutral-950/85 px-4 py-3 backdrop-blur-md">
        <div>
          <p className="text-[13px] font-semibold text-white">
            {count > 0 ? "Checkout" : "Nothing in the trolley yet"}
          </p>
          <p className="mt-0.5 text-[11px] leading-snug text-white/45">
            {count > 0
              ? `${count} ${count === 1 ? "item" : "items"} ready to pay for on Shopify`
              : "Pick something off a rail and come back"}
          </p>
        </div>
        {count > 0 && (
          <button
            type="button"
            onClick={onCheckout}
            className="rounded-xl px-4 py-2.5 text-[13px] font-semibold text-white transition-transform active:scale-95"
            style={{ background: template.palette.accent }}
          >
            Pay
            <span className="ml-2 hidden font-mono text-[10px] text-white/60 sm:inline">
              E
            </span>
          </button>
        )}
      </div>
    </div>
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
      className="pointer-events-none absolute z-30 -translate-x-1/2 translate-y-4 whitespace-nowrap rounded-lg bg-neutral-950/86 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-lg backdrop-blur-sm"
      style={{ left: at.x, top: at.y }}
    >
      {hovered.title}
    </div>
  );
}

function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 9.5h3.2L12 5.4v13.2L7.2 14.5H4z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {muted ? (
        <path
          d="m16 9.5 4.5 5m0-5-4.5 5"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      ) : (
        <>
          <path
            d="M15.8 9.2a4 4 0 0 1 0 5.6"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <path
            d="M18.4 6.8a7.5 7.5 0 0 1 0 10.4"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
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
