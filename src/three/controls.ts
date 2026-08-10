/**
 * Drive inputs, shared between the keyboard, the on-screen buttons and the
 * cart rig.
 *
 * There is deliberately no pointer lock anywhere in this app. Locking the
 * pointer hides the cursor, which means you cannot click a garment and cannot
 * find your way out again. Driving and shopping have to coexist.
 */

export const held = new Set<string>();

export const DRIVE_KEYS = ["w", "a", "s", "d"] as const;
export type DriveKey = (typeof DRIVE_KEYS)[number];

export const view = {
  /** Camera follow distance in metres. */
  zoom: 2.9,
};

export const MIN_ZOOM = 1.8;
export const MAX_ZOOM = 5.4;

export function press(key: string) {
  held.add(key);
}

export function release(key: string) {
  held.delete(key);
}

export function releaseAll() {
  held.clear();
}

/** True while the shopper is driving by hand, which overrides tap-to-move. */
export function isDriving(): boolean {
  return DRIVE_KEYS.some((k) => held.has(k));
}

export function nudgeZoom(delta: number) {
  view.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.zoom + delta));
}

/** 0 at the closest framing, 1 at the widest. */
export function zoomFraction(): number {
  return (view.zoom - MIN_ZOOM) / (MAX_ZOOM - MIN_ZOOM);
}
