"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { StoreData, StoreTemplate } from "@/types";

/**
 * The entry moment.
 *
 * Player One is named after a game, so the door plays that straight rather
 * than winking at it. It also buys the scene the second it needs to compile
 * shaders and settle the camera, which is why the store is already warm by
 * the time the overlay clears.
 */
export function PressStart({
  store,
  template,
  onStart,
}: {
  store: StoreData;
  template: StoreTemplate;
  onStart: () => void;
}) {
  const [leaving, setLeaving] = useState(false);
  const accent = template.palette.accent;
  const cool = template.palette.neonB ?? accent;
  const arcade = template.id === "arcade";

  const start = () => {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(onStart, 460);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        start();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // start is stable enough for the lifetime of this overlay.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);

  if (!arcade) return <PlainDoor store={store} accent={accent} onStart={start} leaving={leaving} />;

  const itemCount = store.collections.reduce((n, c) => n + c.products.length, 0);

  return (
    <div
      className={`absolute inset-0 z-50 flex items-center justify-center bg-[#05060a]/92 backdrop-blur-md transition-opacity duration-[450ms] ${
        leaving ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="mx-6 w-full max-w-lg text-center">
        <p
          className="font-mono text-[10px] font-bold uppercase tracking-[0.42em]"
          style={{ color: cool }}
        >
          Insert coin
        </p>

        <h1
          className="mt-5 font-mono text-[13vw] font-bold uppercase leading-[0.86] tracking-[-0.04em] text-white sm:text-6xl"
          style={{ textShadow: `0 0 38px ${accent}66` }}
        >
          {store.name}
        </h1>

        {store.tagline && (
          <p className="mx-auto mt-4 max-w-sm text-[13px] leading-relaxed text-white/50">
            {store.tagline}
          </p>
        )}

        <button
          type="button"
          onClick={start}
          className="group mt-9 inline-flex w-full max-w-xs items-center justify-center border px-6 py-4 font-mono text-[12px] font-bold uppercase tracking-[0.3em] text-white transition-colors"
          style={{ borderColor: accent, background: `${accent}1f` }}
        >
          <span className="press-start-blink">Press start</span>
        </button>

        <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.22em] text-white/30">
          {itemCount} items &middot; {store.collections.length} aisles &middot; checkout on Shopify
        </p>

        <Link
          href="/demos"
          className="mt-7 inline-block font-mono text-[10px] uppercase tracking-[0.22em] text-white/25 underline-offset-4 hover:text-white/60 hover:underline"
        >
          All demos
        </Link>
      </div>

      <style>{`
        .press-start-blink { animation: pressStartBlink 1.15s steps(1, end) infinite; }
        @keyframes pressStartBlink { 0%, 62% { opacity: 1 } 63%, 100% { opacity: 0.28 } }
        @media (prefers-reduced-motion: reduce) {
          .press-start-blink { animation: none }
        }
      `}</style>
    </div>
  );
}

/** Everything that is not the arcade template gets a quieter door. */
function PlainDoor({
  store,
  accent,
  onStart,
  leaving,
}: {
  store: StoreData;
  accent: string;
  onStart: () => void;
  leaving: boolean;
}) {
  return (
    <div
      className={`absolute inset-0 z-50 flex items-center justify-center bg-neutral-950/62 backdrop-blur-md transition-opacity duration-[450ms] ${
        leaving ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="mx-4 max-w-sm rounded-3xl bg-white p-7 text-center shadow-[0_30px_80px_rgba(0,0,0,0.4)]">
        <p
          className="text-[10px] font-bold uppercase tracking-[0.18em]"
          style={{ color: accent }}
        >
          Now open
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-neutral-900">
          {store.name}
        </h1>
        {store.tagline && (
          <p className="mt-2 text-[13px] leading-relaxed text-neutral-500">{store.tagline}</p>
        )}
        <button
          type="button"
          onClick={onStart}
          className="mt-6 w-full rounded-2xl px-5 py-3.5 text-sm font-semibold text-white transition-transform active:scale-[0.98]"
          style={{ background: accent }}
        >
          Enter the store
        </button>
        <Link
          href="/demos"
          className="mt-3 inline-block text-[12px] font-medium text-neutral-400 underline-offset-2 hover:underline"
        >
          Back to all demos
        </Link>
      </div>
    </div>
  );
}
