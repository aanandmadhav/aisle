import Link from "next/link";
import type { Metadata } from "next";
import { storeList } from "@/data";
import { getTemplate, templateList } from "@/templates";

export const metadata: Metadata = {
  title: "Demo stores, Aisle",
  description:
    "Walk through the demo stores built with Aisle, including a live Shopify catalogue.",
};

export default function Demos() {
  return (
    <main className="marketing-page demos-page">
      <header className="site-nav">
        <Link className="aisle-mark" href="/" aria-label="Aisle home">aisle<span>↗</span></Link>
        <nav><Link href="/build">Build yours</Link><Link href="/#pledge">Pledge your store</Link></nav>
      </header>

      <section className="demos-intro">
        <h1>Demo stores</h1>
        <p>
          Player One is a real Chennai streetwear brand, running on its real
          catalogue with a live Shopify checkout. The other two are generated
          stores that show what different templates look like.
        </p>
      </section>

      <section className="demos-grid">
        {storeList.map((store) => {
          const template = getTemplate(store.templateId);
          const skus = store.collections.reduce((n, c) => n + c.products.length, 0);
          return (
            <Link key={store.handle} href={`/s/${store.handle}`} className="demo-card">
              <span className="demo-swatch" style={{ background: template.palette.accent }} />
              <strong>{store.name}</strong>
              <p>{store.tagline}</p>
              <span className="demo-meta">
                {template.name} · {store.collections.length} aisles · {skus} SKUs
              </span>
            </Link>
          );
        })}
      </section>

      <section className="demos-templates">
        <h2>Templates</h2>
        {templateList.map((template) => (
          <div key={template.id} className="template-row">
            <span className="demo-swatch" style={{ background: template.palette.accent }} />
            <div>
              <strong>{template.name}</strong>
              <p>{template.description}</p>
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
