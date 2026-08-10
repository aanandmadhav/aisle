"use client";

import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { StoreTemplate } from "@/types";
import { CART, cartFrameGeometry } from "./geometry";
import { cartState } from "./cartState";
import { isSprinting, moveInput, view } from "./controls";
import { useShop } from "@/state/useShop";

const MAX_SPEED = 2.5;
const ACCEL = 4.6;
const BRAKE = 7.5;
/** How fast the cart swings to face where it is going. */
const TURN_RATE = 5.5;

/** Point the camera orbits, measured up from the floor at the cart. */
const FOCUS_HEIGHT = 1.02;
/** Camera catch-up. Fast enough to feel attached, slow enough to breathe. */
const CAM_LAMBDA = 9;
/** Never let the camera drop below this, whatever the pitch. */
const CAM_MIN_HEIGHT = 0.55;
/** Above this the camera is over the fixtures, so it stops being pushed out. */
const FIXTURE_TOP = 2.5;

/** Distance and height used to compose the very first frame. */
export const CAM_BACK = 3.1;
export const CAM_UP = 1.9;

/** How far out from the rail the camera sits when framing a garment. */
const FOCUS_DISTANCE = 1.95;
/**
 * Where the garment should sit in frame, in normalised device coordinates, so
 * the details panel has room. Landscape parks it left of centre, portrait
 * parks it high. Converted to a world offset from the live field of view, so
 * it lands in the same spot on any viewport instead of drifting off the edge.
 */
const FOCUS_NDC_X = -0.4;
const FOCUS_NDC_Y = 0.34;

const forward = new THREE.Vector3();
const desired = new THREE.Vector3();
const focus = new THREE.Vector3();
const lookAt = new THREE.Vector3();
const outward = new THREE.Vector3();
const viewDir = new THREE.Vector3();
const sideways = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

function wrapAngle(a: number) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

function approach(current: number, target: number, maxDelta: number) {
  const d = target - current;
  return Math.abs(d) <= maxDelta ? target : current + Math.sign(d) * maxDelta;
}

/**
 * The trolley is the avatar; the camera orbits it.
 *
 * Movement is camera-relative, which is what every third-person game does and
 * what makes a single stick or WASD legible: W drives away from the camera, D
 * drives to its right, and the cart turns to face wherever it is heading. The
 * camera angle is changed by dragging and by nothing else, and it never snaps
 * back on its own, so looking at a rail and then driving does not fight you.
 */
export function CartPlayer({
  moveTarget,
  clamp,
  spawn,
  heading,
  template,
}: {
  moveTarget: RefObject<THREE.Vector3 | null>;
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
  const angular = useRef(0);
  const spin = useRef(0);
  const wobble = useRef(0);

  const selected = useShop((s) => s.selected);
  const focusPose = useShop((s) => s.focusPose);
  const cartOpen = useShop((s) => s.cartOpen);
  const markMoved = useShop((s) => s.markMoved);
  const size = useThree((s) => s.size);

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
    view.yaw = heading;
    cartState.position.copy(pos.current);
    cartState.heading = heading;
  }, [spawn, heading]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const frozen = selected !== null || cartOpen;

    let targetSpeed = 0;
    let wantedHeading: number | null = null;

    const input = frozen ? null : moveInput();

    if (input) {
      // Manual driving always wins, so there is no mode to be stuck in.
      moveTarget.current = null;
      // Camera space to world. Camera forward is (-sin yaw, 0, -cos yaw) and
      // its right is (cos yaw, 0, -sin yaw).
      const sy = Math.sin(view.yaw);
      const cy = Math.cos(view.yaw);
      const wx = -sy * input.y + cy * input.x;
      const wz = -cy * input.y - sy * input.x;
      wantedHeading = Math.atan2(-wx, -wz);
      targetSpeed = MAX_SPEED * (isSprinting() ? 1.45 : 1);
      markMoved();
    } else if (!frozen && moveTarget.current) {
      const target = moveTarget.current;
      const dx = target.x - pos.current.x;
      const dz = target.z - pos.current.z;
      const distance = Math.hypot(dx, dz);

      if (distance < 0.22) {
        moveTarget.current = null;
      } else {
        wantedHeading = Math.atan2(-dx, -dz);
        // Ease off on the approach so it arrives rather than stops dead.
        targetSpeed = Math.min(MAX_SPEED, distance * 2.1);
        markMoved();
      }
    }

    // ---- heading ----
    const previousYaw = yaw.current;
    if (wantedHeading !== null) {
      const error = wrapAngle(wantedHeading - yaw.current);
      const step = TURN_RATE * delta;
      yaw.current = wrapAngle(
        yaw.current + THREE.MathUtils.clamp(error, -step, step)
      );
      // Slow down while swinging round, so tight turns arc instead of pivoting
      // at full speed. Never below a third, or the cart feels stuck.
      targetSpeed *= 0.35 + 0.65 * Math.max(0, Math.cos(error));
    }
    angular.current = wrapAngle(yaw.current - previousYaw) / Math.max(delta, 0.0001);

    // ---- speed ----
    const rate = targetSpeed > speed.current ? ACCEL : BRAKE;
    const previousSpeed = speed.current;
    speed.current = approach(speed.current, targetSpeed, rate * delta);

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
      const lean = THREE.MathUtils.clamp(angular.current * 0.045, -0.12, 0.12);
      cart.rotation.z += (lean - cart.rotation.z) * Math.min(1, delta * 8);
      const accel = (speed.current - previousSpeed) / Math.max(delta, 0.0001);
      const squat = THREE.MathUtils.clamp(-accel * 0.006, -0.045, 0.045);
      cart.rotation.x += (squat - cart.rotation.x) * Math.min(1, delta * 7);

      cartState.loadPoint
        .set(0, CART.loadFloor, 0)
        .applyAxisAngle(UP, yaw.current)
        .add(pos.current);
    }

    // ---- wheels ----
    spin.current += (speed.current / CART.wheelRadius) * delta;
    wobble.current += delta * 13;
    const rolling = Math.min(Math.abs(speed.current) / 0.5, 1);
    wheelRefs.current.forEach((w, i) => {
      if (!w) return;
      w.rotation.y = spin.current;
      // The front-left caster is the one that never behaves.
      if (i === 0) w.rotation.x = Math.sin(wobble.current) * 0.14 * rolling;
    });

    // ---- camera ----
    if (focusPose) {
      // Dolly in on the garment instead of throwing a modal over the store.
      outward.set(Math.sin(focusPose.rotationY), 0, Math.cos(focusPose.rotationY));
      lookAt.set(...focusPose.position);
      desired.copy(lookAt).addScaledVector(outward, FOCUS_DISTANCE);
      desired.y = lookAt.y + 0.1;
      camera.position.lerp(desired, 1 - Math.exp(-7 * delta));

      viewDir.copy(lookAt).sub(camera.position).normalize();
      const perspective = camera as THREE.PerspectiveCamera;
      const halfHeight =
        FOCUS_DISTANCE * Math.tan(THREE.MathUtils.degToRad(perspective.fov) / 2);
      if (size.height > size.width) {
        lookAt.y -= FOCUS_NDC_Y * halfHeight;
      } else {
        sideways.copy(viewDir).cross(UP).normalize();
        // Moving the look target right puts the subject left of centre.
        lookAt.addScaledVector(
          sideways,
          -FOCUS_NDC_X * halfHeight * (size.width / size.height)
        );
      }
      camera.lookAt(lookAt);
      settleFov(camera as THREE.PerspectiveCamera, 0, delta);
      return;
    }

    // Orbit. The look target is pinned to the cart, so throttle can never
    // change the vertical angle: only dragging does.
    focus.set(pos.current.x, FOCUS_HEIGHT, pos.current.z);
    const cosPitch = Math.cos(view.pitch);
    desired.set(
      focus.x + Math.sin(view.yaw) * view.zoom * cosPitch,
      0,
      focus.z + Math.cos(view.yaw) * view.zoom * cosPitch
    );
    const height = focus.y + Math.sin(view.pitch) * view.zoom;
    // Only push the camera out of fixtures while it is low enough to hit one.
    if (height < FIXTURE_TOP) clamp(desired);
    desired.y = Math.max(height, CAM_MIN_HEIGHT);

    camera.position.lerp(desired, 1 - Math.exp(-CAM_LAMBDA * delta));
    camera.lookAt(focus);
    settleFov(camera as THREE.PerspectiveCamera, Math.abs(speed.current) * 0.9, delta);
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

/** Widen slightly with speed, and unwind when the cart stops. */
function settleFov(camera: THREE.PerspectiveCamera, boost: number, delta: number) {
  const base = camera.userData.baseFov ?? camera.fov;
  const target = base + boost;
  if (Math.abs(camera.fov - target) < 0.02) return;
  camera.fov += (target - camera.fov) * Math.min(1, delta * 4);
  camera.updateProjectionMatrix();
}
