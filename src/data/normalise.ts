import type {
  Collection,
  Product,
  ProductForm,
  StoreData,
} from "@/types";

/**
 * Shopify's public catalogue, turned into a shop floor.
 *
 * This is the whole plug-and-play story in one pure function: raw
 * /products.json plus /meta.json in, a renderable StoreData out. It runs on
 * the server for a shared link and in a route handler for the live builder,
 * so it must never touch the DOM, three, or the filesystem.
 */

/** Only the fields of Shopify's public feed we actually rely on. */
export interface ShopifyVariant {
  id: number | string;
  title?: string;
  price?: string | number;
  compare_at_price?: string | number | null;
  available?: boolean;
}

export interface ShopifyProduct {
  id: number | string;
  title?: string;
  handle?: string;
  body_html?: string;
  vendor?: string;
  product_type?: string;
  tags?: string[] | string;
  variants?: ShopifyVariant[];
  images?: { src?: string }[];
}

/** /meta.json, which every storefront publishes and nobody documents. */
export interface ShopifyMeta {
  name?: string;
  currency?: string;
  description?: string;
  country?: string;
  domain?: string;
}

/**
 * More than this and the room becomes a corridor you cannot see the end of.
 * Overflow is merchandised together rather than dropped, so nothing in the
 * catalogue silently disappears.
 */
const MAX_AISLES = 7;

/**
 * A gondola carrying one product repeats it across seventy-odd facings, which
 * reads as a bug rather than as retail. Thin categories get pooled instead.
 */
const MIN_PER_AISLE = 3;

const OVERFLOW_TITLE = "More";

/**
 * Category names derived from the product itself, for the very common case of
 * a store that never filled in product_type. Ordered, first match wins, so
 * the specific patterns sit above the general ones.
 */
const CATEGORY_RULES: [RegExp, string][] = [
  [/(hamper|gift box|gifting|combo|bundle|assort)/, "Gifting"],
  [/(cheesecake|gateau|torte|\bcake\b|entremet)/, "Cakes"],
  [/(brownie|blondie|fudge)/, "Brownies"],
  [/(cookie|biscuit|cracker|shortbread|macaron)/, "Cookies"],
  [/(pastry|pastries|cupcake|tart|eclair|donut|doughnut|croissant)/, "Pastries"],
  [/(truffle|praline|bonbon|chocolate|cocoa)/, "Chocolate"],
  [/(mithai|laddoo|barfi|halwa|sweets)/, "Sweets"],
  [/(bread|loaf|bun|bagel|sourdough|focaccia)/, "Bakery"],
  [/(coffee|espresso|beans|roast)/, "Coffee"],
  [/(\btea\b|chai|matcha|infusion)/, "Tea"],
  [/(juice|soda|drink|beverage|cordial|kombucha)/, "Drinks"],
  [/(rum|whisky|whiskey|vodka|gin|wine|liqueur|brandy)/, "Spirits"],
  [/(candle|diffuser|incense)/, "Home"],
  [/(serum|cream|lotion|balm|cleanser|shampoo|moisturis)/, "Skin"],
  [/(hoodie|sweatshirt|jacket|shirt|\btee\b|t-shirt)/, "Tops"],
  [/(trouser|pant|jogger|short|jean)/, "Bottoms"],
  [/(bottle|flask|tumbler|mug|bag|\bcap\b|sock)/, "Gear"],
];

/**
 * Which generic silhouette a product stands on the shelf as.
 *
 * Deliberately coarse. The photo printed on the front is what a shopper
 * actually reads, so the body only has to be the right rough shape.
 */
const FORM_RULES: [RegExp, ProductForm][] = [
  [/(hoodie|sweatshirt|jacket|shirt|\btee\b|t-shirt|dress|top\b)/, "hanging"],
  [/(cheesecake|gateau|torte|\bcake\b|entremet|pastry|pastries|cupcake|tart)/, "cake"],
  [/(hamper|gift box|gifting|combo|bundle|assort|\bpack of\b)/, "shoebox"],
  [/(rum|whisky|whiskey|vodka|gin|wine|liqueur|brandy|juice|soda|syrup|oil|sauce|bottle|flask)/, "bottle"],
  [/(\bcan\b|cola|sparkling)/, "can"],
  [/(jam|honey|preserve|spread|pickle|butter|jar)/, "jar"],
  [/(\btin\b|\btub\b|candle|balm|ghee)/, "tin"],
  [/(granola|mix\b|powder|pouch|refill|masala)/, "pouch"],
  [/(brownie|\bbar\b|slab|bark|chocolate)/, "bar"],
  [/(cookie|biscuit|cracker|cereal|\bbox\b|truffle|praline)/, "box"],
];

/** Which room a catalogue is dressed in, scored from what it sells. */
const TEMPLATE_SIGNALS: [RegExp, string, number][] = [
  [/(cake|brownie|pastry|pastries|cookie|biscuit|chocolate|truffle|dessert|bakery|patisserie|sweets|mithai|cupcake)/, "bakery", 3],
  [/(hoodie|sweatshirt|jacket|shirt|\btee\b|t-shirt|streetwear|dress|jeans)/, "apparel", 3],
  [/(serum|cream|lotion|balm|cleanser|shampoo|moisturis|skincare|fragrance)/, "beauty", 3],
  [/(snack|pantry|grocery|masala|granola|spice|coffee|\btea\b|sauce)/, "grocery", 2],
];

/** Fabric and packaging colours, matched against words in the title. */
const COLOUR_WORDS: [string, string][] = [
  ["dark chocolate", "#3b2318"],
  ["milk chocolate", "#7b4a2a"],
  ["white chocolate", "#e6d5b8"],
  ["light blue", "#a3bed6"],
  ["dark grey", "#33363b"],
  ["chocolate", "#5b3524"],
  ["caramel", "#b1763a"],
  ["vanilla", "#e7d6ae"],
  ["coffee", "#4a3227"],
  ["orange", "#c9762e"],
  ["lemon", "#d9c05a"],
  ["berry", "#8c3350"],
  ["mango", "#dda03a"],
  ["black", "#1b1b1f"],
  ["white", "#e9e7e2"],
  ["green", "#5c7d63"],
  ["blue", "#4f6b88"],
  ["pink", "#d7a0b1"],
  ["gold", "#b89148"],
  ["rose", "#c98598"],
  ["mint", "#8fc0a9"],
  ["red", "#a84040"],
  ["rum", "#6b3f22"],
];

/** Deterministic fallback packaging colours, walked in order per bucket. */
const PALETTE_CYCLE = [
  "#7b4a2a",
  "#4a3227",
  "#8c3350",
  "#5c6f52",
  "#39506b",
  "#a4632c",
  "#5d4a72",
  "#2f4f4a",
];

function haystack(p: ShopifyProduct): string {
  const tags = Array.isArray(p.tags) ? p.tags.join(" ") : p.tags ?? "";
  return `${p.title ?? ""} ${p.product_type ?? ""} ${tags}`.toLowerCase();
}

const SMALL_WORDS = new Set(["to", "of", "and", "the", "for", "with", "in", "on", "by"]);

function titleCase(text: string): string {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((w, i) => {
      const lower = w.toLowerCase();
      if (i > 0 && SMALL_WORDS.has(lower)) return lower;
      return lower[0].toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

/**
 * Shopify's product_type is free text, so it arrives as anything from "Cakes"
 * to "Biscuits, Cookies & Crackers" to nothing at all. Long list-style types
 * get cut to their first term, because a sign has to be readable at three
 * metres, not complete.
 */
function tidyType(type: string): string {
  const first = type.split(/\s*[,/&]\s*/)[0].trim();
  return titleCase(first.length >= 3 ? first : type.trim());
}

/**
 * Whether a catalogue's product_type is a category or an internal label.
 *
 * Plenty of merchants use the field for warehouse state, so a store arrives
 * with "Ready To Sell" stamped on every product. Taking that literally builds
 * one aisle holding the entire shop, with a sign nobody can read. When the
 * field carries no information the titles are trusted instead.
 */
function typeIsUseful(products: ShopifyProduct[]): boolean {
  const counts = new Map<string, number>();
  let typed = 0;
  for (const p of products) {
    const t = (p.product_type ?? "").trim().toLowerCase();
    if (!t || /^(default|none|n\/a)$/.test(t)) continue;
    typed++;
    counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  if (typed === 0 || counts.size < 3) return false;
  const top = Math.max(...counts.values());
  return top / typed <= 0.6;
}

/**
 * Vendor is only a category in a store that stocks other people's brands. In
 * a single-brand catalogue it puts the shop's own name on an aisle sign.
 */
function vendorIsUseful(products: ShopifyProduct[]): boolean {
  const counts = new Map<string, number>();
  let named = 0;
  for (const p of products) {
    const v = (p.vendor ?? "").trim().toLowerCase();
    if (!v) continue;
    named++;
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  if (named === 0 || counts.size < 3) return false;
  return Math.max(...counts.values()) / named <= 0.6;
}

function categoryOf(
  p: ShopifyProduct,
  useType: boolean,
  useVendor: boolean
): string {
  const type = useType ? (p.product_type ?? "").trim() : "";
  if (type && !/^(default|none|n\/a)$/i.test(type)) return tidyType(type);

  const hay = haystack(p);
  for (const [test, title] of CATEGORY_RULES) if (test.test(hay)) return title;

  const vendor = useVendor ? (p.vendor ?? "").trim() : "";
  return vendor ? titleCase(vendor) : OVERFLOW_TITLE;
}

function formOf(p: ShopifyProduct): ProductForm {
  const hay = haystack(p);
  for (const [test, form] of FORM_RULES) if (test.test(hay)) return form;
  return "box";
}

function colourOf(title: string, index: number): string {
  const t = title.toLowerCase();
  for (const [word, hex] of COLOUR_WORDS) if (t.includes(word)) return hex;
  return PALETTE_CYCLE[index % PALETTE_CYCLE.length];
}

/** Shopify body_html is a page of markup. Pull the first real sentences out. */
function describe(p: ShopifyProduct): string {
  const text = (p.body_html ?? "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .replace(/^\s*(product\s+specifications?|description)\s*:?\s*/i, "")
    .trim();
  const trimmed = text.split(/(?<=[.!?])\s/).slice(0, 2).join(" ").trim();
  if (trimmed.length > 30) return trimmed.slice(0, 240);
  return `${p.title ?? ""}. ${p.vendor ?? ""}`.trim();
}

/** The line printed under the title on a generated label. */
function variantNote(variants: ShopifyVariant[]): string | undefined {
  const named = variants
    .map((v) => (v.title ?? "").trim())
    .filter((t) => t && t !== "Default Title");
  if (named.length === 0) return undefined;
  if (named.length === 1) return named[0];
  return `${named[0]} to ${named[named.length - 1]}`;
}

function money(value: string | number | null | undefined): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Two products called "Chocolate Truffle" on the same shelf reads as a bug.
 * Handles carry the distinction the titles lost.
 */
function disambiguate(products: Product[]) {
  const counts = new Map<string, number>();
  for (const p of products) counts.set(p.title, (counts.get(p.title) ?? 0) + 1);
  const seen = new Map<string, number>();
  for (const p of products) {
    if ((counts.get(p.title) ?? 0) < 2) continue;
    const n = (seen.get(p.title) ?? 0) + 1;
    seen.set(p.title, n);
    p.title = `${p.title} 0${n}`;
  }
}

/** The dressing a catalogue implies, when the caller has not chosen one. */
export function pickTemplate(products: ShopifyProduct[]): string {
  const scores = new Map<string, number>();
  for (const p of products.slice(0, 120)) {
    const hay = haystack(p);
    for (const [test, id, weight] of TEMPLATE_SIGNALS) {
      if (test.test(hay)) scores.set(id, (scores.get(id) ?? 0) + weight);
    }
  }
  let best = "grocery";
  let top = 0;
  for (const [id, score] of scores) {
    if (score > top) {
      top = score;
      best = id;
    }
  }
  return best;
}

export interface NormaliseInput {
  domain: string;
  products: ShopifyProduct[];
  meta?: ShopifyMeta | null;
  /** Overrides the auto-picked room. */
  templateId?: string;
  handle?: string;
}

export function normaliseShopify({
  domain,
  products,
  meta,
  templateId,
  handle,
}: NormaliseInput): StoreData {
  const currency = (meta?.currency ?? "USD").toUpperCase();
  const useType = typeIsUseful(products);
  const useVendor = vendorIsUseful(products);
  const buckets = new Map<string, Product[]>();
  let index = 0;

  for (const raw of products) {
    const all = raw.variants ?? [];
    // Prefer what a shopper can actually buy, but never let a fully sold-out
    // product vanish silently: the shelf is a catalogue, not a stock report.
    const sellable = all.filter((v) => v.available !== false);
    const source = sellable.length > 0 ? sellable : all;
    if (source.length === 0) continue;

    const title = (raw.title ?? "").trim();
    if (!title) continue;

    const collection = categoryOf(raw, useType, useVendor);
    const price = money(source[0].price);
    const compareAt = money(source[0].compare_at_price);

    const product: Product = {
      id: String(raw.handle || raw.id),
      variantId: String(source[0].id),
      title,
      price,
      compareAtPrice: compareAt > price ? compareAt : undefined,
      currency,
      description: describe(raw),
      collection,
      image: raw.images?.[0]?.src,
      labelColor: colourOf(title, index++),
      labelInk: "#f6efe6",
      labelNote: variantNote(source),
      form: formOf(raw),
      available: sellable.length > 0,
      variants: source.map((v) => ({
        id: String(v.id),
        title: (v.title ?? "").trim() || "Default Title",
        available: v.available !== false,
        price: money(v.price),
      })),
    };

    const bucket = buckets.get(collection);
    if (bucket) bucket.push(product);
    else buckets.set(collection, [product]);
  }

  const collections = shelve(buckets);
  for (const c of collections) disambiguate(c.products);

  const storeHandle = handle ?? domain.replace(/\./g, "-");
  const description = (meta?.description ?? "").replace(/\s+/g, " ").trim();

  return {
    handle: storeHandle,
    name: meta?.name?.trim() || titleCase(domain.split(".")[0]),
    domain,
    templateId: templateId ?? pickTemplate(products),
    tagline: description ? description.slice(0, 120) : undefined,
    collections,
  };
}

/**
 * Buckets to aisles.
 *
 * Thin categories are pooled and overflow is pooled, so every run on the floor
 * is worth walking down and nothing in the catalogue is thrown away.
 */
function shelve(buckets: Map<string, Product[]>): Collection[] {
  const overflow: Product[] = [];
  const kept: [string, Product[]][] = [];

  for (const [title, items] of buckets) {
    if (title === OVERFLOW_TITLE || items.length < MIN_PER_AISLE) overflow.push(...items);
    else kept.push([title, items]);
  }

  kept.sort((a, b) => b[1].length - a[1].length);

  // Widest categories get the prime aisles; the tail joins the pool.
  while (kept.length > MAX_AISLES - (overflow.length > 0 ? 1 : 0)) {
    const [, items] = kept.pop()!;
    overflow.push(...items);
  }

  if (overflow.length > 0) {
    // A pool of two is not an aisle. Fold it into the widest run instead.
    if (overflow.length < MIN_PER_AISLE && kept.length > 0) {
      kept[0][1].push(...overflow.map((p) => ({ ...p, collection: kept[0][0] })));
    } else {
      kept.push([OVERFLOW_TITLE, overflow]);
    }
  }

  return kept.map(([title, products]) => ({
    id: title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    title,
    products,
  }));
}
