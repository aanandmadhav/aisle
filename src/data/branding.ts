import type { StoreBranding } from "@/types";

/**
 * Brand assets, keyed by store handle.
 *
 * These live outside the generated store files on purpose. Re-running
 * `scripts/import-shopify.mjs` overwrites everything it produces, and a
 * merchant's artwork is the one thing in a store file that did not come from
 * Shopify. Keeping it here means a catalogue refresh never costs them a wall.
 */
export const branding: Record<string, StoreBranding> = {
  "player-one": {
    // Finished sticker artwork, so it is hung exactly as supplied. No tint.
    logo: "/brand/player-one/logo.png",
    // Hung in order: left wall, right wall, then the wall you face on the way
    // out. "Are you the one?" earns that last slot.
    wallArt: [
      "/brand/player-one/box-front.jpg",
      "/brand/player-one/box-back.png",
      "/brand/player-one/frame-21.jpg",
    ],
  },
};
