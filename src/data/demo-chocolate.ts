import type { Product, StoreData } from "@/types";

/**
 * Demo catalogue. Shaped exactly like the output of the Shopify Storefront
 * adapter, so swapping in a real store is a data change, not a code change.
 */
function product(
  id: string,
  title: string,
  price: number,
  collection: string,
  labelColor: string,
  labelNote: string,
  description: string,
  extra: Partial<Product> = {}
): Product {
  return {
    id,
    variantId: `4${id.replace(/\D/g, "").padStart(11, "0")}`,
    title,
    price,
    currency: "GBP",
    description,
    collection,
    labelColor,
    labelInk: "#f7f0e6",
    labelNote,
    available: true,
    ...extra,
  };
}

const dark: Product[] = [
  product("d1", "Ecuador 72", 4.5, "Dark", "#3a2418", "72% cacao",
    "Single origin Arriba Nacional beans, stone ground for 48 hours. Notes of black cherry, cedar and a long, dry finish."),
  product("d2", "Madagascar 78", 5.2, "Dark", "#4d2a1c", "78% cacao",
    "Trinitario beans from the Sambirano valley. Bright red fruit up front, no bitterness on the back end."),
  product("d3", "Peru 85", 5.5, "Dark", "#2b1a12", "85% cacao",
    "For people who have stopped pretending they like sugar. Earthy, dense, faintly smoky."),
  product("d4", "Sea Salt Dark", 4.8, "Dark", "#332a26", "70% + flake salt",
    "Cornish sea salt folded through 70% Ghanaian dark. The salt arrives late and stays."),
  product("d5", "Cocoa Nibs Pouch", 6.0, "Dark", "#241813", "Raw nibs 200g",
    "Roasted and cracked Ecuadorian nibs. For baking, or for eating out of the bag standing at the counter.",
    { form: "pouch" }),
];

const milk: Product[] = [
  product("m1", "Classic Milk 41", 4.2, "Milk & Caramel", "#8a5a32", "41% cacao",
    "Whole milk from a single Somerset herd, conched slow so it melts rather than crumbles."),
  product("m2", "Salted Caramel", 4.9, "Milk & Caramel", "#a8703a", "Filled bar",
    "A soft caramel centre that actually flows. Salt is present, not shouting."),
  product("m3", "Hazelnut Praline", 5.4, "Milk & Caramel", "#7a4f2c", "Piedmont hazelnut",
    "Whole roasted Piedmont hazelnuts through a praline milk base."),
  product("m4", "Honeycomb Crunch", 4.7, "Milk & Caramel", "#b8843c", "With honeycomb",
    "Shards of golden honeycomb suspended in 41% milk. Loud, in a good way."),
  product("m5", "Drinking Chocolate", 8.5, "Milk & Caramel", "#6b4426", "Jar 300g",
    "Flakes, not powder. Melts into hot milk without a whisk and without lumps.",
    { form: "jar" }),
];

const truffles: Product[] = [
  product("t1", "Champagne Truffles", 12.0, "Truffles & Gifting", "#5a3550", "Box of 9",
    "Marc de Champagne ganache rolled in cocoa. Made weekly, eaten within ten days.",
    { form: "box" }),
  product("t2", "Espresso Truffles", 11.5, "Truffles & Gifting", "#3f2a24", "Box of 9",
    "Single estate espresso in a dark ganache. Two is plenty. Nobody stops at two.",
    { form: "box" }),
  product("t3", "Tasting Flight", 18.0, "Truffles & Gifting", "#4a3a2a", "Six origins",
    "Six 25g bars across six origins, with a card explaining what you are tasting and why.",
    { form: "box" }),
  product("t4", "Letterbox Gift", 15.0, "Truffles & Gifting", "#6a4a3a", "Fits the door",
    "Four bars in a flat box designed to fit a UK letterbox. No missed delivery card.",
    { form: "box" }),
  product("t5", "Cocoa Butter Spread", 7.5, "Truffles & Gifting", "#8a6a45", "Jar 250g",
    "Hazelnut and cocoa, no palm oil, and only four ingredients on the back.",
    { form: "jar" }),
];

export const demoChocolate: StoreData = {
  handle: "demo-chocolate",
  name: "Cacao & Co",
  domain: "cacao-and-co.myshopify.com",
  templateId: "grocery",
  tagline: "Small batch chocolate, walked rather than scrolled",
  demo: true,
  collections: [
    { id: "c-dark", title: "Dark", products: dark },
    { id: "c-milk", title: "Milk & Caramel", products: milk },
    { id: "c-truffles", title: "Truffles & Gifting", products: truffles },
  ],
};
