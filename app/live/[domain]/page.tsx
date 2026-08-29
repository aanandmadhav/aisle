import Link from "next/link";
import type { Metadata } from "next";
import { loadStore, StoreFetchError } from "@/server/shopify";
import { StoreExperience } from "@/ui/StoreExperience";

/**
 * A store built from a live domain, shareable as a link.
 *
 * The builder rewrites the address bar to this route the moment a store is
 * ready, so anything somebody just made can be sent to somebody else and open
 * exactly the same way.
 */
// Next only accepts a literal here, so this mirrors STORE_REVALIDATE by hand.
export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ domain: string }>;
}): Promise<Metadata> {
  const { domain } = await params;
  const name = decodeURIComponent(domain);
  return {
    title: `${name}, walk-in store`,
    description: `${name} as a shop floor you can walk through, built live from its public Shopify catalogue.`,
  };
}

export default async function LiveStorePage({
  params,
}: {
  params: Promise<{ domain: string }>;
}) {
  const { domain } = await params;

  try {
    const { store } = await loadStore(decodeURIComponent(domain));
    return <StoreExperience store={store} />;
  } catch (error) {
    const message =
      error instanceof StoreFetchError
        ? error.message
        : "Something went wrong reading that store.";

    return (
      <main className="flex min-h-dvh items-center px-6">
        <div className="mx-auto max-w-lg">
          <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-[#ff2e6e]">
            Nothing to walk into
          </p>
          <h1 className="mt-4 text-[30px] font-semibold tracking-[-0.02em] text-white">
            {message}
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-white/50">
            Aisle reads the catalogue feed a Shopify storefront already
            publishes. A store on another platform, or one still behind a
            password, has nothing for it to read.
          </p>
          <Link
            href="/build"
            className="mt-8 inline-block rounded-full bg-white px-7 py-3.5 text-[14px] font-semibold text-[#05060a]"
          >
            Try another address
          </Link>
        </div>
      </main>
    );
  }
}
