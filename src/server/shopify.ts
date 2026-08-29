import type { StoreData } from "@/types";
import {
  normaliseShopify,
  type ShopifyMeta,
  type ShopifyProduct,
} from "@/data/normalise";

/**
 * Reading a live storefront.
 *
 * Everything here runs on the server, which is the entire reason the builder
 * can accept any domain: the browser never talks to the merchant's site, so
 * there is no CORS negotiation and no token anywhere in the product.
 */

/** Shopify caps a page at 250. Four pages is a big catalogue and a fast fetch. */
const PAGE_SIZE = 250;
const MAX_PAGES = 4;
const TIMEOUT_MS = 12_000;

/** Live enough for a demo, cheap enough to survive being shared. */
export const STORE_REVALIDATE = 300;

export type StoreFetchCode =
  | "bad_domain"
  | "not_shopify"
  | "password"
  | "empty"
  | "unreachable";

export class StoreFetchError extends Error {
  constructor(readonly code: StoreFetchCode, message: string) {
    super(message);
    this.name = "StoreFetchError";
  }
}

/**
 * Anything a person might paste, reduced to a bare hostname.
 *
 * Also the security boundary. The builder fetches a URL supplied by the
 * public, so a hostname that could resolve to something inside our own
 * network is rejected before any request is made.
 */
export function cleanDomain(input: string): string {
  const trimmed = (input ?? "").trim().toLowerCase();
  if (!trimmed) throw new StoreFetchError("bad_domain", "Enter a store address.");

  const withScheme = /^https?:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`;
  let host: string;
  try {
    host = new URL(withScheme).hostname;
  } catch {
    throw new StoreFetchError("bad_domain", "That does not look like a web address.");
  }

  // Hostnames only. An IP literal, a bare label or an internal suffix is never
  // a Shopify storefront, and each is a way to point us at our own network.
  const shaped = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(host);
  const internal =
    /^(localhost|.*\.local|.*\.internal|.*\.localhost)$/.test(host) ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
    host.includes(":");

  if (!shaped || internal) {
    throw new StoreFetchError("bad_domain", "That does not look like a public store address.");
  }
  return host.replace(/^www\./, "");
}

async function getJson(url: string, revalidate: number): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, {
      headers: {
        // Identify honestly. A storefront owner reading their logs should be
        // able to tell what asked and why.
        "User-Agent": "Aisle/1.0 (+https://aisle.mediamen.services)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate },
    });
  } catch {
    throw new StoreFetchError("unreachable", "That store did not answer in time.");
  }

  // A storefront behind Shopify's password page redirects the feed away, and
  // a parked domain answers with a marketing page. Both arrive as HTML.
  if (res.status === 401 || res.status === 403 || res.url.includes("/password")) {
    throw new StoreFetchError("password", "That store is password protected.");
  }
  if (!res.ok) {
    throw new StoreFetchError("not_shopify", `The store answered ${res.status}.`);
  }

  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new StoreFetchError(
      "not_shopify",
      "No public Shopify catalogue at that address."
    );
  }
}

async function fetchMeta(domain: string): Promise<ShopifyMeta | null> {
  try {
    const data = (await getJson(`https://${domain}/meta.json`, 3600)) as ShopifyMeta;
    return data && typeof data === "object" ? data : null;
  } catch {
    // Optional by design. Without it we still have a catalogue, just a duller
    // store name and a guessed currency.
    return null;
  }
}

async function fetchProducts(domain: string): Promise<ShopifyProduct[]> {
  const all: ShopifyProduct[] = [];

  for (let page = 1; page <= MAX_PAGES; page++) {
    const data = (await getJson(
      `https://${domain}/products.json?limit=${PAGE_SIZE}&page=${page}`,
      STORE_REVALIDATE
    )) as { products?: ShopifyProduct[] };

    const batch = data?.products;
    if (!Array.isArray(batch)) {
      throw new StoreFetchError(
        "not_shopify",
        "No public Shopify catalogue at that address."
      );
    }
    all.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }

  if (all.length === 0) {
    throw new StoreFetchError("empty", "That store has no public products yet.");
  }
  return all;
}

export interface LoadedStore {
  store: StoreData;
  /** What the fetch actually saw, for the builder's progress readout. */
  stats: { products: number; aisles: number; template: string };
}

/** One public storefront, ready to walk into. */
export async function loadStore(
  input: string,
  templateId?: string
): Promise<LoadedStore> {
  const domain = cleanDomain(input);
  // The catalogue is the only required call, so it leads and meta rides along.
  const [products, meta] = await Promise.all([
    fetchProducts(domain),
    fetchMeta(domain),
  ]);

  const store = normaliseShopify({ domain, products, meta, templateId });

  return {
    store,
    stats: {
      products: store.collections.reduce((n, c) => n + c.products.length, 0),
      aisles: store.collections.length,
      template: store.templateId,
    },
  };
}
