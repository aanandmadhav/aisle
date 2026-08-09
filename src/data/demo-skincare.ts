import type { Product, StoreData } from "@/types";

/**
 * Second demo, on the beauty template. Same data shape, same code path,
 * different room. This is the proof that the template system holds.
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
    variantId: `5${id.replace(/\D/g, "").padStart(11, "0")}`,
    title,
    price,
    currency: "GBP",
    description,
    collection,
    labelColor,
    labelInk: "#2c2622",
    labelNote,
    available: true,
    ...extra,
  };
}

export const demoSkincare: StoreData = {
  handle: "demo-skincare",
  name: "Field & Flask",
  domain: "field-and-flask.myshopify.com",
  templateId: "beauty",
  tagline: "Short ingredient lists, long shelf life",
  demo: true,
  collections: [
    {
      id: "s-cleanse",
      title: "Cleanse",
      products: [
        product("s1", "Oat Milk Wash", 18, "Cleanse", "#e8dcc8", "200ml",
          "A low-foam gel that does not strip. Colloidal oat, glycerin, nothing that smells like a spa."),
        product("s2", "Clay Cleanser", 22, "Cleanse", "#d9c9b4", "150ml",
          "Kaolin and rice starch. For oily skin that still wants to keep its barrier."),
        product("s3", "Micellar Reset", 15, "Cleanse", "#eae4da", "250ml",
          "Removes long-wear makeup in one pass without an oil phase to rinse off."),
        product("s4", "Balm to Oil", 26, "Cleanse", "#e2d3bc", "90ml jar",
          "Solid in the jar, oil on the skin, milk under water. Three states, one step.",
          { form: "jar" }),
      ],
    },
    {
      id: "s-treat",
      title: "Treat",
      products: [
        product("s5", "Niacinamide 6%", 24, "Treat", "#cfd8d4", "30ml",
          "Six per cent, buffered, no zinc. Sits under anything without pilling."),
        product("s6", "Retinal 0.05%", 38, "Treat", "#d6cbdd", "30ml",
          "Retinaldehyde, one step from retinoic acid. Start twice weekly and be patient."),
        product("s7", "Vitamin C Ferulic", 42, "Treat", "#e6d6b8", "30ml",
          "L-ascorbic acid at 15% in an anhydrous base, so it stays active to the last drop."),
        product("s8", "Barrier Ampoule", 29, "Treat", "#dbe0dd", "30ml",
          "Ceramides in a 3:1:1 ratio with cholesterol. For skin you have overdone it on."),
      ],
    },
    {
      id: "s-finish",
      title: "Finish",
      products: [
        product("s9", "Day Cream SPF30", 32, "Finish", "#e9e2d3", "50ml jar",
          "Mineral and chemical filters together, so it protects without the cast.",
          { form: "jar" }),
        product("s10", "Night Balm", 34, "Finish", "#d8ccc0", "50ml jar",
          "Occlusive without being greasy. Squalane, shea, and a slip that lets it spread.",
          { form: "jar" }),
        product("s11", "Lip Repair", 12, "Finish", "#e5cfc6", "15ml",
          "Lanolin free. Reapply as often as you like, it does not create a dependency."),
        product("s12", "Hand Serum", 19, "Finish", "#dfd8cb", "75ml",
          "Absorbs before you touch a keyboard. Urea and panthenol do most of the work."),
      ],
    },
  ],
};
