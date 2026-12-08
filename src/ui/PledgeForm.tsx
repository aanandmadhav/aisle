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
      <div className="pledge-done">
        <strong>You are on the list</strong>
        <p>
          I will email you the moment your store can be walked through. If you
          left a storefront, yours is one of the first I will try it on.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="pledge-form">
      <div className="pledge-fields">
        <label>
          Email
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@yourstore.com"
          />
        </label>
        <label>
          Your store (optional)
          <input name="store" type="text" inputMode="url" placeholder="yourstore.com" />
        </label>
      </div>

      <fieldset className="pledge-roles">
        <legend>You are</legend>
        <div>
          {ROLES.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setRole(option)}
              aria-pressed={role === option}
            >
              {option}
            </button>
          ))}
        </div>
      </fieldset>

      <label>
        Anything you would need (optional)
        <textarea
          name="note"
          rows={2}
          placeholder="The one thing that would make this a yes."
        />
      </label>

      {/* Honeypot. Hidden from people, irresistible to bots. */}
      <input
        name="website"
        type="text"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="pledge-honeypot"
      />

      <div className="pledge-submit">
        <button type="submit" className="solid-button" disabled={state === "sending"}>
          {state === "sending" ? "Sending" : "Count me in"}
        </button>
        <p className="pledge-note">One email when it is ready. Nothing else, ever.</p>
      </div>

      {state === "error" && (
        <p role="alert" className="form-error">
          {message}
        </p>
      )}
    </form>
  );
}
