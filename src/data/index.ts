import modelManifest from "../../model-manifest.json";
import type { StoreData } from "@/types";
import { playerOne } from "./player-one";
import { demoChocolate } from "./demo-chocolate";
import { demoSkincare } from "./demo-skincare";
import { branding } from "./branding";

/** Artwork is merged in here, so the generated store files stay disposable. */
function dressed(store: StoreData): StoreData {
  const brand = branding[store.handle];
  const models = (modelManifest as Record<string, Record<string, string>>)[store.domain] ?? {};
  return { ...store, branding: brand ?? store.branding, collections: store.collections.map(c => ({...c, products: c.products.map(p => {
    const asset=models[p.id];
    return {...p, ...(asset?.startsWith("/models/") && asset.endsWith(".glb") && !asset.includes("..") ? {modelUrl:asset} : {})};
  })})) };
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
