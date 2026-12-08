<div align="center">

# aisle ↗

### Walk-in 3D stores for Shopify.
**Paste a storefront URL. The shop floor builds itself.**

<img src="public/marketing/hero-showroom.webp" alt="Aisle showroom: a walk-in 3D store built from a Shopify catalogue" width="100%" />

[**Live demo**](https://aisle.mediamen.services) · [**Walk a real store**](https://aisle.mediamen.services/s/player-one) · [**Build yours**](https://aisle.mediamen.services/build) · [**Demo stores**](https://aisle.mediamen.services/demos)

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![React](https://img.shields.io/badge/React-19-149eca?logo=react)
![three.js](https://img.shields.io/badge/three.js-R3F-000?logo=three.js)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Shopify](https://img.shields.io/badge/Shopify-public%20catalogue-95bf47?logo=shopify&logoColor=white)

</div>

---

## Why

Online shops spend a fortune on photography and ads, then put every product in the same grid of squares. Nothing about it feels like *their* shop.

Aisle gives a Shopify brand a store you can actually walk into. No 3D work, no app to install, no API token. It reads the catalogue the storefront already publishes, lays it out on rails, shelves and counters, and hands checkout back to Shopify.

## What you can do

- 🛒 **Walk the floor.** WASD or tap-to-move, third-person camera, obstacle-aware routes.
- 👕 **Pick it up.** Rotate any product in 3D, read the details, drop it in the trolley.
- ⚡ **Build any store live.** Paste a Shopify domain on `/build` and walk its shelves seconds later.
- 🎨 **Five store templates.** Apparel, arcade, bakery, beauty and grocery, each with its own fixtures and mood.
- 🎵 **Atmosphere.** Brand artwork on the walls, in-store music, a checkout counter that sends you to the real Shopify cart.

## How it works

```mermaid
flowchart LR
    A[Shopify domain] --> B[Public catalogue fetch<br/>products · collections · images]
    B --> C[Normaliser<br/>classify each product's form]
    C --> D[Template + layout engine<br/>rails · gondolas · counters]
    D --> E[React Three Fiber scene<br/>rendered in the browser]
    E --> F[Trolley → Shopify checkout]
```

1. **Import.** The server reads the store's public catalogue through a shared, rate-limited fetcher with an image proxy.
2. **Normalise.** Real catalogues are messy. The normaliser strips the brand from titles, treats tags as hints about *category* rather than *shape*, and resolves each product to a physical form (hanging garment, jar, box, carton...).
3. **Lay out.** A template picks fixtures and the layout engine places every product, so the shelf and the trolley always agree on what a product looks like.
4. **Render.** Everything runs client-side. There is no AI inference per shopper: models and textures are made once and cached, and only catalogue data changes.

## Design decisions

| Decision | Why |
|---|---|
| Read the **public** catalogue for previews | Zero setup for the merchant. Exact stock and 3D media wait for an authorised Storefront API integration on paid stores. |
| **Authored base meshes** + real artwork over per-SKU AI meshes | A photo can't show the back of a shirt. Ten colours and four sizes should not mean forty generations. Image-to-3D is reserved for genuinely unique shapes, with human review. |
| Render **in the browser** | No per-visitor compute cost, and the store is just a link. |
| Payments **closed by default** | The Stripe setup checkout exists but stays behind config until scope, fulfilment and support are defined. Taking money before fulfilment exists is a worse bug than a missing feature. |

The full product spec, cost model and asset routing live in [`docs/URL-TO-STORE.md`](docs/URL-TO-STORE.md).

## Tech stack

**Next.js 16** (App Router, route handlers) · **React 19** · **React Three Fiber**, drei, postprocessing · **three.js** · **Zustand** · **Tailwind CSS 4** · **TypeScript**

```
app/            routes: homepage, /s/[store], /live/[domain], /build, /demos, API
src/three/      the 3D scene: showroom, rails, gondolas, garments, trolley, camera
src/data/       catalogue normaliser and demo stores
src/templates/  apparel · arcade · bakery · beauty · grocery
src/server/     Shopify import, public fetch, rate limiting, billing gate
src/ui/         HUD, product panel, cart drawer, store builder
scripts/        Shopify import and operator-only image-to-3D pipeline
docs/           product spec and cost model
```

## Run it locally

```bash
git clone https://github.com/aanandmadhav/aisle.git
cd aisle
npm install
cp .env.example .env.local   # optional: payments stay off without keys
npm run dev                  # http://localhost:3211
```

Then open `/s/player-one` to walk the demo store, or `/build` to try your own Shopify domain.

| Script | What it does |
|---|---|
| `npm run dev` | Dev server on port 3211 |
| `npm run build` | Production build |
| `npm run typecheck` | `tsc --noEmit` |

## Status and roadmap

**Working today:** public Shopify import, five templates, walkable showroom, procedural garments, 3D product inspection, trolley and checkout hand-off, live store builder, config-gated setup checkout.

**Next up:**
- [ ] Test suite for the normaliser and layout engine (pure functions, fixture catalogues)
- [ ] Merchant accounts and durable import jobs with retries
- [ ] GLB asset pipeline: validate, optimise, review before publish
- [ ] Authorised Shopify Storefront API sync for stock and 3D media
- [ ] Stripe webhook fulfilment
- [ ] Instancing, LOD and texture budgets for 120+ product stores on phones

## Who's building this

**Aanand Madhav**, UX designer and developer, nine years in, most of it building and fixing Shopify stores. I tried this idea years ago with hired game developers and shelved it. Everything that made it impossible then is cheap now, so I'm rebuilding it in the open.

[aanandmadhav.com](https://www.aanandmadhav.com) · [@aanandmadhav.ai](https://www.instagram.com/aanandmadhav.ai)

<sub>Player One, the first store on Aisle, is a real streetwear brand shown with its public catalogue.</sub>
