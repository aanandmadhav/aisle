"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Product, Slot, StoreTemplate } from "@/types";
import { FORM_DIMS, labelZ } from "./forms";
import { getLabelTexture } from "./textures";
import { useShop } from "@/state/useShop";
import { wasTap } from "./input";

const dummy = new THREE.Object3D();
const WHITE = new THREE.Color("#ffffff");
const HOVER = new THREE.Color("#ffd9a8");

/**
 * Every product facing in the store, drawn in a handful of draw calls.
 *
 * Bodies collapse into two instanced meshes (one box, one cylinder) because
 * the silhouette is the only thing that varies. Labels get one instanced mesh
 * per unique product, since each needs its own texture. A 400-facing store
 * costs about as much as a dozen ordinary meshes.
 */
export function ShelfProducts({
  slots,
  template,
}: {
  slots: Slot[];
  template: StoreTemplate;
}) {
  const boxSlots = useMemo(
    () => slots.filter((s) => FORM_DIMS[s.form].shape === "box"),
    [slots]
  );
  const cylSlots = useMemo(
    () => slots.filter((s) => FORM_DIMS[s.form].shape === "cyl"),
    [slots]
  );

  const byProduct = useMemo(() => {
    const map = new Map<string, { product: Product; slots: Slot[] }>();
    for (const slot of slots) {
      const entry = map.get(slot.product.id);
      if (entry) entry.slots.push(slot);
      else map.set(slot.product.id, { product: slot.product, slots: [slot] });
    }
    return [...map.values()];
  }, [slots]);

  return (
    <group>
      <Bodies slots={boxSlots} shape="box" color={template.palette.productBody} />
      <Bodies slots={cylSlots} shape="cyl" color={template.palette.productBody} />
      {byProduct.map(({ product, slots: own }) => (
        <Labels key={product.id} product={product} slots={own} />
      ))}
    </group>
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
      <meshStandardMaterial color={color} roughness={0.75} metalness={0.02} />
    </instancedMesh>
  );
}

function Labels({ product, slots }: { product: Product; slots: Slot[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const hoveredIndex = useRef(-1);
  const select = useShop((s) => s.select);
  const hover = useShop((s) => s.hover);

  const texture = useMemo(() => getLabelTexture(product), [product]);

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
    if (!mesh || !mesh.instanceColor) return;
    if (hoveredIndex.current === index) return;
    if (hoveredIndex.current >= 0) {
      mesh.setColorAt(hoveredIndex.current, WHITE);
    }
    if (index >= 0) mesh.setColorAt(index, HOVER);
    hoveredIndex.current = index;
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
        select(product);
      }}
    >
      <planeGeometry args={[1, 1]} />
      <meshStandardMaterial
        map={texture}
        roughness={0.55}
        transparent
        alphaTest={0.35}
        toneMapped={false}
      />
    </instancedMesh>
  );
}
