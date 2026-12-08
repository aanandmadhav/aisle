import * as THREE from "three";
import type { Product } from "@/types";
import {displayPosition} from "./navigation";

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

export function queuePick(product: Product, qty = 1, from = lastPick) {
  for (let i = 0; i < Math.min(qty, 4); i++) {
    pickQueue.push({ product, from: from.clone().add(new THREE.Vector3(0,-Math.min(i,2)*.065,0)) });
  }
}

export function queueShowroomPick(product:Product,index:number,qty:number,picked:number){
 const display=displayPosition(index),angle=display.x<0 ? .18 : -.18;
 const hanging=product.form==="hanging";
 const local=new THREE.Vector3(hanging ? .77 : 0,hanging ? .40+Math.max(0,2-Math.min(picked,2))*.063 : 1.15,hanging ? -.27 : 0);
 local.applyAxisAngle(THREE.Object3D.DEFAULT_UP,angle).add(new THREE.Vector3(display.x,0,display.z));
 queuePick(product,qty,local);
}
