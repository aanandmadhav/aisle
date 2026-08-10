import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";

/**
 * Pledge capture.
 *
 * The destination is deliberately a single env var, because where these land
 * (Formspree, Tally, a Sheet, a Notion proxy) is a decision that should not
 * require a code change. Anything that accepts a JSON POST works.
 *
 * With no webhook configured the handler still succeeds: it writes to disk in
 * development and logs in production, so a misconfigured deploy never loses a
 * signup silently in front of the person who just gave you their email.
 */
export const runtime = "nodejs";

type Pledge = {
  email: string;
  store?: string;
  role?: string;
  note?: string;
  /** Bots fill hidden fields; humans do not. */
  website?: string;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  let body: Pledge;
  try {
    body = (await request.json()) as Pledge;
  } catch {
    return Response.json({ error: "Bad request." }, { status: 400 });
  }

  if (body.website) return Response.json({ ok: true });

  const email = (body.email ?? "").trim().toLowerCase();
  if (!EMAIL.test(email)) {
    return Response.json({ error: "That email does not look right." }, { status: 400 });
  }

  const record = {
    email,
    store: (body.store ?? "").trim().slice(0, 200),
    role: (body.role ?? "").trim().slice(0, 60),
    note: (body.note ?? "").trim().slice(0, 500),
    at: new Date().toISOString(),
    source: "aisle-marketing",
  };

  const webhook = process.env.PLEDGE_WEBHOOK_URL;
  if (webhook) {
    try {
      const res = await fetch(webhook, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify(record),
      });
      if (!res.ok) throw new Error(`webhook ${res.status}`);
      return Response.json({ ok: true });
    } catch (error) {
      console.error("[pledge] webhook failed", record, error);
      return Response.json(
        { error: "Could not save that. Try again in a minute." },
        { status: 502 }
      );
    }
  }

  console.log("[pledge]", JSON.stringify(record));

  if (process.env.NODE_ENV !== "production") {
    const dir = path.join(process.cwd(), "data");
    await mkdir(dir, { recursive: true });
    await appendFile(path.join(dir, "pledges.jsonl"), `${JSON.stringify(record)}\n`);
  }

  return Response.json({ ok: true });
}
