import type { NextRequest } from "next/server";
import { loadStore, StoreFetchError, STORE_REVALIDATE } from "@/server/shopify";
import { checkRate } from "@/server/rate-limit";

/**
 * The builder's one call: a domain in, a walkable store out.
 *
 * Kept as a route handler rather than a server action so the page can show an
 * honest progress readout while it runs, and so a store can be rebuilt without
 * a navigation.
 */
export async function GET(request: NextRequest) {
  const domain = request.nextUrl.searchParams.get("domain") ?? "";

  // Checked before the domain is even parsed: a refused request must not cost
  // a DNS lookup or an outbound connection.
  const rate = checkRate(request);
  if (!rate.ok) {
    return Response.json(
      {
        code: "rate_limited",
        error:
          rate.scope === "ip"
            ? "That is a lot of stores at once. Try again in a minute."
            : "Aisle is building a lot of stores right now. Try again in a minute.",
      },
      { status: 429, headers: { "retry-after": String(rate.retryAfter) } }
    );
  }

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
