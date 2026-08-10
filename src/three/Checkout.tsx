"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { StoreTemplate } from "@/types";
import { COUNTER_RANGE, counterPose, type RoomBounds } from "./layout";
import { cartState } from "./cartState";
import { useShop } from "@/state/useShop";

/**
 * Turns the counter into the place you finish.
 *
 * Proximity rather than a hit test: the shopper is pushing a trolley, and
 * asking them to aim a tap at a box while driving is worse than simply
 * noticing that they have arrived.
 *
 * The floor marker only lights once there is something in the basket, so an
 * empty-handed shopper is never nagged toward a till.
 */
export function Checkout({
  room,
  template,
}: {
  room: RoomBounds;
  template: StoreTemplate;
}) {
  const pose = useMemo(() => counterPose(room), [room]);
  const setAtCounter = useShop((s) => s.setAtCounter);
  const hasItems = useShop((s) => s.cart.length > 0);

  const near = useRef(false);
  const ring = useRef<THREE.Mesh>(null);
  const glow = useRef(0);

  useFrame((state, delta) => {
    const dx = cartState.position.x - pose.facing.x;
    const dz = cartState.position.z - pose.facing.z;
    const within = Math.hypot(dx, dz) < COUNTER_RANGE;

    if (within !== near.current) {
      near.current = within;
      setAtCounter(within);
    }

    const mesh = ring.current;
    if (!mesh) return;

    // Fade rather than toggle: a marker that pops on the frame an item lands
    // in the basket reads as a bug.
    const target = hasItems ? 1 : 0;
    glow.current += (target - glow.current) * Math.min(1, delta * 3.2);
    mesh.visible = glow.current > 0.02;

    const pulse = 0.86 + Math.sin(state.clock.elapsedTime * 2.1) * 0.06;
    mesh.scale.setScalar(pulse);
    const material = mesh.material as THREE.MeshBasicMaterial;
    material.opacity = glow.current * (within ? 0.16 : 0.42);
  });

  return (
    <mesh
      ref={ring}
      visible={false}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[pose.facing.x, 0.015, pose.facing.z - 0.35]}
    >
      <ringGeometry args={[0.72, 0.94, 48]} />
      <meshBasicMaterial
        color={template.palette.accent}
        transparent
        opacity={0}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}
