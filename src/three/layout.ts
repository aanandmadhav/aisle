import * as THREE from "three";
import type {
  Collection,
  FixtureKind,
  GondolaSpec,
  Slot,
  StoreTemplate,
} from "@/types";
import { FORM_DIMS } from "./forms";

export const BOARD_THICKNESS = 0.035;
export const CEILING_HEIGHT = 3.4;
export const EYE_HEIGHT = 1.62;
/** Radius of the shopper, for collision. */
export const BODY_RADIUS = 0.42;

export interface RoomBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Which fixture a collection gets. Decided from the products themselves, so a
 * store can mix a rail of shirts with a shelf of drinkware without any
 * per-store configuration.
 */
export function fixtureFor(
  template: StoreTemplate,
  collection: Collection
): FixtureKind {
  if (template.fixture !== "rail" || !template.rail) return "gondola";
  const hangs = collection.products.filter((p) => {
    const form = template.formFor ? template.formFor(p) : p.form ?? template.defaultForm;
    return form === "hanging" || form === "folded";
  }).length;
  return hangs * 2 >= collection.products.length ? "rail" : "gondola";
}

/** One run per collection, laid out left to right around the origin. */
export function buildGondolas(
  template: StoreTemplate,
  collections: Collection[]
): GondolaSpec[] {
  const rail = template.rail;
  const spacing = Math.max(template.aisle.spacing, rail?.spacing ?? 0);
  const n = Math.max(collections.length, 1);

  return collections.map((collection, index) => {
    const kind = fixtureFor(template, collection);
    const full = kind === "rail" && rail ? rail.length : template.aisle.length;
    // A two-product display on a ten-metre run looks abandoned. Short
    // collections get a short fixture.
    const needed =
      kind === "rail"
        ? full
        : Math.min(full, Math.max(3.2, collection.products.length * 1.7));

    return {
      index,
      x: (index - (n - 1) / 2) * spacing,
      zStart: -needed / 2,
      zEnd: needed / 2,
      depth: kind === "rail" && rail ? rail.depth : template.aisle.depth,
      collection,
      kind,
    };
  });
}

export function gondolaHeight(template: StoreTemplate): number {
  const { baseHeight, levels, levelHeight } = template.aisle;
  return baseHeight + (levels - 1) * levelHeight + 0.44;
}

/**
 * Resolve every product facing in the store to a world position.
 * Products cycle across the slots of their own gondola, which is exactly
 * how a real shelf looks when a category has fewer SKUs than facings.
 */
export function buildSlots(
  template: StoreTemplate,
  gondolas: GondolaSpec[]
): Slot[] {
  const { levels, slotsPerLevel, levelHeight, baseHeight, facings } =
    template.aisle;
  const slots: Slot[] = [];

  for (const g of gondolas) {
    const products = g.collection.products;
    if (products.length === 0) continue;

    if (g.kind === "rail" && template.rail) {
      slots.push(...buildRailSlots(template, g));
      continue;
    }

    const slotSpan = (g.zEnd - g.zStart) / slotsPerLevel;

    for (const side of [1, -1] as const) {
      let cursor = 0;
      for (let level = 0; level < levels; level++) {
        for (let j = 0; j < slotsPerLevel; j++) {
          const product = products[cursor % products.length];
          cursor++;

          const form = template.formFor
            ? template.formFor(product)
            : product.form ?? template.defaultForm;
          const dims = FORM_DIMS[form];

          const y =
            baseHeight +
            level * levelHeight +
            BOARD_THICKNESS / 2 +
            dims.h / 2;
          const x = g.x + side * (g.depth / 2 - dims.d / 2 - 0.02);
          const zCentre = g.zStart + (j + 0.5) * slotSpan;

          const gap = dims.w + 0.018;
          const usable = Math.max(1, Math.floor(slotSpan / gap));
          const count = Math.min(facings, usable);

          for (let f = 0; f < count; f++) {
            const z = zCentre + (f - (count - 1) / 2) * gap;
            slots.push({
              position: [x, y, z],
              rotationY: side > 0 ? Math.PI / 2 : -Math.PI / 2,
              product,
              form,
            });
          }
        }
      }
    }
  }
  return slots;
}

/**
 * Garments hanging from a double-sided rail, with folded stacks on the plinth
 * beneath. Products cycle along the rail the way a real size run does.
 */
function buildRailSlots(template: StoreTemplate, g: GondolaSpec): Slot[] {
  const rail = template.rail!;
  const slots: Slot[] = [];
  const runLength = g.zEnd - g.zStart;
  const perSide = Math.max(1, Math.floor((runLength - 0.5) / rail.garmentPitch));
  const products = g.collection.products;

  const hangingY = rail.barHeight - 0.37;
  const foldedDims = FORM_DIMS.folded;
  const foldedY = rail.plinthHeight + BOARD_THICKNESS / 2 + foldedDims.h / 2;
  const foldedPitch = foldedDims.w + 0.09;
  const perSideFolded = Math.max(1, Math.floor((runLength - 0.7) / foldedPitch));

  for (const side of [1, -1] as const) {
    const rotationY = side > 0 ? Math.PI / 2 : -Math.PI / 2;

    for (let j = 0; j < perSide; j++) {
      const product = products[j % products.length];
      const z = g.zStart + 0.25 + (j + 0.5) * rail.garmentPitch;
      slots.push({
        position: [g.x + side * (g.depth / 2 - 0.07), hangingY, z],
        rotationY,
        product,
        form: "hanging",
      });
    }

    for (let j = 0; j < perSideFolded; j++) {
      // Offset the stacks so they do not line up with the garment above.
      const product = products[(j + 1) % products.length];
      const z = g.zStart + 0.35 + (j + 0.5) * foldedPitch;
      slots.push({
        position: [
          g.x + side * (rail.plinthDepth / 2 + 0.02),
          foldedY,
          z,
        ],
        rotationY,
        product,
        form: "folded",
      });
    }
  }

  return slots;
}

export function buildRoomBounds(
  template: StoreTemplate,
  gondolas: GondolaSpec[]
): RoomBounds {
  const xs = gondolas.map((g) => g.x);
  const pad = Math.max(template.aisle.spacing, template.rail?.spacing ?? 0) / 2 + 1.8;
  const zStarts = gondolas.map((g) => g.zStart);
  const zEnds = gondolas.map((g) => g.zEnd);
  return {
    minX: Math.min(...xs, 0) - pad,
    maxX: Math.max(...xs, 0) + pad,
    minZ: Math.min(...zStarts, -4) - 3.6,
    maxZ: Math.max(...zEnds, 4) + 3.6,
  };
}

/**
 * Push a point out of any gondola footprint and keep it inside the room.
 * Used by both movement modes so you can never walk through a shelf.
 */
export function makeClamp(gondolas: GondolaSpec[], room: RoomBounds) {
  const boxes = gondolas.map((g) => ({
    minX: g.x - g.depth / 2 - BODY_RADIUS,
    maxX: g.x + g.depth / 2 + BODY_RADIUS,
    minZ: g.zStart - BODY_RADIUS,
    maxZ: g.zEnd + BODY_RADIUS,
  }));

  const inset = 0.7;
  return function clamp(v: THREE.Vector3): THREE.Vector3 {
    v.x = THREE.MathUtils.clamp(v.x, room.minX + inset, room.maxX - inset);
    v.z = THREE.MathUtils.clamp(v.z, room.minZ + inset, room.maxZ - inset);

    for (const b of boxes) {
      if (v.x > b.minX && v.x < b.maxX && v.z > b.minZ && v.z < b.maxZ) {
        // Escape along whichever wall is closest.
        const dLeft = v.x - b.minX;
        const dRight = b.maxX - v.x;
        const dBack = v.z - b.minZ;
        const dFront = b.maxZ - v.z;
        const min = Math.min(dLeft, dRight, dBack, dFront);
        if (min === dLeft) v.x = b.minX;
        else if (min === dRight) v.x = b.maxX;
        else if (min === dBack) v.z = b.minZ;
        else v.z = b.maxZ;
      }
    }
    return v;
  };
}

/**
 * Where the shopper spawns.
 *
 * Always in a walkway looking straight down it, never facing the end of a
 * gondola. The first frame is the whole pitch, so it has to show depth.
 */
export interface SpawnPose {
  position: THREE.Vector3;
  yaw: number;
  pitch: number;
}

export function spawnPose(
  room: RoomBounds,
  gondolas: GondolaSpec[],
  portrait = false
): SpawnPose {
  const target = gondolas[Math.min(1, gondolas.length - 1)];

  // A portrait phone only sees fifty-odd degrees horizontally, so it can never
  // frame both sides of a five-metre aisle. Start it in the walkway looking
  // three quarters on at one shelf: close enough that product fills the frame,
  // angled enough that the aisle still reads as a room you are standing in.
  // Yaw of -PI/2 would face straight down +X; -1.0 rad turns it up the aisle.
  if (portrait && target) {
    return {
      position: new THREE.Vector3(
        target.x - target.depth / 2 - 2.4,
        EYE_HEIGHT,
        target.zEnd - 1
      ),
      yaw: -1,
      pitch: -0.14,
    };
  }

  const x =
    gondolas.length >= 2
      ? (gondolas[0].x + gondolas[1].x) / 2
      : (gondolas[0]?.x ?? 0) + 2.4;

  // Far enough in that the trailing camera clears the entrance wall.
  return {
    position: new THREE.Vector3(x, EYE_HEIGHT, room.maxZ - 3.8),
    yaw: 0,
    pitch: -0.05,
  };
}
