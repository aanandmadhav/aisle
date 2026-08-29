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
  buildMerchandising,
  CEILING_HEIGHT,
  makeClamp,
  spawnPose,
} from "./layout";
import { Room } from "./Room";
import { Checkout } from "./Checkout";
import { Gondola } from "./Gondola";
import { Rail } from "./Rail";
import { Merchandise } from "./Merchandise";
import { RailSigns, SizeTags } from "./RailSigns";
import { CAM_BACK, CAM_UP, CartPlayer } from "./CartPlayer";
import { CartLoad } from "./CartLoad";
import { FocusGarment } from "./FocusGarment";
import { beginPointer, movePointer, pointer, wasTap } from "./input";
import { held, normaliseKey, nudgeZoom, orbit, releaseAll, view } from "./controls";
import { useShop } from "@/state/useShop";
import { cartState, lastPick, queuePick } from "./cartState";

/** Set once at module load; the Canvas only reads gl options on creation. */
const CAPTURE_MODE =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("capture") === "1";

const DRAG_SENSITIVITY = 0.0045;
/** Metres of follow distance per wheel notch. */
const ZOOM_PER_NOTCH = 0.0024;
/** Metres of follow distance per pixel of pinch. */
const ZOOM_PER_PINCH_PX = 0.012;

export function StoreCanvas({ store }: { store: StoreData }) {
  const template = useMemo(() => getTemplate(store.templateId), [store.templateId]);
  const gondolas = useMemo(
    () => buildGondolas(template, store.collections),
    [template, store.collections]
  );
  const { slots, segments } = useMemo(
    () => buildMerchandising(template, gondolas),
    [template, gondolas]
  );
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

  const spread = (points: { x: number; y: number }[]) =>
    Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);

  const moveTarget = useRef<THREE.Vector3 | null>(null);
  const last = useRef({ x: 0, y: 0 });
  /** Live touches, so one finger orbits and two pinch. */
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const pinchDistance = useRef(0);
  const wrapRef = useRef<HTMLDivElement>(null);

  const markMoved = useShop((s) => s.markMoved);

  // Keyboard for free mode.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      held.add(normaliseKey(e.key));
      // Arrows would otherwise scroll the page under the store.
      if (e.key.startsWith("Arrow")) e.preventDefault();
      if (e.key === " " && document.activeElement === document.body) e.preventDefault();
    };
    const up = (e: KeyboardEvent) => held.delete(normaliseKey(e.key));
    const blur = () => releaseAll();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      releaseAll();
    };
  }, []);

  const onFloorPointerUp = useCallback(
    (point: [number, number, number]) => {
      if (!wasTap()) return;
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
        touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        last.current = { x: e.clientX, y: e.clientY };
        pinchDistance.current = 0;
        beginPointer(e.nativeEvent);
      }}
      onPointerMove={(e) => {
        const active = touches.current;
        if (active.has(e.pointerId)) {
          active.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }
        movePointer(e.nativeEvent, active.size > 0);

        if (active.size >= 2) {
          // Two fingers: pinch to zoom, and never orbit at the same time.
          const points = [...active.values()].slice(0, 2);
          const distance = spread(points);
          if (pinchDistance.current > 0) {
            nudgeZoom((pinchDistance.current - distance) * ZOOM_PER_PINCH_PX);
          }
          pinchDistance.current = distance;
          return;
        }

        if (active.size !== 1) return;
        const dx = e.clientX - last.current.x;
        const dy = e.clientY - last.current.y;
        orbit(dx * DRAG_SENSITIVITY, dy * DRAG_SENSITIVITY);
        last.current = { x: e.clientX, y: e.clientY };

        // Read straight off the store rather than subscribing: this runs on
        // every pointer move, and a subscription here would re-render the
        // whole scene for a flag that flips once.
        if (Math.abs(dx) + Math.abs(dy) > 2 && !useShop.getState().hasLooked) {
          useShop.getState().markLooked();
        }
      }}
      onPointerUp={(e) => {
        touches.current.delete(e.pointerId);
        pinchDistance.current = 0;
      }}
      onPointerCancel={(e) => {
        touches.current.delete(e.pointerId);
        pinchDistance.current = 0;
      }}
      onPointerLeave={(e) => {
        touches.current.delete(e.pointerId);
        pinchDistance.current = 0;
      }}
      onWheel={(e) => nudgeZoom(e.deltaY * ZOOM_PER_NOTCH)}
    >
      <Canvas
        dpr={[1, 1.75]}
        performance={{ min: 0.55 }}
        resize={{ scroll: false, debounce: { scroll: 0, resize: 0 } }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          // ?capture=1 keeps the drawing buffer so toDataURL returns pixels
          // instead of black. Off by default: holding that buffer costs real
          // frames on mobile GPUs, and it is only ever wanted for stills.
          preserveDrawingBuffer: CAPTURE_MODE,
        }}
        camera={{ fov: 62, near: 0.05, far: 70, position: startCamera }}
        onCreated={(state) => {
          if (process.env.NODE_ENV !== "production") {
            (window as unknown as { __aisle?: unknown }).__aisle = state;
          }
          // Capture mode hands out the camera rig so a script can fly it on a
          // fixed path. Dragging by hand gives uneven frames, and uneven frames
          // are what make a screen recording look like a screen recording.
          if (CAPTURE_MODE) {
            // Filming handle. It hands out the same slot data and the same
            // store actions a real tap uses, so a scripted shot runs the
            // product's own code path rather than a mock of it.
            (window as unknown as { __film?: unknown }).__film = {
              view,
              slots,
              lastPick,
              cartState,
              shop: useShop,
              queuePick,
              // The same destination the floor tap sets, minus the tap gate.
              moveTo: (x: number, z: number) => {
                const target = new THREE.Vector3(x, 0, z);
                clamp(target);
                moveTarget.current = target;
              },
            };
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
          branding={store.branding}
          onFloorPointerUp={onFloorPointerUp}
        />

        <Checkout room={room} template={template} />

        {gondolas.map((g) =>
          g.kind === "rail" && template.rail ? (
            <Rail key={g.index} spec={g} template={template} />
          ) : (
            <Gondola key={g.index} spec={g} template={template} />
          )
        )}

        <Merchandise slots={slots} template={template} />
        <RailSigns segments={segments} template={template} />
        <SizeTags slots={slots} />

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

        <CartLoad template={template} />
        <FocusGarment />
        <AdaptiveFov />
        <SceneProbe />
        <MoveMarker moveTarget={moveTarget} color={template.palette.accent} />
        <CartPlayer
          moveTarget={moveTarget}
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
