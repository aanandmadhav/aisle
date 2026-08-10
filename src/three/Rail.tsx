"use client";

import { useMemo } from "react";
import type { GondolaSpec, StoreTemplate } from "@/types";
import { getSignTexture } from "./textures";

/**
 * A double-sided garment rail: black steel uprights, a hanging bar each side,
 * a low plinth for folded stacks, and a neon strip along the plinth edge that
 * does most of the lighting work in this template.
 */
export function Rail({
  spec,
  template,
}: {
  spec: GondolaSpec;
  template: StoreTemplate;
}) {
  const rail = template.rail!;
  const p = template.palette;
  const neonA = p.neonA ?? p.accent;
  const neonB = p.neonB ?? p.accent;

  const length = spec.zEnd - spec.zStart;
  const cz = (spec.zStart + spec.zEnd) / 2;
  const postTop = rail.barHeight + 0.34;
  const barX = spec.depth / 2 - 0.07;

  // Alternate the strip colour per run so the room reads as two light sources.
  const strip = spec.index % 2 === 0 ? neonA : neonB;

  const sign = useMemo(
    () => getSignTexture(spec.collection.title, "#0c0e13", p.signageInk),
    [spec.collection.title, p.signageInk]
  );

  return (
    <group position={[spec.x, 0, cz]}>
      {/* Plinth for folded stock. */}
      <mesh position={[0, rail.plinthHeight / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[rail.plinthDepth * 2, rail.plinthHeight, length]} />
        <meshStandardMaterial color={p.shelf} roughness={0.62} metalness={0.08} />
      </mesh>

      {/* Neon under the plinth lip. This is the light, not a decoration. */}
      {[1, -1].map((side) => (
        <mesh
          key={`glow-${side}`}
          position={[side * (rail.plinthDepth + 0.012), rail.plinthHeight - 0.07, 0]}
        >
          <boxGeometry args={[0.022, 0.05, length - 0.3]} />
          <meshStandardMaterial
            color={strip}
            emissive={strip}
            emissiveIntensity={3.4}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* Wash light over the garments. Emissive strips glow but light nothing. */}
      {[-0.28, 0.28].map((t, i) => (
        <pointLight
          key={`wash-${i}`}
          position={[0, rail.barHeight + 0.55, t * length]}
          color="#cfd8e6"
          intensity={13}
          distance={7.5}
          decay={2}
        />
      ))}

      {/* Uprights. */}
      {[-1, 1].map((end) => (
        <mesh
          key={`post-${end}`}
          position={[0, postTop / 2, (end * (length - 0.2)) / 2]}
          castShadow
        >
          <boxGeometry args={[0.085, postTop, 0.085]} />
          <meshStandardMaterial color={p.shelfFrame} roughness={0.35} metalness={0.75} />
        </mesh>
      ))}

      {/* Cross members carrying the hanging bars. */}
      {[-1, 1].map((end) => (
        <mesh
          key={`arm-${end}`}
          position={[0, rail.barHeight + 0.02, (end * (length - 0.2)) / 2]}
          castShadow
        >
          <boxGeometry args={[barX * 2 + 0.09, 0.05, 0.05]} />
          <meshStandardMaterial color={p.shelfFrame} roughness={0.35} metalness={0.75} />
        </mesh>
      ))}

      {/* The bars themselves. */}
      {[1, -1].map((side) => (
        <mesh
          key={`bar-${side}`}
          position={[side * barX, rail.barHeight, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[0.019, 0.019, length - 0.18, 10]} />
          <meshStandardMaterial color="#5c626d" roughness={0.28} metalness={0.9} />
        </mesh>
      ))}

      {/* Header, readable from both walkways. */}
      {[1, -1].map((side) => (
        <group key={`sign-${side}`}>
          <mesh
            position={[side * (spec.depth / 2 + 0.02), postTop + 0.3, 0]}
            rotation={[0, (side * Math.PI) / 2, 0]}
          >
            <planeGeometry
              args={[Math.min(length * 0.5, 3.2), Math.min(length * 0.5, 3.2) * 0.156]}
            />
            <meshBasicMaterial map={sign} toneMapped={false} transparent />
          </mesh>
          <mesh
            position={[side * (spec.depth / 2 + 0.015), postTop + 0.16, 0]}
          >
            <boxGeometry args={[0.014, 0.012, Math.min(length * 0.5, 3.2)]} />
            <meshStandardMaterial
              color={strip}
              emissive={strip}
              emissiveIntensity={3}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
