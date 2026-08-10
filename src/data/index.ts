import type { StoreData } from "@/types";
import { playerOne } from "./player-one";
import { demoChocolate } from "./demo-chocolate";
import { demoSkincare } from "./demo-skincare";
import { branding } from "./branding";

/** Artwork is merged in here, so the generated store files stay disposable. */
function dressed(store: StoreData): StoreData {
  const brand = branding[store.handle];
  return brand ? { ...store, branding: brand } : store;
}

/**
 * Local store registry.
 *
 * Phase 1 replaces this lookup with a Shopify Storefront API adapter that
 * returns the identical StoreData shape. Nothing downstream changes.
 */
export const stores: Record<string, StoreData> = {
  [playerOne.handle]: dressed(playerOne),
  [demoChocolate.handle]: dressed(demoChocolate),
  [demoSkincare.handle]: dressed(demoSkincare),
};

export const storeList: StoreData[] = Object.values(stores);

export function getStore(handle: string): StoreData | undefined {
  return stores[handle];
}
