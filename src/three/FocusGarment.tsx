"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { teeGeometry } from "./geometry";
import { useShop } from "@/state/useShop";

const OUT = new THREE.Vector3();

/**
 * The garment you are looking at, lifted off the rail.
 *
 * A modal covering the store breaks the illusion at the exact moment the
 * shopper is most engaged. Taking the shirt off the rail instead keeps them
 * inside the room, and gives the camera something real to move towards.
 */
export function FocusGarment() {
  const product = useShop((s) => s.selected);
  const pose = useShop((s) => s.focusPose);
  const mesh = useRef<THREE.Mesh>(null);
  const t = useRef(0);
  const clock = useRef(0);

  const geo = useMemo(() => teeGeometry(), []);
  const colour = useMemo(
    () => new THREE.Color(product?.labelColor ?? "#6b7079"),
    [product]
  );

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const active = Boolean(product && pose);
    t.current = THREE.MathUtils.clamp(
      t.current + (active ? delta / 0.42 : -delta / 0.28),
      0,
      1
    );

    const m = mesh.current;
    if (!m) return;
    if (t.current <= 0.001 || !pose) {
      m.visible = false;
      return;
    }

    clock.current += delta;
    // Ease out, so it leaves the rail quickly and arrives softly.
    const e = 1 - Math.pow(1 - t.current, 3);

    OUT.set(Math.sin(pose.rotationY), 0, Math.cos(pose.rotationY));
    m.visible = true;
    m.position.set(...pose.position).addScaledVector(OUT, e * 0.3);
    m.position.y += e * 0.06;
    // A hanging garment turns on its hanger; it does not spin like a trophy.
    m.rotation.set(0, pose.rotationY + Math.sin(clock.current * 1.05) * 0.13 * e, 0);
    m.scale.setScalar(0.9 + e * 0.35);

    (m.material as THREE.MeshStandardMaterial).color.copy(colour);
  });

  if (!pose) return null;

  // No extra light here on purpose. The rail wash already reaches the garment,
  // and a dedicated spot on top of it blew every colour out to white.
  return (
    <mesh ref={mesh} geometry={geo} castShadow visible={false}>
      <meshStandardMaterial roughness={0.84} metalness={0.02} />
    </mesh>
  );
}
