"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Product, Slot, StoreTemplate } from "@/types";
import { FORM_DIMS, labelZ } from "./forms";
import { foldedGeometry, hangerGeometry, teeGeometry } from "./geometry";
import { getLabelTexture } from "./textures";
import { useShop } from "@/state/useShop";
import { wasTap } from "./input";
import { lastPick } from "./cartState";

const dummy = new THREE.Object3D();
const scratch = new THREE.Color();
const WHITE = new THREE.Color("#ffffff");

/** How far a garment leans out of the rail when you point at it. */
const HOVER_LIFT = 0.07;
const HOVER_BRIGHTEN = 0.42;

/**
 * Everything merchandised in the store.
 *
 * Garments are one instanced silhouette tinted per product, so three hundred
 * shirts cost a single draw call and nothing is downloaded. Packaged goods
 * keep the body-plus-label treatment, because there the printed face is the
 * product.
 */
export function Merchandise({
  slots,
  template,
}: {
  slots: Slot[];
  template: StoreTemplate;
}) {
  const hanging = useMemo(() => slots.filter((s) => s.form === "hanging"), [slots]);
  const folded = useMemo(() => slots.filter((s) => s.form === "folded"), [slots]);
  const shelved = useMemo(
    () => slots.filter((s) => s.form !== "hanging" && s.form !== "folded"),
    [slots]
  );

  const boxSlots = useMemo(
    () => shelved.filter((s) => FORM_DIMS[s.form].shape === "box"),
    [shelved]
  );
  const cylSlots = useMemo(
    () => shelved.filter((s) => FORM_DIMS[s.form].shape === "cyl"),
    [shelved]
  );

  const byProduct = useMemo(() => {
    const map = new Map<string, { product: Product; slots: Slot[] }>();
    for (const slot of shelved) {
      const entry = map.get(slot.product.id);
      if (entry) entry.slots.push(slot);
      else map.set(slot.product.id, { product: slot.product, slots: [slot] });
    }
    return [...map.values()];
  }, [shelved]);

  return (
    <group>
      <Garments slots={hanging} />
      <FoldedStacks slots={folded} />
      <Bodies slots={boxSlots} shape="box" color={template.palette.productBody} />
      <Bodies slots={cylSlots} shape="cyl" color={template.palette.productBody} />
      {byProduct.map(({ product, slots: own }) => (
        <Labels key={product.id} product={product} slots={own} />
      ))}
    </group>
  );
}

/** Deterministic per-slot jitter, so a rail is not suspiciously uniform. */
function wobble(i: number) {
  const n = Math.sin(i * 12.9898) * 43758.5453;
  return n - Math.floor(n) - 0.5;
}

function Garments({ slots }: { slots: Slot[] }) {
  const tees = useRef<THREE.InstancedMesh>(null);
  const hangers = useRef<THREE.InstancedMesh>(null);
  const hovered = useRef(-1);
  const select = useShop((s) => s.select);
  const hover = useShop((s) => s.hover);
  const focusPose = useShop((s) => s.focusPose);
  const focusIndex = focusPose?.index ?? -1;

  const geo = useMemo(() => teeGeometry(), []);
  const hangerGeo = useMemo(() => hangerGeometry(), []);

  const write = (index: number, lift: number) => {
    const slot = slots[index];
    if (!slot) return;
    const nudge = wobble(index) * 0.05;
    dummy.position.set(...slot.position);
    dummy.rotation.set(0, slot.rotationY + nudge, wobble(index + 7) * 0.035);
    // The focused garment is drawn separately, lifted off the rail, so the
    // original has to get out of the way rather than z-fight with it.
    dummy.scale.setScalar(index === focusIndexRef.current ? 0 : 1);
    if (lift !== 0) {
      dummy.translateZ(lift);
      dummy.position.y += lift * 0.35;
    }
    dummy.updateMatrix();
    tees.current?.setMatrixAt(index, dummy.matrix);
    hangers.current?.setMatrixAt(index, dummy.matrix);
  };

  // Kept in a ref so `write` never goes stale inside the layout effect.
  const focusIndexRef = useRef(focusIndex);
  useLayoutEffect(() => {
    const previous = focusIndexRef.current;
    focusIndexRef.current = focusIndex;
    if (previous === focusIndex) return;
    if (previous >= 0) write(previous, 0);
    if (focusIndex >= 0) write(focusIndex, 0);
    if (tees.current) tees.current.instanceMatrix.needsUpdate = true;
    if (hangers.current) hangers.current.instanceMatrix.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusIndex]);

  useLayoutEffect(() => {
    const tee = tees.current;
    const hang = hangers.current;
    if (!tee || !hang) return;

    tee.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(slots.length * 3),
      3
    );
    slots.forEach((slot, i) => {
      write(i, 0);
      scratch.set(slot.product.labelColor ?? "#6b7079");
      tee.setColorAt(i, scratch);
    });
    tee.instanceMatrix.needsUpdate = true;
    if (tee.instanceColor) tee.instanceColor.needsUpdate = true;
    hang.instanceMatrix.needsUpdate = true;
    tee.computeBoundingSphere();
    hang.computeBoundingSphere();
    // write is stable for a given slots array; re-running on slots is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slots]);

  const setHover = (index: number) => {
    const tee = tees.current;
    if (!tee || hovered.current === index) return;

    if (hovered.current >= 0) {
      const prev = slots[hovered.current];
      write(hovered.current, 0);
      if (prev) {
        scratch.set(prev.product.labelColor ?? "#6b7079");
        tee.setColorAt(hovered.current, scratch);
      }
    }
    if (index >= 0) {
      write(index, HOVER_LIFT);
      const slot = slots[index];
      if (slot) {
        scratch.set(slot.product.labelColor ?? "#6b7079");
        scratch.lerp(WHITE, HOVER_BRIGHTEN);
        tee.setColorAt(index, scratch);
      }
    }
    hovered.current = index;
    tee.instanceMatrix.needsUpdate = true;
    if (tee.instanceColor) tee.instanceColor.needsUpdate = true;
    if (hangers.current) hangers.current.instanceMatrix.needsUpdate = true;
  };

  if (slots.length === 0) return null;

  return (
    <group>
      <instancedMesh
        ref={tees}
        args={[geo, undefined, slots.length]}
        frustumCulled={false}
        castShadow
        onPointerMove={(e) => {
          e.stopPropagation();
          if (e.instanceId === undefined) return;
          setHover(e.instanceId);
          hover(slots[e.instanceId]?.product ?? null);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHover(-1);
          hover(null);
          document.body.style.cursor = "";
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          if (!wasTap() || e.instanceId === undefined) return;
          const slot = slots[e.instanceId];
          if (!slot) return;
          lastPick.copy(e.point);
          select(slot.product, {
            position: slot.position,
            rotationY: slot.rotationY,
            index: e.instanceId,
          });
        }}
      >
        <meshStandardMaterial roughness={0.86} metalness={0.02} />
      </instancedMesh>

      <instancedMesh
        ref={hangers}
        args={[hangerGeo, undefined, slots.length]}
        frustumCulled={false}
      >
        <meshStandardMaterial color="#2b2f38" roughness={0.4} metalness={0.7} />
      </instancedMesh>
    </group>
  );
}

function FoldedStacks({ slots }: { slots: Slot[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const select = useShop((s) => s.select);
  const hover = useShop((s) => s.hover);
  const geo = useMemo(() => foldedGeometry(), []);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(slots.length * 3),
      3
    );
    slots.forEach((slot, i) => {
      // Stacks of two or three, so the plinth reads as merchandised.
      const stack = 1 + (i % 3);
      dummy.position.set(...slot.position);
      dummy.position.y += (stack - 1) * 0.028;
      dummy.rotation.set(0, slot.rotationY + wobble(i) * 0.09, 0);
      dummy.scale.set(1, stack, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      scratch.set(slot.product.labelColor ?? "#6b7079");
      mesh.setColorAt(i, scratch);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [slots]);

  if (slots.length === 0) return null;

  return (
    <instancedMesh
      ref={ref}
      args={[geo, undefined, slots.length]}
      frustumCulled={false}
      castShadow
      onPointerMove={(e) => {
        e.stopPropagation();
        if (e.instanceId === undefined) return;
        hover(slots[e.instanceId]?.product ?? null);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        hover(null);
        document.body.style.cursor = "";
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        if (!wasTap() || e.instanceId === undefined) return;
        const slot = slots[e.instanceId];
        if (!slot) return;
        lastPick.copy(e.point);
        select(slot.product);
      }}
    >
      <meshStandardMaterial roughness={0.92} />
    </instancedMesh>
  );
}

function Bodies({
  slots,
  shape,
  color,
}: {
  slots: Slot[];
  shape: "box" | "cyl";
  color: string;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    slots.forEach((slot, i) => {
      const dims = FORM_DIMS[slot.form];
      dummy.position.set(...slot.position);
      dummy.rotation.set(0, slot.rotationY, 0);
      dummy.scale.set(dims.w, dims.h, dims.d);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [slots]);

  if (slots.length === 0) return null;

  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, slots.length]}
      castShadow
      frustumCulled={false}
    >
      {shape === "box" ? (
        <boxGeometry args={[1, 1, 1]} />
      ) : (
        <cylinderGeometry args={[0.5, 0.5, 1, 18]} />
      )}
      <meshStandardMaterial color={color} roughness={0.45} metalness={0.35} />
    </instancedMesh>
  );
}

function Labels({ product, slots }: { product: Product; slots: Slot[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const hovered = useRef(-1);
  const select = useShop((s) => s.select);
  const hover = useShop((s) => s.hover);
  // The label quad is a different shape on a cake carton than on a tall box,
  // and the artwork is drawn to fit rather than stretched to fit.
  const dims = FORM_DIMS[slots[0]?.form ?? "box"];
  const texture = useMemo(
    () => getLabelTexture(product, dims.labelW / dims.labelH),
    [product, dims.labelW, dims.labelH]
  );

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(slots.length * 3).fill(1),
      3
    );
    slots.forEach((slot, i) => {
      const dims = FORM_DIMS[slot.form];
      dummy.position.set(...slot.position);
      dummy.rotation.set(0, slot.rotationY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.translateZ(labelZ(dims));
      dummy.position.y += dims.labelY;
      dummy.scale.set(dims.labelW, dims.labelH, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [slots]);

  const setHover = (index: number) => {
    const mesh = ref.current;
    if (!mesh || !mesh.instanceColor || hovered.current === index) return;
    if (hovered.current >= 0) mesh.setColorAt(hovered.current, WHITE);
    if (index >= 0) mesh.setColorAt(index, scratch.set("#ffd9a8"));
    hovered.current = index;
    mesh.instanceColor.needsUpdate = true;
  };

  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, slots.length]}
      frustumCulled={false}
      onPointerMove={(e) => {
        e.stopPropagation();
        if (e.instanceId === undefined) return;
        setHover(e.instanceId);
        hover(product);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHover(-1);
        hover(null);
        document.body.style.cursor = "";
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        if (!wasTap()) return;
        lastPick.copy(e.point);
        select(product);
      }}
    >
      <planeGeometry args={[1, 1]} />
      <meshStandardMaterial
        map={texture}
        roughness={0.5}
        transparent
        alphaTest={0.35}
        toneMapped={false}
      />
    </instancedMesh>
  );
}
