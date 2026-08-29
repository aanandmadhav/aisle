import type { StoreData } from "@/types";
import {
  normaliseShopify,
  type ShopifyMeta,
  type ShopifyProduct,
  type SourceCollection,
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

/**
 * How many of a store's own collections to read.
 *
 * Each one costs a request, and past a handful they stop being categories and
 * start being campaigns. The room only has room for seven aisles anyway.
 */
const MAX_COLLECTIONS = 16;

/**
 * Collections that describe a promotion rather than a kind of product.
 *
 * "Best Sellers" is a real collection and a terrible aisle sign, because the
 * shopper cannot tell what is down it. These are skipped so the aisles are
 * named after what they hold.
 */
const GENERIC_COLLECTION =
  /(^all$|^shop all$|all products|frontpage|home ?page|best[ -]?sell|fan.?favou?rite|featured|new arrivals|^new$|sale|clearance|gift ?cards?|everything|bundle deals|carousel|landing ?page|\bmanual\b|\btax\b|\d+ ?%|black friday|cyber monday|back to school|\bdeals?\b|\bpage\b)/i;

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

/**
 * The store's own collections, which is what a merchant actually means by a
 * category. Best effort: a storefront that will not serve these still opens,
 * it just falls back to product_type and then to reading the titles.
 */
async function fetchCollections(domain: string): Promise<SourceCollection[]> {
  let list: { handle?: string; title?: string }[];
  try {
    const data = (await getJson(
      `https://${domain}/collections.json?limit=250`,
      STORE_REVALIDATE
    )) as { collections?: { handle?: string; title?: string }[] };
    list = data?.collections ?? [];
  } catch {
    return [];
  }

  const usable = list
    .filter(
      (c) =>
        c.handle &&
        c.title &&
        !GENERIC_COLLECTION.test(c.title) &&
        !GENERIC_COLLECTION.test(c.handle)
    )
    // Shortest names first. Shopify returns collections alphabetically, and
    // taking the first dozen of those picked "Acquisition Landing Page
    // Carousel" over "Coffee". A category is named in one or two words; a
    // campaign needs a sentence, so length sorts them apart for free.
    .sort((a, b) => {
      const words = a.title!.split(/\s+/).length - b.title!.split(/\s+/).length;
      return words !== 0 ? words : a.title!.length - b.title!.length;
    })
    .slice(0, MAX_COLLECTIONS);

  const loaded = await Promise.all(
    usable.map(async (c) => {
      try {
        const data = (await getJson(
          `https://${domain}/collections/${c.handle}/products.json?limit=250`,
          STORE_REVALIDATE
        )) as { products?: ShopifyProduct[] };
        return {
          title: c.title!.trim(),
          productIds: (data?.products ?? []).map((p) => String(p.handle || p.id)),
        };
      } catch {
        return null;
      }
    })
  );

  return loaded.filter(
    (c): c is SourceCollection => c !== null && c.productIds.length > 0
  );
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
  // The catalogue is the only required call. Meta and the collection list are
  // both optional, so they ride along and a failure in either is survivable.
  const [products, meta, collections] = await Promise.all([
    fetchProducts(domain),
    fetchMeta(domain),
    fetchCollections(domain),
  ]);

  const store = normaliseShopify({
    domain,
    products,
    meta,
    collections,
    templateId,
  });

  return {
    store,
    stats: {
      products: store.collections.reduce((n, c) => n + c.products.length, 0),
      aisles: store.collections.length,
      template: store.templateId,
    },
  };
}
