import type { StoreData } from "@/types";
import { playerOne } from "./player-one";
import { demoChocolate } from "./demo-chocolate";
import { demoSkincare } from "./demo-skincare";

/**
 * Local store registry.
 *
 * Phase 1 replaces this lookup with a Shopify Storefront API adapter that
 * returns the identical StoreData shape. Nothing downstream changes.
 */
export const stores: Record<string, StoreData> = {
  [playerOne.handle]: playerOne,
  [demoChocolate.handle]: demoChocolate,
  [demoSkincare.handle]: demoSkincare,
};

export const storeList: StoreData[] = Object.values(stores);

export function getStore(handle: string): StoreData | undefined {
  return stores[handle];
}
