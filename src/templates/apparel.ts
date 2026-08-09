import type { StoreTemplate, Product, ProductForm } from "@/types";

/**
 * Boutique apparel. Fewer, larger facings, more air between them,
 * cooler palette. Same gondola primitive, different proportions.
 */
export const apparel: StoreTemplate = {
  id: "apparel",
  name: "Apparel & boutique",
  description:
    "Wide, sparse shelving with three levels and large facings. Best for clothing, accessories and low-SKU premium catalogues.",
  palette: {
    floor: "#e7e3dd",
    floorAccent: "#d6d0c8",
    wall: "#f6f4f1",
    ceiling: "#fbfaf8",
    shelf: "#fbf9f6",
    shelfBack: "#e9e5df",
    shelfFrame: "#7d7873",
    productBody: "#d5cfc6",
    accent: "#1f3a5f",
    signageInk: "#ffffff",
    fog: "#eeebe6",
  },
  aisle: {
    length: 9,
    depth: 1.2,
    spacing: 6,
    levels: 3,
    slotsPerLevel: 6,
    levelHeight: 0.62,
    baseHeight: 0.5,
    boardDepth: 0.5,
    facings: 1,
  },
  defaultForm: "folded",
  formFor: (p: Product): ProductForm => {
    if (p.form) return p.form;
    const t = p.title.toLowerCase();
    if (/(shoe|sneaker|boot|trainer)/.test(t)) return "shoebox";
    if (/(dress|coat|jacket|shirt|blouse)/.test(t)) return "hanging";
    return "folded";
  },
  ambientIntensity: 0.9,
};
