"use client";

import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { StoreTemplate } from "@/types";
import { CART, cartFrameGeometry } from "./geometry";
import { cartState } from "./cartState";
import { useShop } from "@/state/useShop";
import type { LookRef } from "./input";

const MAX_SPEED = 2.5;
const ACCEL = 4.4;
const BRAKE = 7;
const MAX_TURN = 2.9;

/** Camera sits behind and above the handle. */
export const CAM_BACK = 2.8;
/** High enough to see into the basket, which is the point of the whole rig. */
export const CAM_UP = 1.98;
/** Position spring. The heading spring is slower on purpose, so turns swing. */
const CAM_POS_LAMBDA = 6;
const CAM_YAW_LAMBDA = 3.4;

const forward = new THREE.Vector3();
const desired = new THREE.Vector3();
const lookAt = new THREE.Vector3();

function wrapAngle(a: number) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

function approach(current: number, target: number, maxDelta: number) {
  const d = target - current;
  return Math.abs(d) <= maxDelta ? target : current + Math.sign(d) * maxDelta;
}

/**
 * The trolley is the avatar and the camera rides behind it.
 *
 * Tap-to-move steers the cart to the tapped point; free roam drives it with
 * W/S for throttle and A/D to turn, which is how a cart actually behaves.
 * Dragging orbits the camera around the cart and decays back to centre once
 * you start moving again, so you can look at a rail without losing the road.
 */
export function CartPlayer({
  look,
  moveTarget,
  keys,
  clamp,
  spawn,
  heading,
  template,
}: {
  look: RefObject<LookRef>;
  moveTarget: RefObject<THREE.Vector3 | null>;
  keys: RefObject<Set<string>>;
  clamp: (v: THREE.Vector3) => THREE.Vector3;
  spawn: THREE.Vector3;
  heading: number;
  template: StoreTemplate;
}) {
  const { camera } = useThree();
  const group = useRef<THREE.Group>(null);
  const wheelRefs = useRef<(THREE.Mesh | null)[]>([]);

  const pos = useRef(new THREE.Vector3(spawn.x, 0, spawn.z));
  const yaw = useRef(heading);
  const speed = useRef(0);
  const turnRate = useRef(0);
  const camYaw = useRef(heading);
  const spin = useRef(0);
  const wobble = useRef(0);

  const mode = useShop((s) => s.mode);
  const selected = useShop((s) => s.selected);
  const cartOpen = useShop((s) => s.cartOpen);
  const markMoved = useShop((s) => s.markMoved);

  const frameGeo = useMemo(() => cartFrameGeometry(), []);
  const wheelGeo = useMemo(
    () => new THREE.CylinderGeometry(CART.wheelRadius, CART.wheelRadius, 0.032, 12),
    []
  );

  const wheelSlots = useMemo(() => {
    const hw = CART.width / 2 - 0.04;
    const hl = CART.length / 2 - 0.08;
    return [
      [-hw, hl],
      [hw, hl],
      [-hw, -hl],
      [hw, -hl],
    ] as const;
  }, []);

  useLayoutEffect(() => {
    pos.current.set(spawn.x, 0, spawn.z);
    yaw.current = heading;
    camYaw.current = heading;
    cartState.position.copy(pos.current);
    cartState.heading = heading;
  }, [spawn, heading]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const frozen = selected !== null || cartOpen;

    let targetSpeed = 0;
    let targetTurn = 0;

    if (!frozen && mode === "free") {
      moveTarget.current = null;
      const held = keys.current;
      const throttle = (held.has("w") ? 1 : 0) - (held.has("s") ? 1 : 0);
      const steer = (held.has("a") ? 1 : 0) - (held.has("d") ? 1 : 0);
      targetSpeed = throttle * MAX_SPEED * (held.has("shift") ? 1.45 : 1);
      targetTurn = steer * MAX_TURN * (throttle < 0 ? -1 : 1);
      if (throttle !== 0 || steer !== 0) markMoved();
    } else if (!frozen && moveTarget.current) {
      const target = moveTarget.current;
      const dx = target.x - pos.current.x;
      const dz = target.z - pos.current.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.22) {
        moveTarget.current = null;
      } else {
        // Local forward is -Z, so the heading that points at the target is
        // atan2(-dx, -dz).
        const wanted = Math.atan2(-dx, -dz);
        const error = wrapAngle(wanted - yaw.current);
        targetTurn = THREE.MathUtils.clamp(error * 3.2, -MAX_TURN, MAX_TURN);
        // Ease off the throttle mid-turn and again on the approach, so the
        // cart arcs into place instead of pirouetting.
        const straightness = 1 - Math.min(Math.abs(error) / 1.5, 0.8);
        targetSpeed = Math.min(MAX_SPEED * straightness, dist * 2.1);
        markMoved();
      }
    }

    const rate = Math.abs(targetSpeed) > Math.abs(speed.current) ? ACCEL : BRAKE;
    const prevSpeed = speed.current;
    speed.current = approach(speed.current, targetSpeed, rate * delta);
    turnRate.current = approach(turnRate.current, targetTurn, 9 * delta);

    // A trolley barely steers when it is not rolling.
    const grip = Math.min(Math.abs(speed.current) / 0.5, 1);
    yaw.current = wrapAngle(yaw.current + turnRate.current * grip * delta);

    forward.set(-Math.sin(yaw.current), 0, -Math.cos(yaw.current));
    pos.current.addScaledVector(forward, speed.current * delta);
    clamp(pos.current);

    cartState.position.copy(pos.current);
    cartState.heading = yaw.current;
    cartState.speed = speed.current;

    // ---- cart body ----
    const cart = group.current;
    if (cart) {
      cart.position.copy(pos.current);
      cart.rotation.y = yaw.current;
      // Lean out of the turn and squat under acceleration.
      const lean = THREE.MathUtils.clamp(turnRate.current * grip * 0.055, -0.1, 0.1);
      cart.rotation.z += (lean - cart.rotation.z) * Math.min(1, delta * 8);
      const accel = (speed.current - prevSpeed) / Math.max(delta, 0.0001);
      const squat = THREE.MathUtils.clamp(-accel * 0.006, -0.045, 0.045);
      cart.rotation.x += (squat - cart.rotation.x) * Math.min(1, delta * 7);

      cartState.loadPoint
        .set(0, CART.loadFloor, 0)
        .applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw.current)
        .add(pos.current);
    }

    // ---- wheels ----
    spin.current += (speed.current / CART.wheelRadius) * delta;
    wobble.current += delta * 13;
    wheelRefs.current.forEach((w, i) => {
      if (!w) return;
      w.rotation.y = spin.current;
      // The front-left caster is the one that never behaves.
      if (i === 0) w.rotation.x = Math.sin(wobble.current) * 0.14 * grip;
    });

    // ---- camera ----
    // Drag offsets the orbit; it unwinds once you are moving again.
    if (Math.abs(speed.current) > 0.3) {
      look.current.yaw *= Math.max(0, 1 - delta * 1.6);
    }
    const wantYaw = yaw.current + look.current.yaw;
    const t = 1 - Math.exp(-CAM_YAW_LAMBDA * delta);
    camYaw.current = wrapAngle(
      camYaw.current + wrapAngle(wantYaw - camYaw.current) * t
    );

    const pitch = THREE.MathUtils.clamp(look.current.pitch, -0.45, 0.55);
    desired.set(
      pos.current.x + Math.sin(camYaw.current) * CAM_BACK,
      0,
      pos.current.z + Math.cos(camYaw.current) * CAM_BACK
    );
    // The camera trails far enough behind to end up inside a wall or a rail
    // when the cart is near one. Same clamp as the cart, so it slides along
    // the obstruction instead of clipping through it.
    clamp(desired);
    desired.y = CAM_UP + pitch * 1.6;
    camera.position.lerp(desired, 1 - Math.exp(-CAM_POS_LAMBDA * delta));

    const lead = 1.3 * (speed.current / MAX_SPEED);
    lookAt.set(
      pos.current.x + forward.x * lead,
      0.92 + pitch * 0.9,
      pos.current.z + forward.z * lead
    );
    camera.lookAt(lookAt);

    const cam = camera as THREE.PerspectiveCamera;
    const targetFov = (cam.userData.baseFov ?? cam.fov) + Math.abs(speed.current) * 2.2;
    if (Math.abs(cam.fov - targetFov) > 0.02) {
      cam.fov += (targetFov - cam.fov) * Math.min(1, delta * 4);
      cam.updateProjectionMatrix();
    }
  });

  const accent = template.palette.accent;

  return (
    <group ref={group}>
      <mesh geometry={frameGeo} castShadow>
        <meshStandardMaterial color="#c9ced8" roughness={0.32} metalness={0.85} />
      </mesh>

      {/* Brand strip along the basket, so the cart belongs to this store. */}
      <mesh position={[0, CART.basketY + CART.basketH * 0.5, -CART.length / 2 - 0.012]}>
        <boxGeometry args={[CART.width * 0.72, 0.05, 0.014]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={1.7}
          toneMapped={false}
        />
      </mesh>

      {wheelSlots.map(([x, z], i) => (
        <group key={i} position={[x, CART.wheelRadius, z]} rotation={[0, 0, Math.PI / 2]}>
          <mesh
            ref={(m) => {
              wheelRefs.current[i] = m;
            }}
            geometry={wheelGeo}
          >
            <meshStandardMaterial color="#1c1e24" roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* A pool of light under the chassis keeps the cart attached to the floor.
          Any higher and it lights the basket from inside, which reads as a
          light sculpture rather than a trolley. */}
      <pointLight position={[0, 0.22, 0]} color={accent} intensity={1.4} distance={2.2} decay={2} />

      {/* Neutral light just over the basket, so the load stays readable in a
          room lit entirely by magenta and cyan. */}
      <pointLight
        position={[0, CART.handleY + 0.35, 0]}
        color="#e8eef8"
        intensity={2.1}
        distance={1.6}
        decay={2}
      />
    </group>
  );
}
