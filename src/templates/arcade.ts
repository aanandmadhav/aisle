import type { StoreTemplate, Product, ProductForm } from "@/types";

/**
 * Neon arcade. A dark room lit almost entirely by emissive tube strips, with
 * black steel garment rails and a wet-look floor.
 *
 * Cheap to render for the same reason it looks expensive: the lighting is
 * baked into emissive materials and bloom rather than a pile of real lights.
 */
export const arcade: StoreTemplate = {
  id: "arcade",
  name: "Neon arcade",
  description:
    "Dark room, magenta and cyan tube lighting, reflective floor, black steel rails. Built for streetwear and anything with a gaming or nightlife edge.",
  fixture: "rail",
  reflectiveFloor: true,
  palette: {
    floor: "#0c0e13",
    floorAccent: "#101319",
    wall: "#14171f",
    ceiling: "#090b0f",
    shelf: "#1b1f28",
    shelfBack: "#151922",
    shelfFrame: "#0b0d11",
    productBody: "#2a2f3a",
    accent: "#ff2e6e",
    signageInk: "#ffffff",
    fog: "#080a0f",
    neonA: "#ff2e6e",
    neonB: "#3de1ff",
  },
  rail: {
    length: 9.5,
    depth: 1.15,
    spacing: 5.6,
    barHeight: 1.94,
    garmentPitch: 0.175,
    plinthHeight: 0.44,
    plinthDepth: 0.46,
  },
  aisle: {
    length: 9.5,
    depth: 1.05,
    spacing: 5.6,
    levels: 4,
    slotsPerLevel: 8,
    levelHeight: 0.44,
    baseHeight: 0.5,
    boardDepth: 0.38,
    facings: 3,
  },
  defaultForm: "hanging",
  formFor: (p: Product): ProductForm => {
    if (p.form) return p.form;
    const t = p.title.toLowerCase();
    if (/(bottle|flask)/.test(t)) return "bottle";
    if (/(tumbler|mug)/.test(t)) return "jar";
    return "hanging";
  },
  // Dark enough to read as night, bright enough that a shopper can still see
  // what colour a shirt is. Moody is worthless if the product is unreadable.
  ambientIntensity: 0.62,
};
