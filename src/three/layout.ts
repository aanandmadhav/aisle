import * as THREE from "three";
import type {
  Collection,
  FixtureKind,
  GondolaSpec,
  Product,
  ProductForm,
  RailSegment,
  Slot,
  StoreTemplate,
} from "@/types";
import { FORM_DIMS } from "./forms";

export const BOARD_THICKNESS = 0.035;
/** The item width a template's `facings` count is written for. */
export const FACING_REFERENCE_WIDTH = 0.22;
/** Clear space between one product's size run and the next. */
export const SEGMENT_GAP = 0.44;
/** Margin at each end of a rail so the runs are not jammed against the posts. */
export const RAIL_MARGIN = 0.5;

/**
 * The silhouette a product is shown as, anywhere outside the shelf itself.
 *
 * The shelf resolves this inline while it is already walking the template, but
 * the trolley needs the same answer for a product it is handed on its own. A
 * garment form only survives in a room that actually has rails to hang it on.
 */
export function productForm(
  template: StoreTemplate,
  product: Product
): ProductForm {
  const chosen = template.formFor
    ? template.formFor(product)
    : product.form ?? template.defaultForm;
  if ((chosen === "hanging" || chosen === "folded") && template.fixture !== "rail") {
    return "box";
  }
  return chosen;
}

/** Sizes a product occupies on the rail. Single-variant goods take one slot. */
export function sizeRun(product: Product) {
  const variants = (product.variants ?? []).filter(
    (v) => v.title && v.title !== "Default Title"
  );
  return variants.length > 0 ? variants : [undefined];
}

/** Rail length needed to merchandise a collection one style at a time. */
export function railRunLength(template: StoreTemplate, collection: Collection) {
  const rail = template.rail!;
  const garments = collection.products.reduce((n, p) => n + sizeRun(p).length, 0);
  const gaps = Math.max(0, collection.products.length - 1) * SEGMENT_GAP;
  return garments * rail.garmentPitch + gaps + RAIL_MARGIN * 2;
}

/** "Unisex", "Women's" and so on, when the product name declares it. */
export function audienceOf(product: Product): string | undefined {
  const t = product.title.toLowerCase();
  if (t.includes("unisex")) return "Unisex";
  if (t.includes("women")) return "Women";
  if (t.includes("men")) return "Men";
  return undefined;
}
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

  // Every rail run gets the same length, taken from the collection that needs
  // the most, so the room stays rectangular while each run is sized to fit its
  // styles rather than padded out with repeats.
  const railLength = rail
    ? Math.max(
        ...collections
          .filter((c) => fixtureFor(template, c) === "rail")
          .map((c) => railRunLength(template, c)),
        4
      )
    : 0;

  return collections.map((collection, index) => {
    const kind = fixtureFor(template, collection);
    const full = kind === "rail" && rail ? railLength : template.aisle.length;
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
export function buildMerchandising(
  template: StoreTemplate,
  gondolas: GondolaSpec[]
): { slots: Slot[]; segments: RailSegment[] } {
  const { levels, slotsPerLevel, levelHeight, baseHeight, facings } =
    template.aisle;
  const slots: Slot[] = [];
  const segments: RailSegment[] = [];

  for (const g of gondolas) {
    const products = g.collection.products;
    if (products.length === 0) continue;

    if (g.kind === "rail" && template.rail) {
      const built = buildRail(template, g);
      slots.push(...built.slots);
      segments.push(...built.segments);
      continue;
    }

    const slotSpan = (g.zEnd - g.zStart) / slotsPerLevel;

    for (const side of [1, -1] as const) {
      let cursor = 0;
      for (let level = 0; level < levels; level++) {
        for (let j = 0; j < slotsPerLevel; j++) {
          const product = products[cursor % products.length];
          cursor++;

          const chosen = template.formFor
            ? template.formFor(product)
            : product.form ?? template.defaultForm;
          // A shelf-only room has nothing to hang a garment from. A folded
          // stack would be correct retail but it shows only a sliver of label,
          // so a merch tee became a saturated block of invented colour. Stand
          // it on the shelf as a faced pack instead and let the photo work.
          const form = chosen === "hanging" ? "box" : chosen;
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
          // Facings are a count in the template, but shelf density is really
          // about width: three cake cartons fill a slot and three cake jars
          // leave it looking half stocked. Scale the count so a narrow item
          // gets more of them and the shelf reads evenly filled either way.
          const scaled = Math.round(facings * (FACING_REFERENCE_WIDTH / dims.w));
          const count = Math.min(Math.max(1, scaled), usable);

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
  return { slots, segments };
}

/**
 * Garments hanging from a double-sided rail.
 *
 * Each product gets one contiguous stretch: its name on a sign above, then one
 * garment per size beneath it, then a gap before the next style. That is how a
 * shop is actually merchandised, and it is the only way a size run is
 * browsable rather than a wall of identical shirts.
 */
function buildRail(
  template: StoreTemplate,
  g: GondolaSpec
): { slots: Slot[]; segments: RailSegment[] } {
  const rail = template.rail!;
  const slots: Slot[] = [];
  const segments: RailSegment[] = [];
  const products = g.collection.products;

  const runLength = g.zEnd - g.zStart;
  const content = railRunLength(template, g.collection) - RAIL_MARGIN * 2;
  // Centre the styles on the run, whatever slack the shared length leaves.
  const start = g.zStart + (runLength - content) / 2;

  const hangingY = rail.barHeight - 0.37;
  const foldedDims = FORM_DIMS.folded;
  const foldedY = rail.plinthHeight + BOARD_THICKNESS / 2 + foldedDims.h / 2;

  for (const side of [1, -1] as const) {
    const rotationY = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    const faceX = g.x + side * (g.depth / 2 - 0.07);
    let cursor = start;

    products.forEach((product, pi) => {
      const sizes = sizeRun(product);
      const width = sizes.length * rail.garmentPitch;

      sizes.forEach((variant, si) => {
        slots.push({
          position: [faceX, hangingY, cursor + (si + 0.5) * rail.garmentPitch],
          rotationY,
          product,
          form: "hanging",
          variant,
        });
      });

      segments.push({
        id: `${g.index}-${side}-${product.id}`,
        product,
        side,
        x: g.x + side * (g.depth / 2 + 0.015),
        zStart: cursor,
        zEnd: cursor + width,
        rotationY,
        audience: audienceOf(product),
      });

      // One folded stack on the plinth under each style, so the table below
      // mirrors the rail above instead of being a random assortment.
      slots.push({
        position: [
          g.x + side * (rail.plinthDepth / 2 + 0.02),
          foldedY,
          cursor + width / 2,
        ],
        rotationY,
        product,
        form: "folded",
      });

      cursor += width + (pi < products.length - 1 ? SEGMENT_GAP : 0);
    });
  }

  return { slots, segments };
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
 * Push a point out of any fixture footprint and keep it inside the room.
 * Used by both movement modes so you can never walk through the furniture.
 */
export function makeClamp(gondolas: GondolaSpec[], room: RoomBounds) {
  const till = counterPose(room).position;
  const boxes = [
    ...gondolas.map((g) => ({
      minX: g.x - g.depth / 2 - BODY_RADIUS,
      maxX: g.x + g.depth / 2 + BODY_RADIUS,
      minZ: g.zStart - BODY_RADIUS,
      maxZ: g.zEnd + BODY_RADIUS,
    })),
    // The counter is furniture too. Without this the trolley parks inside the
    // till, which is wrong at the one moment the shopper is looking hardest.
    {
      minX: till.x - COUNTER.width / 2 - BODY_RADIUS,
      maxX: till.x + COUNTER.width / 2 + BODY_RADIUS,
      minZ: till.z - COUNTER.depth / 2 - BODY_RADIUS,
      maxZ: till.z + COUNTER.depth / 2 + BODY_RADIUS,
    },
  ];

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

/** Footprint of the checkout counter. */
export const COUNTER = {
  width: 2.4,
  depth: 0.75,
  height: 1,
};

/**
 * How close the trolley has to be before the counter becomes usable.
 *
 * Generous on purpose. Making the shopper park precisely turns the last step
 * of a purchase into a driving test.
 */
export const COUNTER_RANGE = 2.6;

/**
 * Where the counter stands: just inside the entrance, on the right.
 *
 * Both the room and the proximity check read this, so the till you can see is
 * always the till you can reach.
 */
export function counterPose(room: RoomBounds) {
  return {
    position: new THREE.Vector3(room.maxX - 2.4, 0, room.maxZ - 2.6),
    /** The face a shopper walks up to points back down the room. */
    facing: new THREE.Vector3(room.maxX - 2.4, 0, room.maxZ - 2.6 - COUNTER.depth),
  };
}
