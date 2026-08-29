"use client";

import { useEffect, useMemo, useState } from "react";
import type { StoreData } from "@/types";
import { getTemplate } from "@/templates";
import { StoreCanvas } from "@/three/StoreCanvas";
import { Hud } from "./Hud";
import { ProductPanel } from "./ProductPanel";
import { CartDrawer } from "./CartDrawer";
import { PressStart } from "./PressStart";
import { useShop } from "@/state/useShop";
import { prepareResizeObserver } from "@/three/resizeObserver";
import { useStoreMusic } from "@/audio/useStoreMusic";

/**
 * Everything the shopper sees. The 3D canvas is one layer; the cart, product
 * panel and HUD are ordinary DOM on top of it, which is why they stay
 * accessible, styleable and fast on a phone.
 */
export function StoreExperience({
  store,
  autoEnter = false,
}: {
  store: StoreData;
  /** The builder already showed a door, so it does not want a second one. */
  autoEnter?: boolean;
}) {
  const template = useMemo(() => getTemplate(store.templateId), [store.templateId]);
  const [entered, setEntered] = useState(autoEnter);
  const [canRender, setCanRender] = useState(false);
  const clear = useShop((s) => s.clear);
  const { muted, toggleMute } = useStoreMusic(template.id, entered);

  // ?enter=1 skips the door. Wanted for marketing captures and for linking
  // somebody straight onto the shop floor. Read off the URL rather than
  // through useSearchParams, which would drag this statically rendered page
  // into a Suspense boundary for the sake of one flag.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("enter") === "1") {
      setEntered(true);
    }
  }, []);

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
          <Hud
            store={store}
            template={template}
            muted={muted}
            onToggleMute={toggleMute}
          />
          <ProductPanel template={template} />
          <CartDrawer store={store} template={template} />
        </>
      ) : (
        <PressStart store={store} template={template} onStart={() => setEntered(true)} />
      )}
    </main>
  );
}

