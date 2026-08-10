"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Product } from "@/types";
import { CART, foldedGeometry, teeGeometry } from "./geometry";
import { cartState, pickQueue } from "./cartState";
import { cartCount, useShop } from "@/state/useShop";

const FLIGHT_SECONDS = 0.78;
const MAX_FLIGHTS = 6;
/**
 * Items visible in the basket before it stops stacking. Eight chunky garments
 * read as a full trolley from three metres back; eighteen small ones read as
 * grit in the bottom of the basket, which defeats the point.
 */
const MAX_STACK = 8;
const FOLDED_SCALE = 1.35;
/** Garments per layer, laid front to back. */
const PER_LAYER = 2;
const LAYER_HEIGHT = 0.076;

const dummy = new THREE.Object3D();
const colour = new THREE.Color();
const from = new THREE.Vector3();
const to = new THREE.Vector3();
const control = new THREE.Vector3();
const point = new THREE.Vector3();

interface Flight {
  product: Product;
  from: THREE.Vector3;
  /** Which basket slot it is heading for, so it lands where it will settle. */
  slot: number;
  t: number;
}

/**
 * The pick.
 *
 * A garment leaves the rail, arcs over to the trolley and settles into the
 * basket, which then carries it around the store. This is the moment the
 * shopper learns the place is real, so it gets a proper arc, a spin, and a
 * squash on landing rather than a fade.
 */
export function CartLoad() {
  const cart = useShop((s) => s.cart);
  const count = Math.min(cartCount(cart), MAX_STACK);

  const flights = useRef<Flight[]>([]);
  const pool = useRef<(THREE.Mesh | null)[]>([]);
  const stack = useRef<THREE.InstancedMesh>(null);
  /** Landing time per basket slot, for the squash on arrival. */
  const landedAt = useRef<number[]>([]);
  const clock = useRef(0);

  const teeGeo = useMemo(() => teeGeometry(), []);
  const foldedGeo = useMemo(() => foldedGeometry(), []);

  /** Every item currently in the basket, flattened from the cart lines. */
  const contents = useMemo(() => {
    const out: Product[] = [];
    for (const line of cart) {
      for (let i = 0; i < line.qty && out.length < MAX_STACK; i++) out.push(line.product);
    }
    return out;
  }, [cart]);

  useLayoutEffect(() => {
    const mesh = stack.current;
    if (!mesh) return;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(MAX_STACK * 3).fill(1),
      3
    );
    contents.forEach((product, i) => {
      colour.set(product.labelColor ?? "#6b7079");
      mesh.setColorAt(i, colour);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [contents]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    clock.current += delta;

    // Launch anything the UI queued since the last frame.
    while (pickQueue.length > 0 && flights.current.length < MAX_FLIGHTS) {
      const pending = pickQueue.shift()!;
      const slot = contents.length - 1 - flights.current.length;
      flights.current.push({
        product: pending.product,
        from: pending.from.clone(),
        slot: Math.max(0, slot),
        // Stagger a multi-item add so three shirts land one after another
        // rather than as a single clump.
        t: -0.24 * flights.current.length,
      });
    }
    if (pickQueue.length > MAX_FLIGHTS) pickQueue.length = 0;

    // ---- flying garments ----
    for (let i = flights.current.length - 1; i >= 0; i--) {
      const flight = flights.current[i];
      const mesh = pool.current[i];
      flight.t += delta / FLIGHT_SECONDS;

      if (flight.t < 0) {
        if (mesh) mesh.visible = false;
        continue;
      }

      if (flight.t >= 1) {
        landedAt.current[flight.slot] = clock.current;
        flights.current.splice(i, 1);
        continue;
      }

      if (!mesh) continue;
      const t = flight.t;
      basketSlot(flight.slot, to);
      from.copy(flight.from);
      // Lift the control point well above both ends so the garment sails
      // rather than sliding across the floor.
      control.lerpVectors(from, to, 0.5);
      control.y = Math.max(from.y, to.y) + 0.85;

      point
        .copy(from)
        .multiplyScalar((1 - t) * (1 - t))
        .addScaledVector(control, 2 * (1 - t) * t)
        .addScaledVector(to, t * t);

      mesh.visible = true;
      mesh.position.copy(point);
      mesh.rotation.set(t * 1.6, cartState.heading + t * 3.4, Math.sin(t * Math.PI) * 0.5);
      const shrink = THREE.MathUtils.lerp(1, FOLDED_SCALE, t);
      mesh.scale.setScalar(shrink);
      (mesh.material as THREE.MeshStandardMaterial).color.set(
        flight.product.labelColor ?? "#6b7079"
      );
    }
    for (let i = flights.current.length; i < MAX_FLIGHTS; i++) {
      const mesh = pool.current[i];
      if (mesh) mesh.visible = false;
    }

    // ---- settled contents ----
    const mesh = stack.current;
    if (!mesh) return;
    for (let i = 0; i < MAX_STACK; i++) {
      if (i >= count) {
        dummy.scale.setScalar(0);
        dummy.position.set(0, -50, 0);
        dummy.rotation.set(0, 0, 0);
      } else {
        basketSlot(i, point);
        dummy.position.copy(point);
        dummy.rotation.set(0, cartState.heading + (i % 2 ? 0.06 : -0.05), 0);
        // Squash and rebound for a quarter second after landing.
        const age = clock.current - (landedAt.current[i] ?? -9);
        const pop = age < 0.28 ? 1 - Math.sin((age / 0.28) * Math.PI) * 0.34 : 1;
        dummy.scale.set(FOLDED_SCALE / pop, FOLDED_SCALE * pop, FOLDED_SCALE / pop);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh
        ref={stack}
        args={[foldedGeo, undefined, MAX_STACK]}
        frustumCulled={false}
        castShadow
      >
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>

      {Array.from({ length: MAX_FLIGHTS }, (_, i) => (
        <mesh
          key={i}
          ref={(m) => {
            pool.current[i] = m;
          }}
          geometry={teeGeo}
          visible={false}
          castShadow
        >
          <meshStandardMaterial roughness={0.86} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * World position of basket slot n: two garments per layer, front to back,
 * stacking upward and rotating with the cart so the load rides along.
 */
function basketSlot(index: number, out: THREE.Vector3) {
  const layer = Math.floor(index / PER_LAYER);
  const col = index % PER_LAYER;

  out.set(
    0,
    CART.loadFloor + 0.04 + layer * LAYER_HEIGHT,
    (col - 0.5) * 0.3
  );
  out.applyAxisAngle(THREE.Object3D.DEFAULT_UP, cartState.heading);
  out.add(cartState.position);
  return out;
}
