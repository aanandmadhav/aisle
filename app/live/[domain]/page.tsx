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
      <main className="marketing-page store-error">
        <div>
          <span>Nothing to walk into</span>
          <h1>{message}</h1>
          <p>
            Aisle reads the catalogue feed a Shopify storefront already
            publishes. A store on another platform, or one still behind a
            password, has nothing for it to read.
          </p>
          <Link href="/build" className="solid-button">
            Try another address
          </Link>
        </div>
      </main>
    );
  }
}
