#!/usr/bin/env node
/**
 * Turn any Shopify storefront into an Aisle store file.
 *
 *   node scripts/import-shopify.mjs shopplayerone.com --template arcade
 *
 * Reads the public /products.json feed, which needs no API token and no app
 * install, and writes src/data/<handle>.ts in the StoreData shape the 3D layer
 * already consumes. Variant ids come straight from Shopify, so the checkout
 * permalink the store builds is live from the first run.
 */

import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");

/**
 * Fabric colours, matched against words in the product title.
 * Ordered longest-first so "light blue" wins over "blue".
 */
const COLOUR_WORDS = [
  ["dark grey", "#33363b"],
  ["light olive", "#8d8f63"],
  ["light blue", "#a3bed6"],
  ["dull blue", "#4f6b88"],
  ["slate", "#59636f"],
  ["wheat", "#d8c3a1"],
  ["olive", "#7c7e55"],
  ["black", "#1b1b1f"],
  ["white", "#e9e7e2"],
  ["grey", "#787d85"],
  ["gray", "#787d85"],
  ["pink", "#d7a0b1"],
  ["blue", "#4f6b88"],
  ["green", "#5c7d63"],
  ["red", "#a84040"],
  ["beige", "#d5c8b4"],
  ["navy", "#2b3752"],
];

/** Collection routing, matched against the handle then the title. */
const COLLECTION_RULES = [
  { test: /(bottle|tumbler|flask|mug|cap|sock|bag)/, title: "Gear" },
  { test: /(active[-\s]?fit)/, title: "Active Fit" },
  { test: /(regular[-\s]?fit)/, title: "Regular Fit" },
  { test: /(oversize|streetwear|heavy|graphic)/, title: "Oversized" },
];

const FORM_RULES = [
  { test: /(bottle|flask)/, form: "bottle" },
  { test: /(tumbler|mug|jar)/, form: "jar" },
  { test: /(tee|shirt|streetwear|fit|hoodie|top)/, form: "hanging" },
];

function colourFor(title, handle) {
  // Title first. Handles are frequently duplicated leftovers ("black-...-copy-1"
  // sitting on a beige tee), so trusting them silently mis-colours the rail.
  for (const source of [title, handle]) {
    const t = (source || "").toLowerCase();
    for (const [word, hex] of COLOUR_WORDS) if (t.includes(word)) return hex;
  }
  return "#6b7079";
}

function matchRule(rules, handle, title, fallback) {
  for (const source of [title, handle]) {
    const hay = (source || "").toLowerCase();
    for (const rule of rules) if (rule.test.test(hay)) return rule;
  }
  return fallback;
}

/** S / M / L / Xl / XXL comes back inconsistently cased. */
function normaliseSize(title) {
  if (!title || title === "Default Title") return title;
  return /^[a-z]{1,3}$/i.test(title.trim()) ? title.trim().toUpperCase() : title.trim();
}

/**
 * Two products called "Black Active Fit" on the same rail reads as a bug.
 * The handles carry the distinction Shopify's titles lost.
 */
function disambiguate(products) {
  const counts = new Map();
  for (const p of products) counts.set(p.title, (counts.get(p.title) || 0) + 1);
  const seen = new Map();
  for (const p of products) {
    if (counts.get(p.title) < 2) continue;
    const h = p.id.toLowerCase();
    let qualifier = /-f(-|$)/.test(h) ? "Women's" : /-m(-|$)/.test(h) ? "Men's" : null;
    if (!qualifier) {
      const n = (seen.get(p.title) || 0) + 1;
      seen.set(p.title, n);
      qualifier = `0${n}`;
    }
    p.title = `${p.title} ${qualifier}`;
  }
}

/** Shopify body_html is a page of markup. Pull the first real sentence out. */
function describe(product) {
  const text = (product.body_html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .replace(/^\s*(product\s+specifications?|description)\s*:?\s*/i, "")
    .trim();
  const trimmed = text.split(/(?<=[.!?])\s/).slice(0, 2).join(" ").trim();
  if (trimmed.length > 30) return trimmed.slice(0, 240);
  return `${product.title}. ${product.vendor || ""}`.trim();
}

function sizeNote(variants) {
  const sizes = variants
    .map((v) => v.title)
    .filter((t) => t && t !== "Default Title");
  if (sizes.length === 0) return undefined;
  return `${sizes[0]} to ${sizes[sizes.length - 1]}`;
}

async function main() {
  const [domainArg, ...rest] = process.argv.slice(2);
  if (!domainArg) {
    console.error("usage: node scripts/import-shopify.mjs <domain> [--template id] [--name \"Store\"] [--tagline \"...\"]");
    process.exit(1);
  }
  const domain = domainArg.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const flag = (name, fallback) => {
    const i = rest.indexOf(`--${name}`);
    return i >= 0 && rest[i + 1] ? rest[i + 1] : fallback;
  };

  const url = `https://${domain}/products.json?limit=250`;
  process.stdout.write(`Fetching ${url}\n`);
  const res = await fetch(url, { headers: { "User-Agent": "Aisle importer" } });
  if (!res.ok) {
    console.error(`Shopify returned ${res.status}. Is the storefront public?`);
    process.exit(1);
  }
  const { products } = await res.json();
  if (!Array.isArray(products) || products.length === 0) {
    console.error("No products in the feed.");
    process.exit(1);
  }

  const storeHandle = flag("handle", domain.split(".")[0]);
  const templateId = flag("template", "arcade");
  const storeName = flag("name", null);
  const currency = flag("currency", "INR");
  const tagline = flag("tagline", null);

  const buckets = new Map();

  for (const p of products) {
    const variants = (p.variants || []).filter((v) => v.available !== false);
    const source = variants.length > 0 ? variants : p.variants || [];
    if (source.length === 0) continue;

    const rule = matchRule(COLLECTION_RULES, p.handle, p.title, { title: "Store" });
    const formRule = matchRule(FORM_RULES, p.handle, p.title, { form: "box" });

    const price = Number(source[0].price);
    const compareAt = Number(source[0].compare_at_price || 0);

    const product = {
      id: p.handle,
      variantId: String(source[0].id),
      title: p.title,
      price,
      compareAtPrice: compareAt > price ? compareAt : undefined,
      currency,
      description: describe(p),
      collection: rule.title,
      image: p.images?.[0]?.src,
      labelColor: colourFor(p.title, p.handle),
      labelInk: "#f2f2f4",
      labelNote: sizeNote(source),
      form: formRule.form,
      available: source.some((v) => v.available !== false),
      variants: source.map((v) => ({
        id: String(v.id),
        title: normaliseSize(v.title),
        available: v.available !== false,
        price: Number(v.price),
      })),
    };

    if (!buckets.has(rule.title)) buckets.set(rule.title, []);
    buckets.get(rule.title).push(product);
  }

  for (const items of buckets.values()) disambiguate(items);

  // Widest collections first, so the biggest categories get the prime aisles.
  const collections = [...buckets.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .map(([title, items]) => ({
      id: title.toLowerCase().replace(/\s+/g, "-"),
      title,
      products: items,
    }));

  const store = {
    handle: storeHandle,
    name: storeName || products[0]?.vendor || storeHandle,
    domain,
    templateId,
    ...(tagline ? { tagline } : {}),
    collections,
  };

  const out = resolve(ROOT, "src/data", `${storeHandle}.ts`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(
    out,
    `// Generated by scripts/import-shopify.mjs from https://${domain}/products.json\n` +
      `// Re-run the importer to refresh. Do not hand-edit.\n` +
      `import type { StoreData } from "@/types";\n\n` +
      `export const ${camel(storeHandle)}: StoreData = ${JSON.stringify(store, null, 2)};\n`
  );

  process.stdout.write(`Wrote ${out}\n`);
  for (const c of collections) {
    process.stdout.write(`  ${c.title.padEnd(14)} ${String(c.products.length).padStart(3)} products\n`);
  }
}

function camel(handle) {
  return handle.replace(/[-_](\w)/g, (_, c) => c.toUpperCase());
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
