"use client";

import { useMemo } from "react";
import { MeshReflectorMaterial } from "@react-three/drei";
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
 * Shell of the store: floor, walls, ceiling, tube lighting and signage.
 * Everything is a scaled box, so there is nothing to download.
 */
export function Room({ template, room, gondolas, storeName, onFloorPointerUp }: Props) {
  const p = template.palette;
  const neonA = p.neonA ?? "#fff6e8";
  const neonB = p.neonB ?? "#fff6e8";
  const width = room.maxX - room.minX;
  const depth = room.maxZ - room.minZ;
  const cx = (room.minX + room.maxX) / 2;
  const cz = (room.minZ + room.maxZ) / 2;

  const sign = useMemo(
    () => getSignTexture(storeName, p.accent, p.signageInk),
    [storeName, p.accent, p.signageInk]
  );

  // One tube down the middle of each walkway.
  const walkways = useMemo(() => {
    const xs: number[] = [];
    for (let i = 0; i <= gondolas.length; i++) {
      const left = gondolas[i - 1]?.x ?? room.minX + 1.1;
      const right = gondolas[i]?.x ?? room.maxX - 1.1;
      xs.push((left + right) / 2);
    }
    return xs;
  }, [gondolas, room.minX, room.maxX]);

  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[cx, 0, cz]}
        onPointerUp={(e) => onFloorPointerUp([e.point.x, e.point.y, e.point.z])}
      >
        <planeGeometry args={[width, depth]} />
        {template.reflectiveFloor ? (
          <MeshReflectorMaterial
            color={p.floor}
            resolution={512}
            mixBlur={1.1}
            mixStrength={26}
            blur={[380, 90]}
            mirror={0.55}
            depthScale={0.9}
            minDepthThreshold={0.3}
            maxDepthThreshold={1.2}
            roughness={0.72}
            metalness={0.4}
          />
        ) : (
          <meshStandardMaterial color={p.floor} roughness={0.92} />
        )}
      </mesh>

      <mesh rotation={[Math.PI / 2, 0, 0]} position={[cx, CEILING_HEIGHT, cz]}>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color={p.ceiling} roughness={1} />
      </mesh>

      {/* Tube lighting. In the dark templates this is most of the light. */}
      {walkways.map((x, i) => {
        const colour = i % 2 === 0 ? neonA : neonB;
        return (
          <group key={`tube-${i}`}>
            <mesh position={[x, CEILING_HEIGHT - 0.08, cz]}>
              <boxGeometry args={[0.16, 0.05, depth - 2.6]} />
              <meshStandardMaterial
                color={colour}
                emissive={colour}
                emissiveIntensity={4.2}
                toneMapped={false}
              />
            </mesh>
            {/* A soft pool of light under each tube, so the floor is not flat. */}
            <pointLight
              position={[x, CEILING_HEIGHT - 0.5, cz]}
              color={colour}
              intensity={template.reflectiveFloor ? 26 : 8}
              distance={16}
              decay={2}
            />
          </group>
        );
      })}

      <Wall position={[cx, CEILING_HEIGHT / 2, room.minZ]} args={[width, CEILING_HEIGHT, 0.12]} color={p.wall} />
      <Wall position={[cx, CEILING_HEIGHT / 2, room.maxZ]} args={[width, CEILING_HEIGHT, 0.12]} color={p.wall} />
      <Wall position={[room.minX, CEILING_HEIGHT / 2, cz]} args={[0.12, CEILING_HEIGHT, depth]} color={p.wall} />
      <Wall position={[room.maxX, CEILING_HEIGHT / 2, cz]} args={[0.12, CEILING_HEIGHT, depth]} color={p.wall} />

      {/*
        Checkout counter, with the brand sign above it on the entrance wall.
        Putting the name on the far wall instead reads fine in plan and badly
        in perspective: it collides with every aisle header down the room.
      */}
      <group position={[room.maxX - 2.4, 0, room.maxZ - 2.6]}>
        <mesh position={[0, 0.5, 0]} castShadow>
          <boxGeometry args={[2.4, 1, 0.75]} />
          <meshStandardMaterial color={p.shelf} roughness={0.55} metalness={0.2} />
        </mesh>
        <mesh position={[0, 1.03, 0]}>
          <boxGeometry args={[2.52, 0.06, 0.87]} />
          <meshStandardMaterial color={p.shelfFrame} roughness={0.4} metalness={0.6} />
        </mesh>
        <mesh position={[0, 0.14, 0.39]}>
          <boxGeometry args={[2.3, 0.03, 0.02]} />
          <meshStandardMaterial
            color={p.accent}
            emissive={p.accent}
            emissiveIntensity={3.2}
            toneMapped={false}
          />
        </mesh>
        <pointLight position={[0, 1.7, 0.5]} color={p.accent} intensity={9} distance={7} decay={2} />
      </group>

      <mesh position={[room.maxX - 2.4, 2.35, room.maxZ - 0.09]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[3.4, 3.4 * 0.156]} />
        <meshBasicMaterial map={sign} toneMapped={false} transparent />
      </mesh>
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
