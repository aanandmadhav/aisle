"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { AdaptiveDpr, ContactShadows } from "@react-three/drei";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import * as THREE from "three";
import type { StoreData } from "@/types";
import { getTemplate } from "@/templates";
import {
  buildGondolas,
  buildRoomBounds,
  buildSlots,
  CEILING_HEIGHT,
  makeClamp,
  spawnPose,
} from "./layout";
import { Room } from "./Room";
import { Gondola } from "./Gondola";
import { Rail } from "./Rail";
import { Merchandise } from "./Merchandise";
import { CAM_BACK, CAM_UP, CartPlayer } from "./CartPlayer";
import { CartLoad } from "./CartLoad";
import { beginPointer, movePointer, pointer, wasTap, type LookRef } from "./input";
import { useShop } from "@/state/useShop";

const PITCH_LIMIT = 1.05;
const DRAG_SENSITIVITY = 0.0042;
const LOCK_SENSITIVITY = 0.0021;

export function StoreCanvas({ store }: { store: StoreData }) {
  const template = useMemo(() => getTemplate(store.templateId), [store.templateId]);
  const gondolas = useMemo(
    () => buildGondolas(template, store.collections),
    [template, store.collections]
  );
  const slots = useMemo(() => buildSlots(template, gondolas), [template, gondolas]);
  const room = useMemo(() => buildRoomBounds(template, gondolas), [template, gondolas]);
  const clamp = useMemo(() => makeClamp(gondolas, room), [gondolas, room]);
  const portrait =
    typeof window !== "undefined" && window.innerHeight > window.innerWidth;
  const pose = useMemo(
    () => spawnPose(room, gondolas, portrait),
    [room, gondolas, portrait]
  );

  // Start the camera where the follow spring would settle, so the store
  // opens on a composed frame instead of swooping out from inside the cart.
  const startCamera = useMemo<[number, number, number]>(
    () => [
      pose.position.x + Math.sin(pose.yaw) * CAM_BACK,
      CAM_UP,
      pose.position.z + Math.cos(pose.yaw) * CAM_BACK,
    ],
    [pose]
  );

  const look = useRef<LookRef>({ yaw: 0, pitch: pose.pitch });
  const moveTarget = useRef<THREE.Vector3 | null>(null);
  const keys = useRef<Set<string>>(new Set());
  const isDown = useRef(false);
  const last = useRef({ x: 0, y: 0 });
  const locked = useRef(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const mode = useShop((s) => s.mode);
  const setMode = useShop((s) => s.setMode);
  const markMoved = useShop((s) => s.markMoved);
  const selected = useShop((s) => s.selected);
  const cartOpen = useShop((s) => s.cartOpen);

  const applyLook = useCallback((dx: number, dy: number, sensitivity: number) => {
    look.current.yaw -= dx * sensitivity;
    look.current.pitch = THREE.MathUtils.clamp(
      look.current.pitch - dy * sensitivity,
      -PITCH_LIMIT,
      PITCH_LIMIT
    );
  }, []);

  // Keyboard for free mode.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keys.current.add(e.key.toLowerCase());
      if (e.key === " " && document.activeElement === document.body) e.preventDefault();
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    const blur = () => keys.current.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  // Pointer lock follows the mode toggle. If the browser refuses, free mode
  // still works with drag-to-look, so nothing breaks.
  useEffect(() => {
    const canvas = wrapRef.current?.querySelector("canvas");
    if (mode === "free" && !selected && !cartOpen) {
      canvas?.requestPointerLock?.();
    } else if (document.pointerLockElement) {
      document.exitPointerLock();
    }
  }, [mode, selected, cartOpen]);

  useEffect(() => {
    const onLockChange = () => {
      locked.current = Boolean(document.pointerLockElement);
      if (!locked.current && useShop.getState().mode === "free") {
        useShop.getState().setMode("point");
      }
    };
    const onLockedMove = (e: MouseEvent) => {
      if (!locked.current) return;
      applyLook(e.movementX, e.movementY, LOCK_SENSITIVITY);
    };
    document.addEventListener("pointerlockchange", onLockChange);
    document.addEventListener("mousemove", onLockedMove);
    return () => {
      document.removeEventListener("pointerlockchange", onLockChange);
      document.removeEventListener("mousemove", onLockedMove);
    };
  }, [applyLook, setMode]);

  const onFloorPointerUp = useCallback(
    (point: [number, number, number]) => {
      if (!wasTap() || useShop.getState().mode !== "point") return;
      const target = new THREE.Vector3(point[0], 0, point[2]);
      clamp(target);
      moveTarget.current = target;
      markMoved();
    },
    [clamp, markMoved]
  );

  return (
    <div
      ref={wrapRef}
      className="absolute inset-0 h-full w-full touch-none"
      onPointerDown={(e) => {
        isDown.current = true;
        last.current = { x: e.clientX, y: e.clientY };
        beginPointer(e.nativeEvent);
      }}
      onPointerMove={(e) => {
        movePointer(e.nativeEvent, isDown.current);
        if (!isDown.current || locked.current) return;
        applyLook(
          e.clientX - last.current.x,
          e.clientY - last.current.y,
          DRAG_SENSITIVITY
        );
        last.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={() => {
        isDown.current = false;
      }}
      onPointerLeave={() => {
        isDown.current = false;
      }}
    >
      <Canvas
        dpr={[1, 1.75]}
        performance={{ min: 0.55 }}
        resize={{ scroll: false, debounce: { scroll: 0, resize: 0 } }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        camera={{ fov: 62, near: 0.05, far: 70, position: startCamera }}
        onCreated={(state) => {
          if (process.env.NODE_ENV !== "production") {
            (window as unknown as { __aisle?: unknown }).__aisle = state;
          }
        }}
      >
        <color attach="background" args={[template.palette.fog]} />
        <fog attach="fog" args={[template.palette.fog, 17, 48]} />

        <ambientLight intensity={template.ambientIntensity} />
        <hemisphereLight
          args={[template.palette.ceiling, template.palette.floor, 0.55]}
        />
        <directionalLight position={[5, CEILING_HEIGHT + 3, 6]} intensity={0.5} />

        <Room
          template={template}
          room={room}
          gondolas={gondolas}
          storeName={store.name}
          onFloorPointerUp={onFloorPointerUp}
        />

        {gondolas.map((g) =>
          g.kind === "rail" && template.rail ? (
            <Rail key={g.index} spec={g} template={template} />
          ) : (
            <Gondola key={g.index} spec={g} template={template} />
          )
        )}

        <Merchandise slots={slots} template={template} />

        {/* A reflective floor already grounds everything; doubling up muddies it. */}
        {!template.reflectiveFloor && (
          <ContactShadows
            position={[0, 0.012, 0]}
            scale={Math.max(room.maxX - room.minX, room.maxZ - room.minZ) * 1.1}
            resolution={512}
            blur={2.4}
            opacity={0.38}
            far={2.6}
          />
        )}

        <CartLoad />
        <AdaptiveFov />
        <SceneProbe />
        <MoveMarker moveTarget={moveTarget} color={template.palette.accent} />
        <CartPlayer
          look={look}
          moveTarget={moveTarget}
          keys={keys}
          clamp={clamp}
          spawn={pose.position}
          heading={pose.yaw}
          template={template}
        />
        <AdaptiveDpr pixelated={false} />

        {/* Only the emissive tubes exceed a luminance of 1, so nothing else blooms. */}
        {template.reflectiveFloor && (
          <EffectComposer enableNormalPass={false}>
            <Bloom luminanceThreshold={1} luminanceSmoothing={0.35} intensity={0.85} mipmapBlur />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}

/**
 * Three's field of view is vertical, so a portrait phone would otherwise show
 * about thirty degrees horizontally: all floor and ceiling, no shelves.
 * Hold the horizontal view roughly constant and clamp the vertical so it
 * never tips into fisheye.
 */
const TARGET_HORIZONTAL_FOV = 88;
const MIN_VERTICAL_FOV = 50;
const MAX_VERTICAL_FOV = 82;

function AdaptiveFov() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);

  useEffect(() => {
    if (!height) return;
    const aspect = width / height;
    const halfH = THREE.MathUtils.degToRad(TARGET_HORIZONTAL_FOV / 2);
    const vertical = THREE.MathUtils.radToDeg(
      2 * Math.atan(Math.tan(halfH) / aspect)
    );
    const base = THREE.MathUtils.clamp(vertical, MIN_VERTICAL_FOV, MAX_VERTICAL_FOV);
    camera.userData.baseFov = base;
    camera.fov = base;
    camera.updateProjectionMatrix();
  }, [camera, width, height]);

  return null;
}

/** Dev-only handle on the live scene, for debugging from the console. */
function SceneProbe() {
  const state = useThree();
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    (window as unknown as { __aisle?: unknown }).__aisle = state;
    console.log("[aisle] scene mounted", state.scene.children.length);
  }, [state]);
  return null;
}

/** Ring that pulses at the tapped destination so movement reads as intentional. */
function MoveMarker({
  moveTarget,
  color,
}: {
  moveTarget: React.RefObject<THREE.Vector3 | null>;
  color: string;
}) {
  const ref = useRef<THREE.Mesh>(null);
  const life = useRef(0);

  useFrame((_, delta) => {
    const mesh = ref.current;
    if (!mesh) return;
    const target = moveTarget.current;
    if (target) {
      mesh.position.set(target.x, 0.02, target.z);
      life.current = 1;
    } else {
      life.current = Math.max(0, life.current - delta * 2.4);
    }
    const material = mesh.material as THREE.MeshBasicMaterial;
    material.opacity = life.current * 0.65;
    mesh.visible = life.current > 0.01;
    const pulse = 1 + (1 - life.current) * 0.5;
    mesh.scale.setScalar(pulse);
  });

  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
      <ringGeometry args={[0.24, 0.32, 40]} />
      <meshBasicMaterial color={color} transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

export { pointer };
