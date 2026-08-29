import type { ProductForm } from "@/types";

/**
 * Every product on every shelf is one of these silhouettes.
 * Two base geometries only: a unit box and a unit cylinder, scaled per
 * instance. That keeps the whole store at a handful of draw calls no matter
 * how many products are on screen.
 */
export interface FormSpec {
  shape: "box" | "cyl";
  /** metres */
  w: number;
  h: number;
  d: number;
  /** label quad, in metres */
  labelW: number;
  labelH: number;
  /** vertical offset of the label from the item centre */
  labelY: number;
}

export const FORM_DIMS: Record<ProductForm, FormSpec> = {
  bar: { shape: "box", w: 0.16, h: 0.28, d: 0.05, labelW: 0.145, labelH: 0.255, labelY: 0 },
  box: { shape: "box", w: 0.19, h: 0.3, d: 0.09, labelW: 0.17, labelH: 0.27, labelY: 0 },
  pouch: { shape: "box", w: 0.17, h: 0.24, d: 0.07, labelW: 0.15, labelH: 0.2, labelY: -0.01 },
  folded: { shape: "box", w: 0.3, h: 0.055, d: 0.24, labelW: 0.27, labelH: 0.04, labelY: 0 },
  shoebox: { shape: "box", w: 0.32, h: 0.18, d: 0.22, labelW: 0.29, labelH: 0.15, labelY: 0 },
  // A boxed cake is wider than it is tall and the photo is printed across the
  // whole carton front, which is exactly how a patisserie merchandises online.
  cake: { shape: "box", w: 0.25, h: 0.17, d: 0.2, labelW: 0.225, labelH: 0.145, labelY: 0 },
  hanging: { shape: "box", w: 0.48, h: 0.62, d: 0.05, labelW: 0.2, labelH: 0.24, labelY: 0.02 },
  bottle: { shape: "cyl", w: 0.09, h: 0.28, d: 0.09, labelW: 0.085, labelH: 0.16, labelY: -0.02 },
  jar: { shape: "cyl", w: 0.11, h: 0.13, d: 0.11, labelW: 0.1, labelH: 0.09, labelY: 0 },
  can: { shape: "cyl", w: 0.07, h: 0.12, d: 0.07, labelW: 0.065, labelH: 0.09, labelY: 0 },
  tin: { shape: "cyl", w: 0.13, h: 0.15, d: 0.13, labelW: 0.115, labelH: 0.105, labelY: 0 },
};

/** How far in front of the item body the label quad sits. */
export const LABEL_OFFSET = 0.005;

export function labelZ(spec: FormSpec): number {
  return spec.d / 2 + LABEL_OFFSET;
}
