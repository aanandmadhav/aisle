import type { NextRequest } from "next/server";
import { loadStore, StoreFetchError, STORE_REVALIDATE } from "@/server/shopify";

/**
 * The builder's one call: a domain in, a walkable store out.
 *
 * Kept as a route handler rather than a server action so the page can show an
 * honest progress readout while it runs, and so a store can be rebuilt without
 * a navigation.
 */
export async function GET(request: NextRequest) {
  const domain = request.nextUrl.searchParams.get("domain") ?? "";

  try {
    const loaded = await loadStore(domain);
    return Response.json(loaded, {
      headers: {
        "cache-control": `public, s-maxage=${STORE_REVALIDATE}, stale-while-revalidate=600`,
      },
    });
  } catch (error) {
    if (error instanceof StoreFetchError) {
      // A refused domain is an expected outcome of a public text box, not a
      // server fault, so it comes back as a message the form can print.
      return Response.json({ code: error.code, error: error.message }, { status: 422 });
    }
    return Response.json(
      { code: "unreachable", error: "Something went wrong reading that store." },
      { status: 500 }
    );
  }
}
