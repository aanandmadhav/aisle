import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { DemoCard } from "@/ui/DemoCard";
import { PledgeForm } from "@/ui/PledgeForm";
import { getStore } from "@/data";
import { templateList } from "@/templates";

const COFFEE_URL = "https://buymeacoffee.com/aanand";
const DEMO_HANDLE = "player-one";

/**
 * The photo is dropped in by hand rather than committed as a placeholder, so
 * the section degrades to initials instead of shipping a stock face.
 */
function findPortrait() {
  const dir = path.join(process.cwd(), "public", "marketing");
  const hit = ["aanand.webp", "aanand.jpg", "aanand.jpeg", "aanand.png"].find(
    (name) => fs.existsSync(path.join(dir, name))
  );
  return hit ? `/marketing/${hit}` : null;
}

const STEPS = [
  {
    n: "01",
    title: "Point it at your storefront",
    body: "Paste your Shopify domain. Aisle reads what is already public: your products, collections, photos, prices and variants. No app to install, no API token to generate, no theme to touch.",
  },
  {
    n: "02",
    title: "Your collections become aisles",
    body: "Every collection turns into a run of rails or shelving, every product gets its own stretch with a name sign above it and one item per size beneath. Your own product photo shows on the tag when a shopper picks something up.",
  },
  {
    n: "03",
    title: "Checkout stays on Shopify",
    body: "The trolley hands straight back to your normal Shopify checkout, with your payment methods, discounts, taxes and shipping rules. Aisle never sits between you and the money.",
  },
];

const NOT_NEEDED = [
  ["No 3D work", "Nothing in your catalogue is modelled. A garment is one shape tinted to your product colour, and your real photo does the rest."],
  ["No app install", "It runs as its own link. Nothing is added to your theme, and nothing can break your storefront."],
  ["No API token", "It reads the catalogue your storefront already publishes."],
  ["Works on a phone", "Around 200KB of runtime, not a 30MB game engine. Drag to look, tap to walk."],
];

export default function Home() {
  const store = getStore(DEMO_HANDLE);
  const skus = store?.collections.reduce((n, c) => n + c.products.length, 0) ?? 0;
  const portrait = findPortrait();

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6">
        <span className="font-mono text-[11px] font-bold uppercase tracking-[0.32em] text-white">
          Aisle
        </span>
        <nav className="flex items-center gap-5">
          <Link
            href="/build"
            className="text-[13px] text-white/45 transition-colors hover:text-white"
          >
            Build yours
          </Link>
          <Link
            href="/demos"
            className="text-[13px] text-white/45 transition-colors hover:text-white"
          >
            Demos
          </Link>
          <a
            href="#pledge"
            className="rounded-full border border-white/15 px-4 py-2 text-[13px] text-white/80 transition-colors hover:border-white/40 hover:text-white"
          >
            Pledge your store
          </a>
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-5xl px-6 pt-10 pb-14 sm:pt-16">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#3de1ff]">
          For Shopify stores
        </p>
        <h1 className="mt-5 max-w-3xl text-[40px] font-semibold leading-[1.02] tracking-[-0.03em] text-white sm:text-6xl">
          Give your store its footfall back.
        </h1>
        <p className="mt-6 max-w-xl text-[16px] leading-relaxed text-white/55">
          Aisle turns a Shopify catalogue into a shop floor people walk through,
          pushing a trolley past your products. Point it at your domain and the
          store builds itself. You do no 3D work at all.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            href="/build"
            className="rounded-full bg-[#ff2e6e] px-7 py-3.5 text-[14px] font-semibold text-white transition-transform active:scale-[0.98]"
          >
            Build your store now
          </Link>
          <a
            href="#demo"
            className="rounded-full border border-white/15 px-7 py-3.5 text-[14px] font-medium text-white/80 transition-colors hover:border-white/40 hover:text-white"
          >
            Walk into a live store
          </a>
          <a
            href="#pledge"
            className="rounded-full border border-white/15 px-7 py-3.5 text-[14px] font-medium text-white/80 transition-colors hover:border-white/40 hover:text-white"
          >
            I want this for my store
          </a>
        </div>
      </section>

      {/* Demo */}
      <section id="demo" className="mx-auto max-w-5xl scroll-mt-20 px-6">
        <DemoCard
          href={`/s/${DEMO_HANDLE}`}
          poster="/marketing/hero-aisle.webp"
          label="Player One, Chennai"
          meta={`${skus} real products · ${store?.collections.length ?? 0} aisles · live Shopify checkout`}
        />
        <p className="mt-4 max-w-2xl text-[13.5px] leading-relaxed text-white/40">
          This is not a video. It opens the real store, on a real streetwear
          catalogue at real prices, and the basket really does hand off to a
          Shopify checkout. Drag to look around, WASD or the arrows to drive,
          tap a garment to pick it up.
        </p>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-5xl px-6 py-24">
        <h2 className="max-w-2xl text-[28px] font-semibold leading-tight tracking-[-0.02em] text-white sm:text-[34px]">
          Plug in your storefront. That is the whole setup.
        </h2>
        <div className="mt-12 grid gap-10 sm:grid-cols-3">
          {STEPS.map((step) => (
            <div key={step.n}>
              <p className="font-mono text-[11px] font-bold tracking-[0.2em] text-[#ff2e6e]">
                {step.n}
              </p>
              <h3 className="mt-3 text-[17px] font-semibold tracking-tight text-white">
                {step.title}
              </h3>
              <p className="mt-2.5 text-[14px] leading-relaxed text-white/50">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* The honest constraints, sold as features because they are */}
      <section className="border-y border-white/10 bg-white/[0.015]">
        <div className="mx-auto max-w-5xl px-6 py-20">
          <h2 className="max-w-xl text-[24px] font-semibold leading-tight tracking-[-0.02em] text-white sm:text-[30px]">
            The reason any catalogue works on day one
          </h2>
          <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-white/50">
            Every walk-in store built before this one died on the same thing:
            somebody had to model the products. Aisle never does. A rail of three
            hundred shirts is one shape drawn three hundred times, so there is
            nothing to make and nothing to download.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/marketing/rail-detail.webp"
            alt="A garment rail with one item per size, each carrying a swing ticket, under a lit name sign"
            className="mt-10 w-full rounded-2xl border border-white/10"
          />
          <div className="mt-12 grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {NOT_NEEDED.map(([title, body]) => (
              <div key={title} className="flex gap-4">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#3de1ff]" />
                <div>
                  <h3 className="text-[15px] font-semibold tracking-tight text-white">
                    {title}
                  </h3>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-white/50">
                    {body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Templates */}
      <section className="mx-auto max-w-5xl px-6 py-24">
        <h2 className="text-[24px] font-semibold leading-tight tracking-[-0.02em] text-white sm:text-[30px]">
          Pick the room, not the renderer
        </h2>
        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-white/50">
          Templates set the fixtures, the lighting and the palette. Player One
          runs the neon arcade because the brand is named after a game.
        </p>
        <div className="mt-10 grid gap-3 sm:grid-cols-2">
          {templateList.map((template) => (
            <div
              key={template.id}
              className="rounded-2xl border border-white/10 bg-white/[0.02] p-5"
            >
              <div
                className="h-1.5 w-10 rounded-full"
                style={{ background: template.palette.accent }}
              />
              <p className="mt-3.5 text-[16px] font-semibold tracking-tight text-white">
                {template.name}
              </p>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/45">
                {template.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* About */}
      <section className="border-y border-white/10 bg-white/[0.015]">
        <div className="mx-auto flex max-w-5xl flex-col gap-10 px-6 py-20 sm:flex-row sm:items-start sm:gap-14">
          <div className="shrink-0">
            {portrait ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={portrait}
                alt="Aanand Madhav"
                className="h-36 w-36 rounded-2xl bg-white object-cover sm:h-44 sm:w-44"
              />
            ) : (
              <div className="flex h-36 w-36 items-center justify-center rounded-2xl border border-white/12 bg-white/[0.03] font-mono text-2xl font-bold tracking-[0.1em] text-white/40 sm:h-44 sm:w-44">
                AM
              </div>
            )}
          </div>
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.26em] text-white/35">
              Who is building this
            </p>
            <h2 className="mt-4 text-[24px] font-semibold leading-tight tracking-[-0.02em] text-white sm:text-[30px]">
              Aanand Madhav
            </h2>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-white/55">
              I am a UX designer and developer, nine years in, most of it spent
              building and fixing Shopify stores. I have watched a lot of good
              brands pour money into photography and ads and still end up with a
              grid of squares that feels nothing like their actual shop.
            </p>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-white/55">
              I tried this idea years ago with hired game developers and shelved
              it. Everything that made it impossible then is cheap now, so I
              rebuilt it in the open. Player One is the first store on it.
            </p>
            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[13.5px]">
              <a
                href="https://www.aanandmadhav.com"
                className="text-white/60 underline-offset-4 hover:text-white hover:underline"
              >
                aanandmadhav.com
              </a>
              <a
                href="https://www.instagram.com/aanandmadhav.ai"
                className="text-white/60 underline-offset-4 hover:text-white hover:underline"
              >
                @aanandmadhav.ai
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Pledge */}
      <section id="pledge" className="mx-auto max-w-3xl scroll-mt-16 px-6 py-24">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#ff2e6e]">
          Pledge your store
        </p>
        <h2 className="mt-5 text-[28px] font-semibold leading-tight tracking-[-0.02em] text-white sm:text-[36px]">
          Want yours walkable?
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-white/55">
          This is being built on demand, in public. Tell me you want it and I
          will build it for real stores first, starting with the ones on this
          list. There is nothing to pay and nothing to install.
        </p>
        <div className="mt-9">
          <PledgeForm />
        </div>
      </section>

      {/* Coffee */}
      <section className="mx-auto max-w-3xl px-6 pb-24">
        <div className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-white/[0.02] p-7 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[16px] font-semibold tracking-tight text-white">
              Not a merchant, still want it to exist?
            </p>
            <p className="mt-1.5 text-[14px] leading-relaxed text-white/45">
              A coffee keeps the nights it gets built in.
            </p>
          </div>
          <a
            href={COFFEE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 rounded-full border border-[#ff2e6e] bg-[#ff2e6e]/15 px-6 py-3 text-[14px] font-semibold text-white transition-colors hover:bg-[#ff2e6e]/30"
          >
            Buy me a coffee
          </a>
        </div>
      </section>

      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-8">
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-white/25">
            Aisle · walk-in stores for Shopify
          </p>
          <div className="flex gap-5 text-[13px] text-white/40">
            <Link href="/demos" className="hover:text-white">
              Demos
            </Link>
            <a href={COFFEE_URL} target="_blank" rel="noopener noreferrer" className="hover:text-white">
              Support
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
