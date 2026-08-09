import Link from "next/link";
import { storeList } from "@/data";
import { getTemplate, templateList } from "@/templates";

export default function Home() {
  return (
    <div className="mx-auto min-h-dvh max-w-4xl px-6 py-16 sm:py-24">
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#a44224]">
        Aisle
      </p>
      <h1 className="mt-3 max-w-2xl text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">
        A store your customers walk through.
      </h1>
      <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-neutral-600">
        Aisle turns a Shopify catalogue into a 3D shop floor. Products come from
        your store, shelves are generated from your collections, and checkout
        hands straight back to Shopify. No 3D modelling, no theme rebuild.
      </p>

      <section className="mt-12">
        <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-400">
          Demo stores
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {storeList.map((store) => {
            const template = getTemplate(store.templateId);
            const skus = store.collections.reduce(
              (n, c) => n + c.products.length,
              0
            );
            return (
              <Link
                key={store.handle}
                href={`/s/${store.handle}`}
                className="group rounded-2xl border border-neutral-200 bg-white p-5 transition-colors hover:border-neutral-400"
              >
                <div
                  className="h-1.5 w-10 rounded-full"
                  style={{ background: template.palette.accent }}
                />
                <p className="mt-3.5 text-[17px] font-semibold tracking-tight">
                  {store.name}
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-neutral-500">
                  {store.tagline}
                </p>
                <p className="mt-3 text-[11px] font-medium uppercase tracking-wide text-neutral-400">
                  {template.name} · {store.collections.length} aisles · {skus} SKUs
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-400">
          Templates
        </h2>
        <div className="mt-4 space-y-2.5">
          {templateList.map((template) => (
            <div
              key={template.id}
              className="flex gap-3.5 rounded-xl border border-neutral-200 bg-white p-4"
            >
              <div
                className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: template.palette.accent }}
              />
              <div>
                <p className="text-[14px] font-semibold tracking-tight">
                  {template.name}
                </p>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-neutral-500">
                  {template.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <p className="mt-12 text-[12px] leading-relaxed text-neutral-400">
        Phase 0 prototype. Catalogue is local; the Shopify Storefront adapter
        and merchant setup flow come next.
      </p>
    </div>
  );
}
