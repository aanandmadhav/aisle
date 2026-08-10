import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";

/**
 * Pledge capture.
 *
 * Pledges land in the same Notion pipeline the aanandmadhav.com contact form
 * writes to, so there is one inbox rather than a second list nobody reads.
 * The property names and the select and status values below have to match that
 * database exactly; "Website form" and "Lead" are existing options there.
 *
 * With no token configured the handler still succeeds, writing to disk in
 * development and logging in production, so a half-configured deploy never
 * drops a signup silently in front of the person who just gave you their email.
 */
export const runtime = "nodejs";

type Pledge = {
  email: string;
  store?: string;
  role?: string;
  note?: string;
  /** Bots fill hidden fields; people do not. */
  website?: string;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NOTION_VERSION = "2022-06-28";
const NOTION_TEXT_LIMIT = 2000;
const DEFAULT_DATABASE_ID = "6eb7f2fcddef828182b4812181c9368e";

function toRichText(text: string) {
  const chunks: { type: "text"; text: { content: string } }[] = [];
  for (let i = 0; i < text.length; i += NOTION_TEXT_LIMIT) {
    chunks.push({ type: "text", text: { content: text.slice(i, i + NOTION_TEXT_LIMIT) } });
  }
  return chunks.length ? chunks : [{ type: "text", text: { content: "" } }];
}

type Record_ = {
  email: string;
  store: string;
  role: string;
  note: string;
  at: string;
};

async function createNotionLead(record: Record_) {
  const token = process.env.NOTION_TOKEN;
  if (!token) return false;

  const databaseId = process.env.NOTION_DATABASE_ID || DEFAULT_DATABASE_ID;
  // The store is the useful handle when there is one; an email alone is a
  // row you cannot act on without opening it.
  const title = record.store || record.email;

  const body = [
    `Aisle pledge from ${record.email}`,
    record.store ? `Store: ${record.store}` : "",
    record.role ? `They are: ${record.role}` : "",
    record.note ? `\nWhat would make it a yes:\n${record.note}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const response = await fetch("https://api.notion.com/v1/pages", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Notion-Version": NOTION_VERSION,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      parent: { database_id: databaseId },
      properties: {
        Name: { title: toRichText(title) },
        Email: { email: record.email },
        "Lead Source": { select: { name: "Website form" } },
        Status: { status: { name: "Lead" } },
        Contact: { rich_text: toRichText(`Aisle pledge / ${record.role || "unspecified"}`) },
      },
      children: [
        { object: "block", type: "paragraph", paragraph: { rich_text: toRichText(body) } },
      ],
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    console.error("[pledge] Notion sync failed", response.status, await response.text());
    return false;
  }
  return true;
}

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

  const record: Record_ = {
    email,
    store: (body.store ?? "").trim().slice(0, 200),
    role: (body.role ?? "").trim().slice(0, 60),
    note: (body.note ?? "").trim().slice(0, 500),
    at: new Date().toISOString(),
  };

  if (process.env.NOTION_TOKEN) {
    try {
      const ok = await createNotionLead(record);
      if (!ok) throw new Error("notion rejected the row");
      return Response.json({ ok: true });
    } catch (error) {
      // Log the whole record before failing, so a Notion outage costs a retry
      // rather than the signup itself.
      console.error("[pledge] falling back to log", JSON.stringify(record), error);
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
