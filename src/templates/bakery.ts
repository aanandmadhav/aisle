import type { StoreTemplate, Product, ProductForm } from "@/types";

/**
 * Patisserie and confectionery: cakes, brownies, chocolate, gifting.
 *
 * Cream boards on walnut, warm light, a dark floor to stop an all-cream room
 * turning into a fog bank. Shelves are shallower and less dense than grocery
 * because a boxed cake is a wide object and a crowded one looks like stock,
 * not like a counter display.
 */
export const bakery: StoreTemplate = {
  id: "bakery",
  name: "Bakery & patisserie",
  description:
    "Warm cream shelving on walnut, four levels, wide facings. Built for cakes, brownies, chocolate, confectionery and gift boxes.",
  palette: {
    // A patisserie sells appetite, and appetite needs light. The walnut is
    // kept to the gondola spine so the products still have something dark to
    // sit against, but the room itself stays bright.
    floor: "#c3ab90",
    floorAccent: "#b39a7e",
    wall: "#f3ece0",
    ceiling: "#faf5ec",
    shelf: "#fbf6ee",
    shelfBack: "#6b503c",
    shelfFrame: "#8f7350",
    productBody: "#e2d6c3",
    accent: "#94571f",
    signageInk: "#fdf6ea",
    fog: "#eee4d5",
  },
  aisle: {
    length: 8.4,
    depth: 1.1,
    spacing: 5.4,
    levels: 4,
    slotsPerLevel: 7,
    levelHeight: 0.46,
    baseHeight: 0.45,
    boardDepth: 0.44,
    facings: 3,
  },
  defaultForm: "cake",
  formFor: (p: Product): ProductForm => {
    if (p.form) return p.form;
    const t = p.title.toLowerCase();
    if (/(hamper|gift|combo|bundle)/.test(t)) return "shoebox";
    if (/(bottle|syrup|liqueur|rum)/.test(t)) return "bottle";
    if (/(jar|spread|preserve)/.test(t)) return "jar";
    if (/(cookie|biscuit|cracker)/.test(t)) return "box";
    if (/(brownie|bar|slab)/.test(t)) return "bar";
    return "cake";
  },
  ambientIntensity: 0.95,
};
