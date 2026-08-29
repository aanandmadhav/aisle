"use client";

import { useEffect, useRef, useState } from "react";
import type { StoreData } from "@/types";
import { templates } from "@/templates";
import { StoreExperience } from "./StoreExperience";

/**
 * The public builder: paste a Shopify address, walk into the store.
 *
 * The whole pitch is the elapsed time, so it is measured honestly and printed.
 * Nothing is precomputed and no store is on a list here; a domain typed for
 * the first time takes the same path as the examples.
 */

interface Stats {
  products: number;
  aisles: number;
  template: string;
}

const EXAMPLES = [
  { domain: "theobroma.in", label: "Theobroma" },
  { domain: "bombaysweetshop.com", label: "Bombay Sweet Shop" },
  { domain: "shopplayerone.com", label: "Player One" },
];

/** What the fetch is actually doing, in the order it does it. */
const STEPS = [
  "Resolving the storefront",
  "Reading the public catalogue",
  "Grouping products into aisles",
  "Laying out the shelves",
];

type Phase = "idle" | "building" | "ready" | "error";

export function StoreBuilder({ initialDomain = "" }: { initialDomain?: string }) {
  const [input, setInput] = useState(initialDomain);
  const [phase, setPhase] = useState<Phase>("idle");
  const [step, setStep] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [store, setStore] = useState<StoreData | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [entered, setEntered] = useState(false);
  const started = useRef(0);

  // The step readout paces itself while one request is in flight. It never
  // runs past the last step, so it can never claim to have finished early.
  useEffect(() => {
    if (phase !== "building") return;
    const tick = setInterval(() => {
      setElapsed((Date.now() - started.current) / 1000);
      setStep((s) => Math.min(s + 1, STEPS.length - 1));
    }, 550);
    return () => clearInterval(tick);
  }, [phase]);

  async function build(domain: string) {
    const target = domain.trim();
    if (!target) return;

    started.current = Date.now();
    setPhase("building");
    setStep(0);
    setElapsed(0);
    setError(null);
    setStore(null);
    setEntered(false);

    try {
      const res = await fetch(`/api/store?domain=${encodeURIComponent(target)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? "That store could not be read.");
        setPhase("error");
        return;
      }
      setElapsed((Date.now() - started.current) / 1000);
      setStore(data.store);
      setStats(data.stats);
      setPhase("ready");
      // Make the result shareable without a navigation, so the demo never
      // reloads and loses the moment it just earned.
      window.history.replaceState(null, "", `/live/${data.store.domain}`);
    } catch {
      setError("Could not reach that store.");
      setPhase("error");
    }
  }

  if (entered && store) return <StoreExperience store={store} autoEnter />;

  return (
    <main className="min-h-dvh px-6 py-10">
      <div className="mx-auto max-w-2xl">
        <a
          href="/"
          className="font-mono text-[11px] font-bold uppercase tracking-[0.32em] text-white/70 transition-colors hover:text-white"
        >
          Aisle
        </a>

        <h1 className="mt-12 text-[34px] font-semibold leading-[1.05] tracking-[-0.03em] text-white sm:text-5xl">
          Paste a Shopify address.
          <br />
          Walk through the shop.
        </h1>
        <p className="mt-5 max-w-lg text-[15.5px] leading-relaxed text-white/50">
          It reads the catalogue the storefront already publishes: products,
          categories, photos, prices and variants. Nothing is installed, no
          token is asked for, and the merchant does not have to know.
        </p>

        <form
          className="mt-9 flex flex-col gap-3 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            build(input);
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            inputMode="url"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="yourstore.com"
            className="flex-1 rounded-full border border-white/15 bg-white/[0.04] px-6 py-4 text-[15px] text-white outline-none transition-colors placeholder:text-white/25 focus:border-white/45"
          />
          <button
            type="submit"
            disabled={phase === "building"}
            className="rounded-full bg-[#ff2e6e] px-8 py-4 text-[14px] font-semibold text-white transition-transform active:scale-[0.98] disabled:opacity-50"
          >
            {phase === "building" ? "Building" : "Build the store"}
          </button>
        </form>

        <div className="mt-5 flex flex-wrap items-center gap-2 text-[13px]">
          <span className="text-white/30">Try:</span>
          {EXAMPLES.map((e) => (
            <button
              key={e.domain}
              onClick={() => {
                setInput(e.domain);
                build(e.domain);
              }}
              className="rounded-full border border-white/12 px-3.5 py-1.5 text-white/55 transition-colors hover:border-white/35 hover:text-white"
            >
              {e.label}
            </button>
          ))}
        </div>

        {phase === "building" && (
          <div className="mt-10 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-white/40">
                Building
              </span>
              <span className="font-mono text-[13px] tabular-nums text-white/50">
                {elapsed.toFixed(1)}s
              </span>
            </div>
            <ul className="mt-4 space-y-2.5">
              {STEPS.map((label, i) => (
                <li
                  key={label}
                  className={`flex items-center gap-3 text-[14px] transition-colors ${
                    i <= step ? "text-white/80" : "text-white/25"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      i < step
                        ? "bg-[#3de1ff]"
                        : i === step
                          ? "animate-pulse bg-[#ff2e6e]"
                          : "bg-white/20"
                    }`}
                  />
                  {label}
                </li>
              ))}
            </ul>
          </div>
        )}

        {phase === "error" && (
          <div className="mt-10 rounded-2xl border border-[#ff2e6e]/30 bg-[#ff2e6e]/[0.07] p-6">
            <p className="text-[15px] text-white/85">{error}</p>
            <p className="mt-2 text-[13.5px] leading-relaxed text-white/45">
              Aisle reads the public catalogue feed that Shopify storefronts
              publish. A store on another platform, or one still behind a
              password, has nothing for it to read.
            </p>
          </div>
        )}

        {phase === "ready" && store && stats && (
          <div className="mt-10 rounded-2xl border border-white/12 bg-white/[0.04] p-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#3de1ff]">
              Built in {elapsed.toFixed(1)} seconds
            </p>
            <h2 className="mt-3 text-[26px] font-semibold tracking-[-0.02em] text-white">
              {store.name}
            </h2>
            <dl className="mt-5 grid grid-cols-3 gap-4 border-y border-white/10 py-4">
              <Figure label="Products" value={String(stats.products)} />
              <Figure label="Aisles" value={String(stats.aisles)} />
              <Figure
                label="Room"
                value={templates[stats.template]?.name.split(/[&,]/)[0].trim() ?? stats.template}
              />
            </dl>
            <button
              onClick={() => setEntered(true)}
              className="mt-6 w-full rounded-full bg-white px-8 py-4 text-[14.5px] font-semibold text-[#05060a] transition-transform active:scale-[0.99]"
            >
              Walk in
            </button>
            <p className="mt-3 text-center text-[12.5px] text-white/35">
              Drag to look, WASD or the pads to drive, tap a product to pick it up.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/35">
        {label}
      </dt>
      <dd className="mt-1.5 text-[19px] font-semibold text-white">{value}</dd>
    </div>
  );
}
