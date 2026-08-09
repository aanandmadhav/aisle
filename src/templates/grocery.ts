import type { StoreTemplate, Product, ProductForm } from "@/types";

/**
 * Packaged goods: chocolate, snacks, pantry, convenience.
 * Dense shelves, warm light, product faces doing all the visual work.
 */
export const grocery: StoreTemplate = {
  id: "grocery",
  name: "Grocery & packaged goods",
  description:
    "Dense double-sided gondolas with four shelf levels. Best for chocolate, snacks, pantry and convenience catalogues.",
  palette: {
    floor: "#d9d2c7",
    floorAccent: "#c8bfb1",
    wall: "#efe9e0",
    ceiling: "#f7f3ec",
    shelf: "#f4efe7",
    shelfBack: "#e3dbcf",
    shelfFrame: "#8f8578",
    productBody: "#cfc5b5",
    accent: "#a44224",
    signageInk: "#fdf8f1",
    fog: "#e6dfd5",
  },
  aisle: {
    length: 9,
    depth: 1.05,
    spacing: 5.2,
    levels: 4,
    slotsPerLevel: 9,
    levelHeight: 0.46,
    baseHeight: 0.42,
    boardDepth: 0.42,
    facings: 4,
  },
  defaultForm: "bar",
  formFor: (p: Product): ProductForm => {
    if (p.form) return p.form;
    const t = p.title.toLowerCase();
    if (/(drink|syrup|sauce|oil|bottle)/.test(t)) return "bottle";
    if (/(spread|butter|jam|honey|jar)/.test(t)) return "jar";
    if (/(bites|nibs|drops|pouch|mix)/.test(t)) return "pouch";
    if (/(cocoa|powder|cereal|box)/.test(t)) return "box";
    return "bar";
  },
  ambientIntensity: 0.75,
};
