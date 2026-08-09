/**
 * Core contracts. Everything downstream of Shopify normalises into these,
 * so the 3D layer never knows or cares where a product came from.
 */

/** Generic shelf-item silhouettes. We never model a real product. */
export type ProductForm =
  | "bar" // chocolate, soap, flat rectangular
  | "box" // cereal, packaged goods
  | "bottle"
  | "can"
  | "pouch"
  | "jar"
  | "folded" // folded apparel on a shelf
  | "hanging" // garment on a rail
  | "shoebox";

export interface Product {
  id: string;
  /** Shopify variant GID or numeric id. Used to build the checkout permalink. */
  variantId: string;
  title: string;
  price: number;
  currency: string;
  description: string;
  collection: string;
  /** Shopify CDN url. When absent we generate a label texture on canvas. */
  image?: string;
  /** Fallback wrapper colour for the generated label. */
  labelColor?: string;
  labelInk?: string;
  /** Small line printed under the title on the generated label. */
  labelNote?: string;
  form?: ProductForm;
  available?: boolean;
}

export interface Collection {
  id: string;
  title: string;
  products: Product[];
}

export interface StoreData {
  handle: string;
  name: string;
  /** myshopify domain or custom domain. Drives the checkout permalink. */
  domain: string;
  templateId: string;
  tagline?: string;
  /** Demo stores show the checkout permalink instead of navigating to it. */
  demo?: boolean;
  collections: Collection[];
}

/** Physical dimensions of one shelf run, in metres. */
export interface AisleSpec {
  /** Length of the gondola along Z. */
  length: number;
  /** Depth of the gondola along X (both faces combined). */
  depth: number;
  /** Centre-to-centre distance between gondolas. */
  spacing: number;
  levels: number;
  slotsPerLevel: number;
  /** Vertical gap between shelf boards. */
  levelHeight: number;
  /** Height of the lowest shelf board. */
  baseHeight: number;
  /** How deep a shelf board is, along X, per face. */
  boardDepth: number;
  /** Copies of the same product placed side by side, like real retail facings. */
  facings: number;
}

export interface Palette {
  floor: string;
  floorAccent: string;
  wall: string;
  ceiling: string;
  /** Shelf boards. */
  shelf: string;
  /** Gondola spine and end caps. Keep this light or the aisle reads as a void. */
  shelfBack: string;
  /** Kick plate and price rails. */
  shelfFrame: string;
  /** Packaging behind the label. Mostly hidden, but it sets the shelf tone. */
  productBody: string;
  accent: string;
  signageInk: string;
  fog: string;
}

export interface StoreTemplate {
  id: string;
  name: string;
  description: string;
  palette: Palette;
  aisle: AisleSpec;
  defaultForm: ProductForm;
  /** Per-product override, so one template can mix bottles and boxes. */
  formFor?: (p: Product) => ProductForm;
  ambientIntensity: number;
}

/** Bounding footprint of one shelf run, used for layout and collision. */
export interface GondolaSpec {
  index: number;
  x: number;
  zStart: number;
  zEnd: number;
  depth: number;
  collection: Collection;
}

/** One resolved product position on a shelf. */
export interface Slot {
  position: [number, number, number];
  rotationY: number;
  product: Product;
  form: ProductForm;
}

export interface CartLine {
  product: Product;
  qty: number;
}
