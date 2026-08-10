import Link from "next/link";
import type { Metadata } from "next";
import { storeList } from "@/data";
import { getTemplate, templateList } from "@/templates";

export const metadata: Metadata = {
  title: "Demo stores — Aisle",
  description:
    "Walk through the demo stores built with Aisle, including a live Shopify catalogue.",
};

export default function Demos() {
  return (
    <div className="mx-auto min-h-dvh max-w-4xl px-6 py-16 sm:py-24">
      <Link
        href="/"
        className="font-mono text-[10px] font-bold uppercase tracking-[0.26em] text-white/35 hover:text-white/70"
      >
        Aisle
      </Link>
      <h1 className="mt-4 max-w-2xl text-4xl font-semibold leading-[1.05] tracking-tight text-white sm:text-5xl">
        Demo stores
      </h1>
      <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-white/50">
        Player One is a real Chennai streetwear brand, running on its real
        catalogue with a live Shopify checkout. The other two are generated
        stores that show what different templates look like.
      </p>

      <section className="mt-12">
        <div className="grid gap-3 sm:grid-cols-2">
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
                className="group rounded-2xl border border-white/10 bg-white/[0.02] p-5 transition-colors hover:border-white/30"
              >
                <div
                  className="h-1.5 w-10 rounded-full"
                  style={{ background: template.palette.accent }}
                />
                <p className="mt-3.5 text-[17px] font-semibold tracking-tight text-white">
                  {store.name}
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-white/45">
                  {store.tagline}
                </p>
                <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.16em] text-white/30">
                  {template.name} · {store.collections.length} aisles · {skus} SKUs
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-white/35">
          Templates
        </h2>
        <div className="mt-4 space-y-2.5">
          {templateList.map((template) => (
            <div
              key={template.id}
              className="flex gap-3.5 rounded-xl border border-white/10 bg-white/[0.02] p-4"
            >
              <div
                className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: template.palette.accent }}
              />
              <div>
                <p className="text-[14px] font-semibold tracking-tight text-white">
                  {template.name}
                </p>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-white/45">
                  {template.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
