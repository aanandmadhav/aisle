"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { StoreData } from "@/types";
import { getTemplate } from "@/templates";
import { StoreCanvas } from "@/three/StoreCanvas";
import { Hud } from "./Hud";
import { ProductPanel } from "./ProductPanel";
import { CartDrawer } from "./CartDrawer";
import { useShop } from "@/state/useShop";
import { prepareResizeObserver } from "@/three/resizeObserver";

/**
 * Everything the shopper sees. The 3D canvas is one layer; the cart, product
 * panel and HUD are ordinary DOM on top of it, which is why they stay
 * accessible, styleable and fast on a phone.
 */
export function StoreExperience({ store }: { store: StoreData }) {
  const template = useMemo(() => getTemplate(store.templateId), [store.templateId]);
  const [entered, setEntered] = useState(false);
  const [canRender, setCanRender] = useState(false);
  const clear = useShop((s) => s.clear);

  useEffect(() => () => clear(), [clear]);

  // Resolves within a frame on a healthy browser, and always before the
  // shopper has finished reading the door card.
  useEffect(() => {
    let live = true;
    prepareResizeObserver().then(() => live && setCanRender(true));
    return () => {
      live = false;
    };
  }, []);

  return (
    // Fixed rather than h-dvh: dynamic viewport units can resolve to zero on
    // the first layout pass, and R3F then never measures the canvas at all.
    <main
      className="fixed inset-0 overflow-hidden"
      style={{ background: template.palette.fog }}
    >
      {canRender && <StoreCanvas store={store} />}

      {entered ? (
        <>
          <Hud store={store} template={template} />
          <ProductPanel template={template} />
          <CartDrawer store={store} template={template} />
        </>
      ) : (
        <Doors store={store} accent={template.palette.accent} onEnter={() => setEntered(true)} />
      )}
    </main>
  );
}

/**
 * A deliberate entry moment. It also buys the first frame of the scene time
 * to compile shaders, so the store is already warm when the doors open.
 */
function Doors({
  store,
  accent,
  onEnter,
}: {
  store: StoreData;
  accent: string;
  onEnter: () => void;
}) {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-neutral-950/62 backdrop-blur-md">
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
          <p className="mt-2 text-[13px] leading-relaxed text-neutral-500">
            {store.tagline}
          </p>
        )}
        <button
          type="button"
          onClick={onEnter}
          className="mt-6 w-full rounded-2xl px-5 py-3.5 text-sm font-semibold text-white transition-transform active:scale-[0.98]"
          style={{ background: accent }}
        >
          Enter the store
        </button>
        <Link
          href="/"
          className="mt-3 inline-block text-[12px] font-medium text-neutral-400 underline-offset-2 hover:underline"
        >
          Back to all demos
        </Link>
      </div>
    </div>
  );
}
