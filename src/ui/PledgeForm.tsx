"use client";

import { useState } from "react";

const ROLES = [
  "I run a Shopify store",
  "I build stores for clients",
  "Just curious",
] as const;

type State = "idle" | "sending" | "done" | "error";

/**
 * Demand capture, not a newsletter.
 *
 * The store URL is the field that matters: an email says "nice idea", a
 * storefront says "build it for me". It stays optional so nobody bounces off
 * the form, and the role picker is three buttons because a select on a phone
 * is a decision people postpone.
 */
export function PledgeForm() {
  const [state, setState] = useState<State>("idle");
  const [role, setRole] = useState<string>(ROLES[0]);
  const [message, setMessage] = useState("");

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (state === "sending") return;
    const form = new FormData(event.currentTarget);
    setState("sending");
    setMessage("");

    try {
      const res = await fetch("/api/pledge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: form.get("email"),
          store: form.get("store"),
          note: form.get("note"),
          website: form.get("website"),
          role,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      setState("done");
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : "Something went wrong.");
    }
  };

  if (state === "done") {
    return (
      <div className="rounded-2xl border border-[#3de1ff]/30 bg-[#3de1ff]/[0.06] p-7 text-center">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.3em] text-[#3de1ff]">
          You are on the list
        </p>
        <p className="mx-auto mt-3 max-w-sm text-[14px] leading-relaxed text-white/60">
          I will email you the moment your store can be walked through. If you
          left a storefront, yours is one of the first I will try it on.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-white/40">
            Email
          </span>
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@yourstore.com"
            className="mt-2 w-full rounded-xl border border-white/12 bg-white/[0.03] px-4 py-3 text-[15px] text-white placeholder:text-white/25 focus:border-[#ff2e6e]/60 focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-white/40">
            Your store <span className="normal-case tracking-normal">(optional)</span>
          </span>
          <input
            name="store"
            type="text"
            inputMode="url"
            placeholder="yourstore.com"
            className="mt-2 w-full rounded-xl border border-white/12 bg-white/[0.03] px-4 py-3 text-[15px] text-white placeholder:text-white/25 focus:border-[#ff2e6e]/60 focus:outline-none"
          />
        </label>
      </div>

      <fieldset>
        <legend className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-white/40">
          You are
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {ROLES.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setRole(option)}
              aria-pressed={role === option}
              className={`rounded-full border px-4 py-2 text-[13px] transition-colors ${
                role === option
                  ? "border-[#ff2e6e] bg-[#ff2e6e]/15 text-white"
                  : "border-white/12 text-white/45 hover:border-white/30 hover:text-white/70"
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="block">
        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-white/40">
          Anything you would need <span className="normal-case tracking-normal">(optional)</span>
        </span>
        <textarea
          name="note"
          rows={2}
          placeholder="The one thing that would make this a yes."
          className="mt-2 w-full resize-none rounded-xl border border-white/12 bg-white/[0.03] px-4 py-3 text-[15px] text-white placeholder:text-white/25 focus:border-[#ff2e6e]/60 focus:outline-none"
        />
      </label>

      {/* Honeypot. Hidden from people, irresistible to bots. */}
      <input
        name="website"
        type="text"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute left-[-9999px] h-0 w-0 opacity-0"
      />

      <div className="flex flex-wrap items-center gap-4 pt-1">
        <button
          type="submit"
          disabled={state === "sending"}
          className="rounded-full bg-[#ff2e6e] px-7 py-3.5 text-[14px] font-semibold text-white transition-transform active:scale-[0.98] disabled:opacity-60"
        >
          {state === "sending" ? "Sending" : "Count me in"}
        </button>
        <p className="text-[12px] text-white/30">
          One email when it is ready. Nothing else, ever.
        </p>
      </div>

      {state === "error" && (
        <p role="alert" className="text-[13px] text-[#ff2e6e]">
          {message}
        </p>
      )}
    </form>
  );
}
