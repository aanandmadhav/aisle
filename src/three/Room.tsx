"use client";

import { useEffect, useMemo, useState } from "react";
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

/**
 * Reads a logo's own proportions rather than assuming them.
 *
 * Logo files arrive at every shape there is, and guessing the aspect is how
 * you end up stretching somebody's wordmark across their own shop wall. The
 * browser has the file cached by the time three asks for it, so this costs
 * nothing.
 */
function useImageAspect(url: string | undefined, fallback = 3) {
  const [aspect, setAspect] = useState(fallback);
  useEffect(() => {
    if (!url) return;
    let live = true;
    const image = new Image();
    image.onload = () => {
      if (live && image.height) setAspect(image.width / image.height);
    };
    image.src = url;
    return () => {
      live = false;
    };
  }, [url]);
  return aspect;
}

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
  const logo = useMemo(
    () =>
      branding?.logo
        ? getBrandTexture(branding.logo, { tint: branding.logoTint })
        : null,
    [branding?.logo, branding?.logoTint]
  );
  const logoAspect = useImageAspect(branding?.logo);
  // Hung alternately down the two side walls, evenly spaced, so the room does
  // not lean and no panel lands behind a rail end.
  const artPanels = useMemo(() => {
    const urls = (branding?.wallArt ?? []).slice(0, 6);
    return urls.map((url, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      const slot = Math.floor(i / 2);
      const perSide = Math.ceil(urls.length / 2);
      const run = (slot + 1) / (perSide + 1);
      return {
        url,
        key: `art-${i}`,
        position: [
          side < 0 ? room.minX + 0.1 : room.maxX - 0.1,
          2.05,
          room.minZ + depth * run,
        ] as [number, number, number],
        rotationY: side < 0 ? Math.PI / 2 : -Math.PI / 2,
      };
    });
  }, [branding?.wallArt, room.minX, room.maxX, room.minZ, depth]);

  // Wide enough that every walkway ends on part of the mark, which is what a
  // shop does with a wall. One small centred logo is hidden behind the first
  // rail from everywhere except the middle aisle.
  // Capped by height, not width, or a square logo grows through the ceiling.
  const wallLogoWidth = Math.min(width * 0.42, 1.6 * logoAspect);
  const wallLogoHeight = wallLogoWidth / logoAspect;
  const counterLogoWidth = COUNTER.width * 0.86;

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
      {logo && (
        <group position={[cx, 2.05, room.minZ + 0.08]}>
          <mesh>
            <planeGeometry args={[wallLogoWidth, wallLogoHeight]} />
            {/*
              Fogged and multiplied down on purpose. At full white with fog off
              it stopped reading as paint on a wall and started reading as a
              sign hovering in the room.
            */}
            <meshBasicMaterial
              map={logo}
              color={dark ? "#9aa4b4" : "#ffffff"}
              transparent
              toneMapped={false}
            />
          </mesh>
          <pointLight
            position={[0, -0.2, 1.6]}
            color={p.neonB ?? p.accent}
            intensity={dark ? 14 : 4}
            distance={14}
            decay={2}
          />
        </group>
      )}

      {artPanels.map((panel) => (
        <ArtPanel
          key={panel.key}
          url={panel.url}
          position={panel.position}
          rotationY={panel.rotationY}
          accent={p.neonB ?? p.accent}
          dark={dark}
        />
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
        {logo && (
          <mesh position={[0, 0.56, -COUNTER.depth / 2 - 0.01]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[counterLogoWidth, counterLogoWidth / logoAspect]} />
            <meshBasicMaterial map={logo} transparent toneMapped={false} />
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

/**
 * One piece of merchant artwork on a wall, hung at its own proportions.
 *
 * Sized by height first: these arrive as anything from a square to a long
 * banner, and a panel that fits the wall but not the ceiling is worse than a
 * small one. Lit rather than emissive, with a backing plate, so it reads as
 * something hung in the room instead of a hole cut in the wall.
 */
function ArtPanel({
  url,
  position,
  rotationY,
  accent,
  dark,
}: {
  url: string;
  position: [number, number, number];
  rotationY: number;
  accent: string;
  dark: boolean;
}) {
  const texture = useMemo(() => getBrandTexture(url), [url]);
  const aspect = useImageAspect(url, 1.5);
  const width = Math.min(5, 2.2 * aspect);
  const height = width / aspect;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0, -0.02]}>
        <planeGeometry args={[width + 0.16, height + 0.16]} />
        <meshBasicMaterial color="#05070c" />
      </mesh>
      <mesh>
        <planeGeometry args={[width, height]} />
        {/* Multiplied down: at full white these outshine the neon they hang in. */}
        <meshBasicMaterial
          map={texture}
          color={dark ? "#aeb7c6" : "#ffffff"}
          transparent
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, height / 2 + 0.16, 0.04]}>
        <boxGeometry args={[width * 0.8, 0.025, 0.025]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={3}
          toneMapped={false}
        />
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
