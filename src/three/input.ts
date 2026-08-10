/**
 * Shared pointer state.
 *
 * A pointer-up inside the canvas can mean three different things: move here,
 * open this product, or finish looking around. This module is the single
 * source of truth that lets every handler tell them apart.
 */
/** Camera orbit offsets driven by dragging. */
export interface LookRef {
  yaw: number;
  pitch: number;
}

export const pointer = {
  downX: 0,
  downY: 0,
  downAt: 0,
  dragged: false,
  /** Last known client position, used to place the hover tooltip. */
  x: 0,
  y: 0,
};

const DRAG_SLOP_PX = 6;
const TAP_MS = 500;

export function beginPointer(e: PointerEvent) {
  pointer.downX = e.clientX;
  pointer.downY = e.clientY;
  pointer.downAt = performance.now();
  pointer.dragged = false;
}

export function movePointer(e: PointerEvent, isDown: boolean) {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  if (!isDown || pointer.dragged) return;
  const dx = e.clientX - pointer.downX;
  const dy = e.clientY - pointer.downY;
  if (dx * dx + dy * dy > DRAG_SLOP_PX * DRAG_SLOP_PX) pointer.dragged = true;
}

/** True when the gesture that just ended was a tap, not a look-around drag. */
export function wasTap(): boolean {
  return !pointer.dragged && performance.now() - pointer.downAt < TAP_MS;
}
