/**
 * Drive and camera input, shared between the keyboard, the on-screen pad,
 * touch gestures and the cart rig.
 *
 * The model is the one third-person games settled on years ago:
 *
 *  - The camera orbits a point above the cart. Yaw is free, pitch is clamped.
 *  - Movement is camera-relative. W goes away from the camera, D goes to its
 *    right, and the cart turns to face wherever it is heading.
 *  - Nothing but dragging changes the camera angle, so there is one mental
 *    model instead of three.
 *
 * There is deliberately no pointer lock. Locking the pointer hides the cursor,
 * which means you cannot click a garment and cannot find your way out again.
 */

export const held = new Set<string>();

export const DRIVE_KEYS = ["w", "a", "s", "d"] as const;

export const view = {
  /** Camera distance from the cart, in metres. */
  zoom: 3.1,
  /** Absolute orbit angle. Never snaps back on its own. */
  yaw: 0,
  /** Positive looks down at the cart. */
  pitch: 0.26,
};

export const MIN_ZOOM = 1.9;
export const MAX_ZOOM = 6;
/** Just above level, so you can never see under the floor. */
export const MIN_PITCH = 0.02;
/** Steep enough for a near-overhead view of the aisle, short of top-down. */
export const MAX_PITCH = 0.72;

/**
 * Arrow keys drive too.
 *
 * WASD is muscle memory for anyone who plays games and completely opaque to
 * everyone else, and the first thing a non-gamer reaches for is the arrows.
 * Normalising here means the rest of the code only ever sees WASD.
 */
const ALIASES: Record<string, string> = {
  arrowup: "w",
  arrowleft: "a",
  arrowdown: "s",
  arrowright: "d",
};

export function normaliseKey(key: string): string {
  const lower = key.toLowerCase();
  return ALIASES[lower] ?? lower;
}

export function press(key: string) {
  held.add(normaliseKey(key));
}

export function release(key: string) {
  held.delete(normaliseKey(key));
}

export function releaseAll() {
  held.clear();
}

export function orbit(deltaYaw: number, deltaPitch: number) {
  view.yaw -= deltaYaw;
  view.pitch = Math.min(MAX_PITCH, Math.max(MIN_PITCH, view.pitch + deltaPitch));
}

export function nudgeZoom(delta: number) {
  view.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.zoom + delta));
}

/**
 * Movement request in camera space: x is strafe, y is throttle, both in
 * -1..1. Returns null when the shopper is not asking to move, so tap-to-move
 * keeps control.
 */
export function moveInput(): { x: number; y: number } | null {
  const y = (held.has("w") ? 1 : 0) - (held.has("s") ? 1 : 0);
  const x = (held.has("d") ? 1 : 0) - (held.has("a") ? 1 : 0);
  if (x === 0 && y === 0) return null;
  const length = Math.hypot(x, y);
  return { x: x / length, y: y / length };
}

export function isSprinting(): boolean {
  return held.has("shift");
}
