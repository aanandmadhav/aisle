"use client";

import { useMemo } from "react";
import { MeshReflectorMaterial } from "@react-three/drei";
import type { GondolaSpec, StoreBranding, StoreTemplate } from "@/types";
import { CEILING_HEIGHT, COUNTER, counterPose, type RoomBounds } from "./layout";
import { getBrandTexture, getSignTexture } from "./textures";
import { wasTap } from "./input";
import { useShop } from "@/state/useShop";

interface Props {
  template: StoreTemplate;
  room: RoomBounds;
  gondolas: GondolaSpec[];
  storeName: string;
  branding?: StoreBranding;
  onFloorPointerUp: (point: [number, number, number]) => void;
}

/** The band of a square logo file the wordmark actually occupies. */
const LOGO_BAND = { y: 0.3, h: 0.4 };

/**
 * Shell of the store: floor, walls, ceiling, tube lighting and signage.
 * Everything is a scaled box, so there is nothing to download.
 */
export function Room({
  template,
  room,
  gondolas,
  storeName,
  branding,
  onFloorPointerUp,
}: Props) {
  const p = template.palette;
  const neonA = p.neonA ?? "#fff6e8";
  const neonB = p.neonB ?? "#fff6e8";
  const width = room.maxX - room.minX;
  const depth = room.maxZ - room.minZ;
  const cx = (room.minX + room.maxX) / 2;
  const cz = (room.minZ + room.maxZ) / 2;
  const dark = Boolean(template.reflectiveFloor);
  const setCartOpen = useShop((s) => s.setCartOpen);

  const sign = useMemo(
    () => getSignTexture(storeName, p.accent, p.signageInk),
    [storeName, p.accent, p.signageInk]
  );

  // Merchant logos arrive as black artwork on transparency and half the
  // templates are night-time rooms, so the mark is painted through its own
  // alpha rather than asking for a second export.
  const inkOnWall = dark ? "#ffffff" : "#14161c";
  // The frieze is architecture, not signage. At full white it outshines the
  // neon it is supposed to sit behind, and bloom turns it into a smear.
  const inkOnFrieze = dark ? "#93a0b5" : "#2a2e38";
  // One mark per walkway, near enough. A single centred logo is invisible from
  // every aisle but the middle one, because the first rail is in the way.
  const friezeTiles = Math.max(3, Math.round(width / 3.2));
  const logoWall = useMemo(
    () =>
      branding?.logo
        ? getBrandTexture(branding.logo, {
            tint: inkOnFrieze,
            crop: LOGO_BAND,
            repeatX: friezeTiles,
          })
        : null,
    [branding?.logo, inkOnFrieze, friezeTiles]
  );
  const logoCounter = useMemo(
    () =>
      branding?.logo
        ? getBrandTexture(branding.logo, { tint: inkOnWall, crop: LOGO_BAND })
        : null,
    [branding?.logo, inkOnWall]
  );
  const art = useMemo(
    () => (branding?.wallArt ?? []).slice(0, 4).map((url) => getBrandTexture(url)),
    [branding?.wallArt]
  );

  const counter = useMemo(() => counterPose(room), [room]);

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

  // Artwork alternates walls so the room does not lean to one side.
  const artPanels = useMemo(
    () =>
      art.map((texture, i) => {
        const side = i % 2 === 0 ? -1 : 1;
        const run = i < 2 ? 0.34 : 0.66;
        return {
          texture,
          key: `art-${i}`,
          position: [
            side < 0 ? room.minX + 0.09 : room.maxX - 0.09,
            2.05,
            room.minZ + depth * run,
          ] as [number, number, number],
          rotationY: side < 0 ? Math.PI / 2 : -Math.PI / 2,
        };
      }),
    [art, room.minX, room.maxX, room.minZ, depth]
  );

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
        The mark on the far wall, which is the one surface a shopper faces for
        the whole walk in. Emissive rather than lit, so it reads at the far end
        of a dark room without adding a light the floor has to reflect.
      */}
      {logoWall && (
        <group position={[cx, 2.55, room.minZ + 0.08]}>
          {/*
            A frieze rather than one centred mark. Hung once in the middle it
            reads beautifully in plan and is behind a rail from every walkway a
            shopper actually stands in. Repeated, every aisle ends on the brand.
          */}
          <mesh>
            <planeGeometry args={[width, (width / friezeTiles) * LOGO_BAND.h]} />
            <meshBasicMaterial map={logoWall} transparent toneMapped={false} fog={false} />
          </mesh>
          <pointLight
            position={[0, -0.4, 1.4]}
            color={p.neonB ?? p.accent}
            intensity={dark ? 14 : 4}
            distance={13}
            decay={2}
          />
        </group>
      )}

      {artPanels.map((panel) => (
        <mesh
          key={panel.key}
          position={panel.position}
          rotation={[0, panel.rotationY, 0]}
        >
          <planeGeometry args={[2.1, 2.1]} />
          <meshBasicMaterial map={panel.texture} transparent toneMapped={false} />
        </mesh>
      ))}

      {/*
        Checkout counter, with the brand sign above it on the entrance wall.
        Putting the name on the far wall instead reads fine in plan and badly
        in perspective: it collides with every aisle header down the room.
      */}
      <group position={[counter.position.x, 0, counter.position.z]}>
        <mesh
          position={[0, COUNTER.height / 2, 0]}
          castShadow
          onPointerUp={() => {
            if (wasTap()) setCartOpen(true);
          }}
          onPointerOver={() => {
            document.body.style.cursor = "pointer";
          }}
          onPointerOut={() => {
            document.body.style.cursor = "";
          }}
        >
          <boxGeometry args={[COUNTER.width, COUNTER.height, COUNTER.depth]} />
          <meshStandardMaterial color={p.shelf} roughness={0.55} metalness={0.2} />
        </mesh>
        <mesh position={[0, COUNTER.height + 0.03, 0]}>
          <boxGeometry args={[COUNTER.width + 0.12, 0.06, COUNTER.depth + 0.12]} />
          <meshStandardMaterial color={p.shelfFrame} roughness={0.4} metalness={0.6} />
        </mesh>

        {/* Branding across the face the shopper walks up to. */}
        {logoCounter && (
          <mesh position={[0, 0.58, -COUNTER.depth / 2 - 0.01]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[2.05, 0.82]} />
            <meshBasicMaterial map={logoCounter} transparent toneMapped={false} />
          </mesh>
        )}

        {/* Light strip along the kick, on the side people approach from. */}
        <mesh position={[0, 0.14, -COUNTER.depth / 2 - 0.01]}>
          <boxGeometry args={[COUNTER.width - 0.1, 0.03, 0.02]} />
          <meshStandardMaterial
            color={p.accent}
            emissive={p.accent}
            emissiveIntensity={3.2}
            toneMapped={false}
          />
        </mesh>

        {/* Backlit halo above the till, so it is findable from down the room. */}
        <mesh position={[0, 2.1, 0.1]}>
          <boxGeometry args={[COUNTER.width + 0.3, 0.04, 0.04]} />
          <meshStandardMaterial
            color={p.neonB ?? p.accent}
            emissive={p.neonB ?? p.accent}
            emissiveIntensity={3.6}
            toneMapped={false}
          />
        </mesh>
        <pointLight position={[0, 1.7, -0.5]} color={p.accent} intensity={9} distance={7} decay={2} />
      </group>

      <mesh position={[counter.position.x, 2.35, room.maxZ - 0.09]} rotation={[0, Math.PI, 0]}>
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
