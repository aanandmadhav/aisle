import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Fixture geometry that is shared by every instance in the store.
 *
 * A garment is a silhouette, never a model of a specific product. One tee
 * shape, tinted per instance from the product's own colour, means an entire
 * rail of three hundred shirts is a single draw call and nothing is
 * downloaded.
 */

let tee: THREE.ExtrudeGeometry | null = null;
let hanger: THREE.BufferGeometry | null = null;
let folded: THREE.BufferGeometry | null = null;

export const TEE_HEIGHT = 0.62;
export const TEE_WIDTH = 0.48;

export function teeGeometry(): THREE.ExtrudeGeometry {
  if (tee) return tee;

  const shape = new THREE.Shape();
  const sleeve = 0.24;
  const body = 0.17;
  const neck = 0.058;

  // Traced from the neckline, out over the left sleeve, down the side seam,
  // across the hem and back up the right, then a soft curve for the collar.
  shape.moveTo(-neck, 0.3);
  shape.lineTo(-body, 0.285);
  shape.lineTo(-sleeve, 0.165);
  shape.lineTo(-sleeve, 0.02);
  shape.lineTo(-body, 0.062);
  shape.lineTo(-body * 1.02, -0.32);
  shape.quadraticCurveTo(0, -0.295, body * 1.02, -0.32);
  shape.lineTo(body, 0.062);
  shape.lineTo(sleeve, 0.02);
  shape.lineTo(sleeve, 0.165);
  shape.lineTo(body, 0.285);
  shape.lineTo(neck, 0.3);
  shape.quadraticCurveTo(0, 0.238, -neck, 0.3);

  tee = new THREE.ExtrudeGeometry(shape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 6,
  });
  tee.center();
  tee.computeVertexNormals();
  return tee;
}

export function hangerGeometry(): THREE.BufferGeometry {
  if (hanger) return hanger;

  const bar = new THREE.BoxGeometry(0.3, 0.012, 0.012);
  bar.translate(0, 0.278, 0);

  const left = new THREE.BoxGeometry(0.165, 0.01, 0.01);
  left.rotateZ(0.5);
  left.translate(-0.073, 0.312, 0);

  const right = left.clone();
  right.rotateZ(-1.0);
  right.translate(0.146, 0, 0);

  const hook = new THREE.TorusGeometry(0.026, 0.006, 6, 14, Math.PI * 1.5);
  hook.rotateZ(Math.PI * 0.25);
  hook.translate(0, 0.372, 0);

  hanger = mergeGeometries([bar, left, right, hook], false);
  hanger!.computeVertexNormals();
  return hanger!;
}

/**
 * The trolley. Dimensions of a small European shopping cart, in metres.
 * Local forward is -Z, matching the camera's default facing.
 */
export const CART = {
  width: 0.58,
  length: 0.8,
  basketY: 0.6,
  basketH: 0.36,
  handleY: 1.02,
  wheelRadius: 0.055,
  /** Where dropped items land, in cart-local space. */
  loadFloor: 0.64,
};

let cartFrame: THREE.BufferGeometry | null = null;
let cartWheels: THREE.BufferGeometry | null = null;

function bar(w: number, h: number, d: number, x: number, y: number, z: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

export function cartFrameGeometry(): THREE.BufferGeometry {
  if (cartFrame) return cartFrame;

  const { width: W, length: L, basketY: BY, basketH: BH, handleY: HY } = CART;
  const hw = W / 2;
  const hl = L / 2;
  const t = 0.016;
  const parts: THREE.BufferGeometry[] = [];

  // Basket rails: three horizontal rings up the height of the basket.
  for (const y of [BY, BY + BH / 2, BY + BH]) {
    parts.push(bar(W, t, t, 0, y, -hl), bar(W, t, t, 0, y, hl));
    parts.push(bar(t, t, L, -hw, y, 0), bar(t, t, L, hw, y, 0));
  }

  // Verticals along the long sides.
  for (let i = 0; i <= 7; i++) {
    const z = -hl + (i / 7) * L;
    parts.push(bar(t, BH, t, -hw, BY + BH / 2, z), bar(t, BH, t, hw, BY + BH / 2, z));
  }

  // Verticals across the ends.
  for (let i = 0; i <= 4; i++) {
    const x = -hw + (i / 4) * W;
    parts.push(bar(t, BH, t, x, BY + BH / 2, -hl), bar(t, BH, t, x, BY + BH / 2, hl));
  }

  // Basket floor grid.
  for (let i = 0; i <= 6; i++) {
    const z = -hl + (i / 6) * L;
    parts.push(bar(W, t, t, 0, BY, z));
  }

  // Handle and its uprights.
  parts.push(bar(W + 0.06, 0.026, 0.026, 0, HY, hl + 0.03));
  parts.push(bar(t, HY - BY - BH, t, -hw, (HY + BY + BH) / 2, hl + 0.015));
  parts.push(bar(t, HY - BY - BH, t, hw, (HY + BY + BH) / 2, hl + 0.015));

  // Legs down to the axles.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push(bar(0.022, BY - 0.1, 0.022, sx * (hw - 0.04), BY / 2 + 0.02, sz * (hl - 0.08)));
    }
  }
  // Chassis rails tying the legs together.
  parts.push(bar(W - 0.05, 0.02, 0.02, 0, 0.14, -hl + 0.08));
  parts.push(bar(W - 0.05, 0.02, 0.02, 0, 0.14, hl - 0.08));

  cartFrame = mergeGeometries(parts, false);
  cartFrame!.computeVertexNormals();
  return cartFrame!;
}

export function cartWheelsGeometry(): THREE.BufferGeometry {
  if (cartWheels) return cartWheels;
  const r = CART.wheelRadius;
  const hw = CART.width / 2 - 0.04;
  const hl = CART.length / 2 - 0.08;
  const parts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const w = new THREE.CylinderGeometry(r, r, 0.03, 12);
      w.rotateZ(Math.PI / 2);
      w.translate(sx * hw, r, sz * hl);
      parts.push(w);
    }
  }
  cartWheels = mergeGeometries(parts, false);
  cartWheels!.computeVertexNormals();
  return cartWheels!;
}

/** A folded tee on a table: a soft slab with a crease down the middle. */
export function foldedGeometry(): THREE.BufferGeometry {
  if (folded) return folded;
  const slab = new THREE.BoxGeometry(0.3, 0.055, 0.24, 1, 1, 1);
  const crease = new THREE.BoxGeometry(0.012, 0.058, 0.245);
  folded = mergeGeometries([slab, crease], false);
  folded!.computeVertexNormals();
  return folded!;
}
