"use client";

import { useMemo } from "react";
import type { GondolaSpec, StoreTemplate } from "@/types";
import { CEILING_HEIGHT, type RoomBounds } from "./layout";
import { getSignTexture } from "./textures";

interface Props {
  template: StoreTemplate;
  room: RoomBounds;
  gondolas: GondolaSpec[];
  storeName: string;
  onFloorPointerUp: (point: [number, number, number]) => void;
}

/**
 * Shell of the store: floor, four walls, ceiling, light strips and the
 * entrance sign. Everything is a scaled box, so there is nothing to download.
 */
export function Room({ template, room, gondolas, storeName, onFloorPointerUp }: Props) {
  const p = template.palette;
  const width = room.maxX - room.minX;
  const depth = room.maxZ - room.minZ;
  const cx = (room.minX + room.maxX) / 2;
  const cz = (room.minZ + room.maxZ) / 2;

  const sign = useMemo(
    () => getSignTexture(storeName, p.accent, p.signageInk),
    [storeName, p.accent, p.signageInk]
  );

  // One glowing strip down the middle of each walkway.
  const strips = useMemo(() => {
    const xs: number[] = [];
    for (let i = 0; i <= gondolas.length; i++) {
      const left = gondolas[i - 1]?.x ?? room.minX + 0.9;
      const right = gondolas[i]?.x ?? room.maxX - 0.9;
      xs.push((left + right) / 2);
    }
    return xs;
  }, [gondolas, room.minX, room.maxX]);

  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[cx, 0, cz]}
        receiveShadow
        onPointerUp={(e) => {
          onFloorPointerUp([e.point.x, e.point.y, e.point.z]);
        }}
      >
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color={p.floor} roughness={0.92} metalness={0} />
      </mesh>

      {/* Runner down each walkway, so the eye reads a path. */}
      {strips.map((x, i) => (
        <mesh key={`runner-${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.004, cz]}>
          <planeGeometry args={[1.9, depth - 1.2]} />
          <meshStandardMaterial color={p.floorAccent} roughness={0.95} />
        </mesh>
      ))}

      <mesh rotation={[Math.PI / 2, 0, 0]} position={[cx, CEILING_HEIGHT, cz]}>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color={p.ceiling} roughness={1} />
      </mesh>

      {strips.map((x, i) => (
        <mesh key={`strip-${i}`} position={[x, CEILING_HEIGHT - 0.06, cz]}>
          <boxGeometry args={[0.34, 0.05, depth - 2.4]} />
          <meshStandardMaterial
            color="#ffffff"
            emissive="#fff6e8"
            emissiveIntensity={1.4}
            toneMapped={false}
          />
        </mesh>
      ))}

      <Wall position={[cx, CEILING_HEIGHT / 2, room.minZ]} args={[width, CEILING_HEIGHT, 0.12]} color={p.wall} />
      <Wall position={[cx, CEILING_HEIGHT / 2, room.maxZ]} args={[width, CEILING_HEIGHT, 0.12]} color={p.wall} />
      <Wall position={[room.minX, CEILING_HEIGHT / 2, cz]} args={[0.12, CEILING_HEIGHT, depth]} color={p.wall} />
      <Wall position={[room.maxX, CEILING_HEIGHT / 2, cz]} args={[0.12, CEILING_HEIGHT, depth]} color={p.wall} />

      {/* Store name on the far wall, facing the entrance. */}
      <mesh position={[cx, 3.12, room.minZ + 0.08]}>
        <planeGeometry args={[Math.min(width * 0.42, 4.4), Math.min(width * 0.42, 4.4) * 0.156]} />
        <meshBasicMaterial map={sign} toneMapped={false} />
      </mesh>

      {/* Checkout counter by the entrance. */}
      <group position={[room.maxX - 2.2, 0, room.maxZ - 2.4]}>
        <mesh position={[0, 0.5, 0]} castShadow>
          <boxGeometry args={[2.2, 1, 0.7]} />
          <meshStandardMaterial color={p.accent} roughness={0.7} />
        </mesh>
        <mesh position={[0, 1.02, 0]}>
          <boxGeometry args={[2.32, 0.06, 0.82]} />
          <meshStandardMaterial color={p.shelf} roughness={0.5} />
        </mesh>
      </group>
    </group>
  );
}

function Wall({
  position,
  args,
  color,
}: {
  position: [number, number, number];
  args: [number, number, number];
  color: string;
}) {
  return (
    <mesh position={position} receiveShadow>
      <boxGeometry args={args} />
      <meshStandardMaterial color={color} roughness={1} />
    </mesh>
  );
}
