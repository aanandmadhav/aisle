import * as THREE from "three";
import type { Product } from "@/types";

/**
 * Live pose of the trolley, shared outside React.
 *
 * The pick animation needs to know where the basket is on every frame, and
 * the basket moves. Threading that through props would re-render the whole
 * scene sixty times a second, so it lives here instead.
 */
export const cartState = {
  position: new THREE.Vector3(),
  heading: 0,
  /** Metres per second, signed. */
  speed: 0,
  /** World-space point at the centre of the basket floor. */
  loadPoint: new THREE.Vector3(),
};

/**
 * Where the shopper last touched a garment. The pick animation launches from
 * here, so the shirt appears to leave the exact hanger that was tapped rather
 * than materialising from the middle of the rail.
 */
export const lastPick = new THREE.Vector3();

export interface PendingPick {
  product: Product;
  from: THREE.Vector3;
}

/** Picks waiting to be launched. Drained by the scene on the next frame. */
export const pickQueue: PendingPick[] = [];

export function queuePick(product: Product, qty = 1) {
  for (let i = 0; i < Math.min(qty, 4); i++) {
    pickQueue.push({ product, from: lastPick.clone() });
  }
}
