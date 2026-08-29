"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Product, ProductForm, StoreTemplate } from "@/types";
import { CART, foldedGeometry, teeGeometry } from "./geometry";
import { FORM_DIMS } from "./forms";
import { productForm } from "./layout";
import { getLabelTexture } from "./textures";
import { cartState, pickQueue } from "./cartState";
import { cartCount, useShop } from "@/state/useShop";

const FLIGHT_SECONDS = 0.78;
const MAX_FLIGHTS = 6;
/**
 * Items visible in the basket before it stops stacking. Eight chunky goods
 * read as a full trolley from three metres back; eighteen small ones read as
 * grit in the bottom of the basket, which defeats the point.
 */
const MAX_STACK = 8;
/** Items per layer, laid front to back. */
const PER_LAYER = 3;
const LAYER_HEIGHT = 0.13;

/**
 * Largest dimension of anything riding in the basket.
 *
 * Real shelf sizes are not used here. A cake jar is a third the size of a cake
 * carton, and at true scale it disappears into the bottom of the trolley while
 * the carton hangs over the side. Everything is normalised to roughly one
 * handful, which is what a shopper reads as "a thing I picked up".
 */
const ITEM_SIZE = 0.24;
/** The pick starts at shelf size and swells to basket size as it flies. */
const FLIGHT_START_SCALE = 0.72;

const dummy = new THREE.Object3D();
const from = new THREE.Vector3();
const to = new THREE.Vector3();
const control = new THREE.Vector3();
const point = new THREE.Vector3();

interface Flight {
  product: Product;
  form: ProductForm;
  from: THREE.Vector3;
  /** Which basket slot it is heading for, so it lands where it will settle. */
  slot: number;
  t: number;
}

/** A body and the scale that gives it its normalised size. */
interface Shape {
  geometry: THREE.BufferGeometry;
  scale: THREE.Vector3;
  /** Height once scaled, so a stack can sit items on top of each other. */
  height: number;
  /** Garment silhouettes are already the right size and carry no photo. */
  garment: boolean;
}

/**
 * The pick.
 *
 * A product leaves the shelf, arcs over to the trolley and settles into the
 * basket, which then carries it around the store. This is the moment the
 * shopper learns the place is real, so it gets a proper arc, a spin, and a
 * squash on landing rather than a fade.
 *
 * What flies is the product's own silhouette wearing its own photo. It used to
 * be a t-shirt every time, left over from when the whole shop was a rail, so
 * buying a cake jar sent a shirt into the basket.
 */
export function CartLoad({ template }: { template: StoreTemplate }) {
  const cart = useShop((s) => s.cart);
  const count = Math.min(cartCount(cart), MAX_STACK);

  const flights = useRef<Flight[]>([]);
  const pool = useRef<(THREE.Mesh | null)[]>([]);
  const stack = useRef<(THREE.Mesh | null)[]>([]);
  /** Landing time per basket slot, for the squash on arrival. */
  const landedAt = useRef<number[]>([]);
  const clock = useRef(0);

  const shapeFor = useShapes();

  /** Every item currently in the basket, flattened from the cart lines. */
  const contents = useMemo(() => {
    const out: Product[] = [];
    for (const line of cart) {
      for (let i = 0; i < line.qty && out.length < MAX_STACK; i++) {
        out.push(line.product);
      }
    }
    return out;
  }, [cart]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    clock.current += delta;

    // Launch anything the UI queued since the last frame.
    while (pickQueue.length > 0 && flights.current.length < MAX_FLIGHTS) {
      const pending = pickQueue.shift()!;
      const slot = contents.length - 1 - flights.current.length;
      flights.current.push({
        product: pending.product,
        form: productForm(template, pending.product),
        from: pending.from.clone(),
        slot: Math.max(0, slot),
        // Stagger a multi-item add so three jars land one after another
        // rather than as a single clump.
        t: -0.24 * flights.current.length,
      });
    }
    if (pickQueue.length > MAX_FLIGHTS) pickQueue.length = 0;

    // ---- items in flight ----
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
      const shape = shapeFor(flight.form);
      basketSlot(flight.slot, shape.height, to);
      from.copy(flight.from);
      // Lift the control point well above both ends so the pick sails rather
      // than sliding across the floor.
      control.lerpVectors(from, to, 0.5);
      control.y = Math.max(from.y, to.y) + 0.85;

      point
        .copy(from)
        .multiplyScalar((1 - t) * (1 - t))
        .addScaledVector(control, 2 * (1 - t) * t)
        .addScaledVector(to, t * t);

      dress(mesh, shape, flight.product);
      mesh.visible = true;
      mesh.position.copy(point);
      mesh.rotation.set(t * 1.6, cartState.heading + t * 3.4, Math.sin(t * Math.PI) * 0.5);
      const grow = THREE.MathUtils.lerp(FLIGHT_START_SCALE, 1, t);
      mesh.scale.copy(shape.scale).multiplyScalar(grow);
    }
    for (let i = flights.current.length; i < MAX_FLIGHTS; i++) {
      const mesh = pool.current[i];
      if (mesh) mesh.visible = false;
    }

    // ---- settled contents ----
    for (let i = 0; i < MAX_STACK; i++) {
      const mesh = stack.current[i];
      if (!mesh) continue;
      const product = i < count ? contents[i] : undefined;
      if (!product) {
        mesh.visible = false;
        continue;
      }

      const shape = shapeFor(productForm(template, product));
      dress(mesh, shape, product);
      basketSlot(i, shape.height, point);
      mesh.visible = true;
      mesh.position.copy(point);
      mesh.rotation.set(0, cartState.heading + (i % 2 ? 0.14 : -0.11), 0);

      // Squash and rebound for a quarter second after landing.
      const age = clock.current - (landedAt.current[i] ?? -9);
      const pop = age < 0.28 ? 1 - Math.sin((age / 0.28) * Math.PI) * 0.34 : 1;
      dummy.scale.copy(shape.scale);
      mesh.scale.set(
        dummy.scale.x / pop,
        dummy.scale.y * pop,
        dummy.scale.z / pop
      );
    }
  });

  return (
    <group>
      {Array.from({ length: MAX_STACK }, (_, i) => (
        <mesh
          key={`held-${i}`}
          ref={(m) => {
            stack.current[i] = m;
          }}
          visible={false}
          frustumCulled={false}
          castShadow
        >
          <meshStandardMaterial roughness={0.86} />
        </mesh>
      ))}

      {Array.from({ length: MAX_FLIGHTS }, (_, i) => (
        <mesh
          key={`flight-${i}`}
          ref={(m) => {
            pool.current[i] = m;
          }}
          visible={false}
          frustumCulled={false}
          castShadow
        >
          <meshStandardMaterial roughness={0.86} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Put a product's body and face on a pooled mesh.
 *
 * Swapping a map on a material needs a shader recompile, so the current one is
 * compared first: this runs on every basket item on every frame.
 */
function dress(mesh: THREE.Mesh, shape: Shape, product: Product) {
  if (mesh.geometry !== shape.geometry) mesh.geometry = shape.geometry;

  const material = mesh.material as THREE.MeshStandardMaterial;
  const dims = FORM_DIMS[shape.garment ? "folded" : "box"];
  const map = shape.garment
    ? null
    : getLabelTexture(product, dims.labelW / dims.labelH);

  if (material.map !== map) {
    material.map = map;
    material.needsUpdate = true;
  }
  // A photo carries its own colour; a bare garment silhouette needs tinting.
  material.color.set(map ? "#ffffff" : product.labelColor ?? "#6b7079");
}

/**
 * Geometry and normalised scale per form, built once and shared.
 *
 * Two unit bodies cover every shelf silhouette, exactly as the shelf itself
 * does, so nothing new is downloaded to put a product in a trolley.
 */
function useShapes() {
  return useMemo(() => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 18);
    const tee = teeGeometry();
    const folded = foldedGeometry();
    const cache = new Map<ProductForm, Shape>();

    return (form: ProductForm): Shape => {
      const hit = cache.get(form);
      if (hit) return hit;

      let shape: Shape;
      if (form === "hanging") {
        shape = {
          geometry: tee,
          scale: new THREE.Vector3(0.42, 0.42, 0.42),
          height: 0.1,
          garment: true,
        };
      } else if (form === "folded") {
        shape = {
          geometry: folded,
          scale: new THREE.Vector3(1.2, 1.2, 1.2),
          height: 0.07,
          garment: true,
        };
      } else {
        const dims = FORM_DIMS[form];
        const norm = ITEM_SIZE / Math.max(dims.w, dims.h, dims.d);
        shape = {
          geometry: dims.shape === "cyl" ? cyl : box,
          scale: new THREE.Vector3(dims.w * norm, dims.h * norm, dims.d * norm),
          height: dims.h * norm,
          garment: false,
        };
      }
      cache.set(form, shape);
      return shape;
    };
  }, []);
}

/**
 * World position of basket slot n: three items per layer, front to back,
 * stacking upward and rotating with the cart so the load rides along.
 */
function basketSlot(index: number, height: number, out: THREE.Vector3) {
  const layer = Math.floor(index / PER_LAYER);
  const col = index % PER_LAYER;

  out.set(
    (index % 2 ? 1 : -1) * 0.04,
    CART.loadFloor + layer * LAYER_HEIGHT + height / 2,
    (col - (PER_LAYER - 1) / 2) * 0.23
  );
  out.applyAxisAngle(THREE.Object3D.DEFAULT_UP, cartState.heading);
  out.add(cartState.position);
  return out;
}
