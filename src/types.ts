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
  | "tin" // short wide cylinder: tins, tubs, candles
  | "cake" // a boxed cake or patisserie item, sold as a printed carton
  | "folded" // folded apparel on a shelf
  | "hanging" // garment on a rail
  | "shoebox";

export interface ProductVariant {
  id: string;
  /** Size, colourway, or "Default Title" for single-variant products. */
  title: string;
  available: boolean;
  price?: number;
}

export interface Product {
  /** Reviewed, browser-ready GLB. Never inferred from a product photo at runtime. */
  modelUrl?: string;
  id: string;
  /** Shopify variant id of the default variant. Drives the checkout permalink. */
  variantId: string;
  title: string;
  price: number;
  /** Shopify's compare-at price, when the product is on offer. */
  compareAtPrice?: number;
  currency: string;
  description: string;
  collection: string;
  /** Shopify CDN url. Shown in the fitting room and on the product card. */
  image?: string;
  /**
   * The product's own colour. Tints the generic silhouette on the fixture, and
   * backs the generated label when a product has no usable image.
   */
  labelColor?: string;
  labelInk?: string;
  /** Small line printed under the title on the generated label. */
  labelNote?: string;
  form?: ProductForm;
  available?: boolean;
  /** Sizes. Empty or single-entry for products that do not vary. */
  variants?: ProductVariant[];
}

export interface Collection {
  id: string;
  title: string;
  products: Product[];
}

/**
 * Merchant artwork for the room. Always optional: a store with none of this
 * still opens, which is the point of the whole product.
 */
export interface StoreBranding {
  /** Wordmark or mark, cropped tight. Hung as supplied unless a tint is set. */
  logo?: string;
  /**
   * Recolour the logo through its own alpha. Only for bare single-colour
   * artwork that would disappear against a dark room. Finished artwork with
   * its own background must be left alone.
   */
  logoTint?: string;
  /** Panels for the side walls, hung in order. Artwork, not logos. */
  wallArt?: string[];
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
  /** Kept out of the importer's output so a re-import never wipes it. */
  branding?: StoreBranding;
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

/** How a collection is merchandised. Chosen per collection from its products. */
export type FixtureKind = "gondola" | "rail";

/** A hanging rail run, in metres. */
export interface RailSpec {
  length: number;
  depth: number;
  spacing: number;
  /** Height of the steel bar the garments hang from. */
  barHeight: number;
  /** Centre-to-centre gap between garments along the rail. */
  garmentPitch: number;
  /** Low table under the rail carrying folded stacks. */
  plinthHeight: number;
  plinthDepth: number;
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
  /** Tube lighting. Falls back to the accent when a template omits them. */
  neonA?: string;
  neonB?: string;
}

export interface StoreTemplate {
  id: string;
  name: string;
  description: string;
  palette: Palette;
  aisle: AisleSpec;
  /** Default merchandising for this template. Defaults to shelving. */
  fixture?: FixtureKind;
  /** Required when fixture is "rail". */
  rail?: RailSpec;
  /** Planar reflections on the floor. Costs a render pass; worth it in the dark. */
  reflectiveFloor?: boolean;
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
  /** Which fixture this run is built as. */
  kind: FixtureKind;
}

/** One resolved product position on a fixture. */
export interface Slot {
  position: [number, number, number];
  rotationY: number;
  product: Product;
  form: ProductForm;
  /** The size hanging in this position, when the fixture is a size run. */
  variant?: ProductVariant;
}

/**
 * A contiguous stretch of rail carrying one product's size run, with its own
 * header sign. This is how a real shop merchandises: one style, sized left to
 * right, named above.
 */
export interface RailSegment {
  id: string;
  product: Product;
  side: 1 | -1;
  x: number;
  zStart: number;
  zEnd: number;
  rotationY: number;
  /** Men's, Women's or Unisex, when the product name says so. */
  audience?: string;
}

export interface CartLine {
  product: Product;
  qty: number;
  /** The size actually chosen. Drives which variant reaches Shopify. */
  variant?: ProductVariant;
}
