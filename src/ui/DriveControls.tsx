"use client";

import { useEffect, useRef, useState } from "react";
import type { StoreTemplate } from "@/types";
import { cartState } from "@/three/cartState";
import { MAX_ZOOM, MIN_ZOOM, nudgeZoom, press, release, view } from "@/three/controls";
import { useShop } from "@/state/useShop";

/**
 * On-screen driving. Directions are camera-relative, matching WASD: up drives
 * away from the camera, right drives to its right.
 *
 * The pads carry the letters rather than arrows. Anyone who plays games
 * already reads the cross as WASD; everybody else has to be told, and an arrow
 * never tells them which key on the keyboard does the same job.
 *
 * These write into the same key set the physical keyboard uses, so there is
 * one code path for both and a phone is never a second-class citizen.
 */
export function DriveControls({ template }: { template: StoreTemplate }) {
  const accent = template.palette.accent;
  const hasLooked = useShop((s) => s.hasLooked);

  return (
    <div className="flex flex-col items-end gap-2">
      {/*
        Looking around is the half of the controls with no button to press, so
        it is the half that has to be written down. It retires on the first
        drag: an instruction you have already followed is just clutter.
      */}
      <p
        aria-hidden={hasLooked}
        className={`pointer-events-none max-w-[15.5rem] rounded-xl px-3 py-2 text-right text-[11.5px] leading-snug text-white/55 transition-opacity duration-500 ${
          hasLooked ? "opacity-0" : "opacity-100"
        }`}
        style={{
          background: "rgba(10,12,17,0.62)",
          backdropFilter: "blur(6px)",
        }}
      >
        <span className="font-medium text-white/85">
          Drag anywhere to look around.
        </span>{" "}
        Scroll or pinch to zoom.
      </p>

      <div className="pointer-events-auto grid grid-cols-3 grid-rows-2 gap-1.5">
        <div />
        <Pad label="Drive forward" glyph="W" driveKey="w" accent={accent} />
        <div />
        <Pad label="Drive left" glyph="A" driveKey="a" accent={accent} />
        <Pad label="Drive back" glyph="S" driveKey="s" accent={accent} />
        <Pad label="Drive right" glyph="D" driveKey="d" accent={accent} />
      </div>
    </div>
  );
}

function Pad({
  label,
  glyph,
  driveKey,
  accent,
}: {
  label: string;
  glyph: string;
  driveKey: string;
  accent: string;
}) {
  const [down, setDown] = useState(false);

  // A pointerup outside the button must still release the key, or the cart
  // drives off on its own.
  useEffect(() => {
    if (!down) return;
    const stop = () => {
      release(driveKey);
      setDown(false);
    };
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    window.addEventListener("blur", stop);
    return () => {
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      window.removeEventListener("blur", stop);
    };
  }, [down, driveKey]);

  return (
    <button
      type="button"
      aria-label={label}
      className="flex h-12 w-12 items-center justify-center rounded-xl border font-mono text-[14px] font-bold leading-none transition-colors select-none"
      style={{
        borderColor: down ? accent : "rgba(255,255,255,0.16)",
        background: down ? `${accent}33` : "rgba(10,12,17,0.62)",
        color: down ? "#fff" : "rgba(255,255,255,0.72)",
        backdropFilter: "blur(6px)",
      }}
      onPointerDown={(e) => {
        e.preventDefault();
        press(driveKey);
        setDown(true);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          press(driveKey);
          setDown(true);
        }
      }}
      onKeyUp={() => {
        release(driveKey);
        setDown(false);
      }}
    >
      {glyph}
    </button>
  );
}

/**
 * Where the camera is pointing, where the cart is pointing relative to it, and
 * how far back you are zoomed. A dark room of near-identical aisles gets
 * disorienting fast without it.
 */
export function Compass({ template }: { template: StoreTemplate }) {
  const accent = template.palette.accent;
  const cool = template.palette.neonB ?? accent;
  const [state, setState] = useState({ camera: 0, cart: 0, zoom: view.zoom });
  const frame = useRef(0);

  useEffect(() => {
    const tick = () => {
      setState({ camera: view.yaw, cart: cartState.heading, zoom: view.zoom });
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, []);

  // Movement is camera-relative, so the camera angle is the frame of reference
  // the shopper is actually thinking in. The needle shows where the cart is
  // pointing relative to that, which is what tells you a turn has landed.
  const degrees = Math.round(((-state.camera * 180) / Math.PI + 360) % 360);
  const needle = Math.round(((state.cart - state.camera) * -180) / Math.PI);
  const zoomPct = Math.round(((state.zoom - MIN_ZOOM) / (MAX_ZOOM - MIN_ZOOM)) * 100);

  return (
    <div
      className="pointer-events-auto flex items-center gap-3 rounded-xl border px-3 py-2"
      style={{
        borderColor: "rgba(255,255,255,0.14)",
        background: "rgba(10,12,17,0.62)",
        backdropFilter: "blur(6px)",
      }}
    >
      <svg width="38" height="38" viewBox="0 0 40 40" aria-label={`Camera at ${degrees} degrees`}>
        <circle cx="20" cy="20" r="15" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
        <g transform={`rotate(${needle} 20 20)`}>
          <path d="M20 7 L23.4 20 L20 17.6 L16.6 20 Z" fill={accent} />
          <path d="M20 33 L16.6 20 L20 22.4 L23.4 20 Z" fill="rgba(255,255,255,0.28)" />
        </g>
        <text
          x="20"
          y="5.6"
          textAnchor="middle"
          fontSize="6"
          fontFamily="ui-monospace, Menlo, monospace"
          fill={cool}
        >
          IN
        </text>
      </svg>

      <div className="flex flex-col gap-1">
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/45">
          {String(degrees).padStart(3, "0")}
          <span className="text-white/25">&deg;</span>
        </span>

        <div className="flex items-center gap-1.5">
          <ZoomStep label="Zoom in" glyph="−" onClick={() => nudgeZoom(-0.45)} />
          <div className="h-1 w-14 overflow-hidden rounded-full bg-white/12">
            <div
              className="h-full rounded-full transition-[width] duration-150"
              style={{ width: `${zoomPct}%`, background: cool }}
            />
          </div>
          <ZoomStep label="Zoom out" glyph="+" onClick={() => nudgeZoom(0.45)} />
        </div>
      </div>
    </div>
  );
}

function ZoomStep({
  label,
  glyph,
  onClick,
}: {
  label: string;
  glyph: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="h-5 w-5 rounded-md border border-white/14 text-[11px] leading-none text-white/60 hover:text-white"
    >
      {glyph}
    </button>
  );
}
