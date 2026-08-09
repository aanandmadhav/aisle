"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { EYE_HEIGHT } from "./layout";
import { useShop } from "@/state/useShop";

export interface LookRef {
  yaw: number;
  pitch: number;
}

const WALK_SPEED = 2.7;
const GLIDE_RATE = 4.2;

/**
 * One controller for both movement modes.
 *
 * Point mode is the default because it is the only model that works on a
 * phone without a virtual joystick. Free mode is the same camera with WASD
 * and pointer lock bolted on, so switching never feels like a different app.
 */
export function Player({
  look,
  moveTarget,
  keys,
  clamp,
  spawn,
}: {
  look: RefObject<LookRef>;
  moveTarget: RefObject<THREE.Vector3 | null>;
  keys: RefObject<Set<string>>;
  clamp: (v: THREE.Vector3) => THREE.Vector3;
  spawn: THREE.Vector3;
}) {
  const { camera } = useThree();
  const position = useRef(spawn.clone());
  const bob = useRef(0);
  const mode = useShop((s) => s.mode);
  const selected = useShop((s) => s.selected);
  const cartOpen = useShop((s) => s.cartOpen);
  const markMoved = useShop((s) => s.markMoved);

  useLayoutEffect(() => {
    camera.rotation.order = "YXZ";
    camera.position.copy(spawn);
    position.current.copy(spawn);
  }, [camera, spawn]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const pos = position.current;
    const frozen = selected !== null || cartOpen;
    let speed = 0;

    camera.rotation.set(look.current.pitch, look.current.yaw, 0);

    if (!frozen && mode === "free") {
      moveTarget.current = null;
      const held = keys.current;
      const forward = (held.has("w") ? 1 : 0) - (held.has("s") ? 1 : 0);
      const strafe = (held.has("d") ? 1 : 0) - (held.has("a") ? 1 : 0);

      if (forward !== 0 || strafe !== 0) {
        const yaw = look.current.yaw;
        const sprint = held.has("shift") ? 1.7 : 1;
        const step = WALK_SPEED * sprint * delta;
        const dir = new THREE.Vector3(
          -Math.sin(yaw) * forward + Math.cos(yaw) * strafe,
          0,
          -Math.cos(yaw) * forward - Math.sin(yaw) * strafe
        ).normalize();
        pos.addScaledVector(dir, step);
        speed = WALK_SPEED * sprint;
        markMoved();
      }
    } else if (!frozen && moveTarget.current) {
      const target = moveTarget.current;
      const flat = new THREE.Vector3(target.x, pos.y, target.z);
      const distance = flat.distanceTo(pos);
      if (distance < 0.08) {
        moveTarget.current = null;
      } else {
        const t = 1 - Math.exp(-GLIDE_RATE * delta);
        pos.lerp(flat, t);
        speed = Math.min(distance * GLIDE_RATE, WALK_SPEED * 1.6);
      }
    }

    clamp(pos);

    bob.current += speed * delta * 3.4;
    const sway = speed > 0.05 ? Math.sin(bob.current) * 0.014 : 0;
    camera.position.set(pos.x, EYE_HEIGHT + sway, pos.z);
  });

  return null;
}
