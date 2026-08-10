"use client";

import { useState } from "react";
import Link from "next/link";

/**
 * The demo, playable in place.
 *
 * It loads behind a poster rather than on page load, because a WebGL scene
 * booting under a marketing headline costs the visitor a second of jank before
 * they have decided they care. The click is also the honest signal: everyone
 * who starts it wanted to.
 */
export function DemoStage({
  href,
  poster,
  label,
  meta,
}: {
  href: string;
  poster: string;
  label: string;
  meta: string;
}) {
  const [live, setLive] = useState(false);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#05060a]">
      <div className="relative aspect-[16/10] w-full sm:aspect-[16/9]">
        {live ? (
          <iframe
            src={href}
            title={label}
            className="absolute inset-0 h-full w-full border-0"
            allow="fullscreen"
          />
        ) : (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={poster}
              alt="A neon shop floor with garment rails on both sides and a trolley in the aisle"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#05060a] via-[#05060a]/20 to-transparent" />
            <button
              type="button"
              onClick={() => setLive(true)}
              className="group absolute inset-0 flex flex-col items-center justify-center gap-4"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full border border-[#ff2e6e] bg-[#ff2e6e]/20 backdrop-blur-sm transition-transform group-hover:scale-105">
                <span className="ml-1 block h-0 w-0 border-y-[10px] border-l-[16px] border-y-transparent border-l-white" />
              </span>
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.3em] text-white">
                Walk in
              </span>
            </button>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 py-4">
        <div>
          <p className="text-[15px] font-semibold text-white">{label}</p>
          <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.18em] text-white/35">
            {meta}
          </p>
        </div>
        <Link
          href={href}
          className="rounded-full border border-white/15 px-4 py-2 text-[13px] text-white/70 transition-colors hover:border-white/40 hover:text-white"
        >
          Open full screen
        </Link>
      </div>
    </div>
  );
}
