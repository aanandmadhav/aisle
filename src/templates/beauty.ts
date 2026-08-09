import type { StoreTemplate, Product, ProductForm } from "@/types";

/**
 * Beauty, skincare, fragrance. Tall narrow facings, many levels,
 * bright near-white room so packaging reads clean.
 */
export const beauty: StoreTemplate = {
  id: "beauty",
  name: "Beauty & skincare",
  description:
    "Tall five-level display walls with narrow facings. Best for skincare, fragrance, supplements and small bottled goods.",
  palette: {
    floor: "#efece8",
    floorAccent: "#e2ded8",
    wall: "#fbfaf9",
    ceiling: "#ffffff",
    shelf: "#ffffff",
    shelfBack: "#f2ede6",
    shelfFrame: "#c9b8a4",
    productBody: "#e4ded4",
    accent: "#8a6f52",
    signageInk: "#ffffff",
    fog: "#f4f2ef",
  },
  aisle: {
    length: 8,
    depth: 0.9,
    spacing: 4.8,
    levels: 5,
    slotsPerLevel: 10,
    levelHeight: 0.38,
    baseHeight: 0.5,
    boardDepth: 0.34,
    facings: 3,
  },
  defaultForm: "bottle",
  formFor: (p: Product): ProductForm => {
    if (p.form) return p.form;
    const t = p.title.toLowerCase();
    if (/(cream|balm|mask|jar)/.test(t)) return "jar";
    if (/(box|set|kit)/.test(t)) return "box";
    return "bottle";
  },
  ambientIntensity: 1.0,
};
