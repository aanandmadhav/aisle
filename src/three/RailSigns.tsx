"use client";

import { useMemo } from "react";
import * as THREE from "three";
import type { RailSegment, Slot, StoreTemplate } from "@/types";
import { getRailSignTexture, getSizeTagTexture } from "./textures";

const dummy = new THREE.Object3D();

/** Height of the style header above the hanging bar. */
const SIGN_LIFT = 0.3;
const SIGN_MAX_WIDTH = 1.5;
const SIGN_RATIO = 200 / 900;

/**
 * The signage that turns a rail into a shop: a header naming each style and
 * who it is cut for, and a swing ticket on every garment carrying its size.
 */
export function RailSigns({
  segments,
  template,
}: {
  segments: RailSegment[];
  template: StoreTemplate;
}) {
  const rail = template.rail;
  if (!rail || segments.length === 0) return null;

  return (
    <group>
      {segments.map((segment) => {
        const span = segment.zEnd - segment.zStart;
        const width = Math.min(Math.max(span, 0.75), SIGN_MAX_WIDTH);
        const texture = getRailSignTexture(
          segment.product.title,
          segment.audience,
          template.palette.signageInk,
          template.palette.neonB ?? template.palette.accent
        );

        return (
          <mesh
            key={segment.id}
            position={[
              segment.x,
              rail.barHeight + SIGN_LIFT,
              (segment.zStart + segment.zEnd) / 2,
            ]}
            rotation={[0, segment.rotationY, 0]}
          >
            <planeGeometry args={[width, width * SIGN_RATIO]} />
            <meshBasicMaterial map={texture} toneMapped={false} transparent />
          </mesh>
        );
      })}
    </group>
  );
}

/**
 * Size tickets, batched by label. A store only has a handful of distinct
 * sizes, so this is a few draw calls no matter how many garments hang.
 */
export function SizeTags({ slots }: { slots: Slot[] }) {
  const groups = useMemo(() => {
    const map = new Map<string, Slot[]>();
    for (const slot of slots) {
      const label = slot.variant?.title;
      if (!label) continue;
      const list = map.get(label);
      if (list) list.push(slot);
      else map.set(label, [slot]);
    }
    return [...map.entries()];
  }, [slots]);

  return (
    <group>
      {groups.map(([label, own]) => (
        <TagBatch key={label} label={label} slots={own} />
      ))}
    </group>
  );
}

function TagBatch({ label, slots }: { label: string; slots: Slot[] }) {
  const texture = useMemo(() => getSizeTagTexture(label), [label]);

  const matrices = useMemo(() => {
    return slots.map((slot) => {
      dummy.position.set(...slot.position);
      dummy.rotation.set(0, slot.rotationY, 0);
      dummy.scale.set(1, 1, 1);
      // Sit the ticket proud of the chest, just below the collar.
      dummy.translateZ(0.038);
      dummy.position.y += 0.115;
      dummy.scale.set(0.088, 0.088 * (88 / 128), 1);
      dummy.updateMatrix();
      return dummy.matrix.clone();
    });
  }, [slots]);

  return (
    <instancedMesh
      args={[undefined, undefined, matrices.length]}
      frustumCulled={false}
      ref={(mesh) => {
        if (!mesh) return;
        matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
      }}
    >
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={texture} toneMapped={false} transparent depthWrite={false} />
    </instancedMesh>
  );
}
