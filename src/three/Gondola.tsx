"use client";

import { useMemo } from "react";
import type { GondolaSpec, StoreTemplate } from "@/types";
import { BOARD_THICKNESS, gondolaHeight } from "./layout";
import { getSignTexture } from "./textures";

/**
 * One double-sided shelf run. Built entirely from scaled boxes so a merchant
 * can switch category without any new geometry being downloaded.
 */
export function Gondola({
  spec,
  template,
}: {
  spec: GondolaSpec;
  template: StoreTemplate;
}) {
  const p = template.palette;
  const { levels, levelHeight, baseHeight, boardDepth } = template.aisle;
  const length = spec.zEnd - spec.zStart;
  const height = gondolaHeight(template);
  const cz = (spec.zStart + spec.zEnd) / 2;

  const sign = useMemo(
    () => getSignTexture(spec.collection.title, p.accent, p.signageInk),
    [spec.collection.title, p.accent, p.signageInk]
  );

  const boards = useMemo(() => {
    const out: { y: number; side: 1 | -1 }[] = [];
    for (let level = 0; level < levels; level++) {
      const y = baseHeight + level * levelHeight;
      out.push({ y, side: 1 }, { y, side: -1 });
    }
    return out;
  }, [levels, levelHeight, baseHeight]);

  return (
    <group position={[spec.x, 0, cz]}>
      {/* Kick plate. */}
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
        <boxGeometry args={[spec.depth, 0.12, length]} />
        <meshStandardMaterial color={p.shelfFrame} roughness={0.8} />
      </mesh>

      {/* Spine, hides the far side and gives products something to sit against. */}
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.1, height, length]} />
        <meshStandardMaterial color={p.shelfBack} roughness={0.85} />
      </mesh>

      {/* End caps, kept short so they never wall off the view down an aisle. */}
      {[-1, 1].map((end) => (
        <mesh
          key={end}
          position={[0, 0.62, (end * length) / 2]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[spec.depth, 1.24, 0.06]} />
          <meshStandardMaterial color={p.accent} roughness={0.7} />
        </mesh>
      ))}

      {/* Upright posts at each end, so the fixture still reads as built. */}
      {[-1, 1].map((end) => (
        <mesh
          key={`post-${end}`}
          position={[0, height / 2, (end * length) / 2]}
          castShadow
        >
          <boxGeometry args={[0.11, height, 0.09]} />
          <meshStandardMaterial color={p.shelfBack} roughness={0.85} />
        </mesh>
      ))}

      {boards.map(({ y, side }, i) => (
        <mesh
          key={i}
          position={[side * (0.05 + boardDepth / 2), y, 0]}
          receiveShadow
        >
          <boxGeometry args={[boardDepth, BOARD_THICKNESS, length - 0.12]} />
          <meshStandardMaterial color={p.shelf} roughness={0.6} />
        </mesh>
      ))}

      {/* Price rail along the front edge of each board. */}
      {boards.map(({ y, side }, i) => (
        <mesh
          key={`rail-${i}`}
          position={[side * (0.05 + boardDepth - 0.01), y + 0.03, 0]}
        >
          <boxGeometry args={[0.02, 0.05, length - 0.12]} />
          <meshStandardMaterial color={p.shelfFrame} roughness={0.5} />
        </mesh>
      ))}

      {/* Category header, readable from both walkways. */}
      {[1, -1].map((side) => (
        <mesh
          key={`sign-${side}`}
          position={[side * (spec.depth / 2 + 0.01), height + 0.28, 0]}
          rotation={[0, (side * Math.PI) / 2, 0]}
        >
          <planeGeometry args={[Math.min(length * 0.55, 3.4), Math.min(length * 0.55, 3.4) * 0.156]} />
          <meshBasicMaterial map={sign} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}
