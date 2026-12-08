# URL to a ready 3D store

Date: 2026-09-11

## Recommendation

Launch an assisted service first, backed by an automated importer and renderer. A merchant supplies their Shopify URL, receives a preview, approves a bounded scope and pays a setup fee. An operator reviews the products, artwork and room, then delivers a hosted link. Aim for 2–6 working hours for a pilot of 10–20 products sharing supported shapes, after all required assets are present. This is a planning estimate to validate with real pilots, not a measured production SLA. Bespoke products, missing artwork and revision rounds extend it.

Do not sell unlimited precise 3D reconstruction from one URL. A photograph cannot establish unseen garment graphics, construction or dimensions. Preview quality and production-ready fidelity are different deliverables.

## What the URL can provide

- Public Shopify product titles, images, prices, variants and availability where exposed.
- Collections and brand metadata when the theme exposes them. Logo discovery remains best effort; this sample store needed its existing local logo.
- Shopify-hosted 3D assets through a merchant-authorised Storefront API integration. Prefer existing merchant models over regenerating them.
- Exact stock quantities and reliable ongoing synchronisation require an authorised integration and explicit scopes. A public feed is not a complete inventory integration.
- Non-Shopify sites need separate adapters. The current implementation supports Shopify, not arbitrary commerce platforms.

## Asset routing

1. **Existing GLB:** validate, normalise scale, optimise and reuse.
2. **Supported shape:** use an authored base mesh. Fit, colour and UV artwork are product data. Ten colours and four sizes do not need forty AI generations.
3. **Unique shape with useful references:** queue an image-to-3D job; retain its task id, review the output, optimise and store the GLB on our own storage.
4. **Insufficient references:** request flat artwork/front-back photos or quote modelling separately. Never silently invent the back of a real garment.

For apparel, an authored sewn mesh with separately placed original artwork is the preferred baseline. Generating a mesh from a model wearing a shirt can incorporate the person, distort print, or guess the back. AI-generated assets need review before being treated as accurate merchandise.

## Local first, cloud later

The browser renders the 3D environment. There is no AI inference cost per shopper. Models and textures are created once, stored and cached; only catalogue data changes frequently.

A local operator can run the same pipeline initially. Moving it to the cloud changes execution and orchestration, not the product rendering method. A production cloud version needs authentication, verified merchant access, durable jobs, object storage/CDN, per-order generation budgets, retries with idempotency, webhook handling, review/publish state and billing entitlements.

ChatGPT/OpenAI can assist with classification, structured scene configuration and artwork preparation. Its image-generation API produces images; a usable mesh needs procedural modelling, an existing model or a dedicated 3D provider. Do not build a production pipeline that depends on an interactive Codex conversation remaining open.

## Cost model

Use: base-form work + artwork preparation + unique-mesh generation/retries + human review + hosting/support.

Meshy's published API pricing on the research date lists 30 credits for a textured Meshy-6/7 image-to-3D call; a Smart Topology textured call is listed at 15 credits. API credits are distinct from assuming a consumer subscription provides free production use. Verify the purchased credit rate before quoting dollars.

Example, not a vendor quote: 20 unique textured meshes at 30 credits each need 600 credits for one pass, or 1,800 credits if every product takes three attempts. Reusing a shirt mesh and changing artwork avoids that per-SKU mesh cost. Quality, not the API response time, usually determines fulfilment effort.

Quote a fixed setup fee with a product/shape/artwork allowance. Charge additional custom models separately. Charge a monthly hosting/sync fee only once those services and their operating costs are established. A useful pricing rule is `(labour + generation + onboarding costs) / (1 - target gross margin)`, with a separate recurring budget for hosting and support. No customer price has been approved in this project.

## Current build status

Implemented: wider mineral-green showroom; volumetric procedural tees with collars, sleeves, hems and cloth shading; one Wheat shirt chest-print treatment based on the actual reference; rotatable 3D product inspection; trolley and obstacle-aware tap routes; searchable fallback; public Shopify import; reviewed local GLB manifest; operator-only Meshy generation script; configuration-gated Stripe setup checkout.

Not complete: accurate artwork for the full catalogue; garment-pattern reconstruction; automatically reviewed custom models; asset upload/review UI; persistent merchant accounts and jobs; authorised Shopify sync; public hosting entitlements; automated fulfilment and payment webhooks. No real payment or paid 3D generation was run. The current paid flow represents an assisted service and is disabled by default, not a finished subscription SaaS.

The public preview remains free and accessible. It is not a paid publishing entitlement. Do not open the payment gate until the setup scope, price, receipt/support process and manual fulfilment owner are defined and Stripe test checkout is verified. For automated fulfilment, add a durable webhook-driven order system before launch.

The current importer has catalogue/collection caps (including 120 products in normalisation) and a best-effort currency fallback. Expose these limitations in a production import report before charging for a complete store.

## Sources

- Shopify model media and scope: https://shopify.dev/docs/api/storefront/latest/objects/Model3d
- Shopify product media query: https://shopify.dev/docs/api/storefront/latest/queries/product
- Meshy API credit pricing: https://docs.meshy.ai/en/api/pricing
- Meshy image-to-3D contract: https://docs.meshy.ai/en/api/image-to-3d
- Meshy retention: https://docs.meshy.ai/en/api/asset-retention (non-enterprise API assets retained up to three days; copy successful outputs promptly)
- OpenAI image generation: https://developers.openai.com/api/docs/guides/image-generation
- Stripe fulfilment: https://docs.stripe.com/checkout/fulfillment
