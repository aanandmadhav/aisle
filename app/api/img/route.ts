import type { NextRequest } from "next/server";

/**
 * Product image relay.
 *
 * Shopify's own CDN answers with access-control-allow-origin: *, so those
 * images are loaded straight into WebGL and never touch this route. Some
 * merchants serve photos from their own domain or a third-party CDN that sends
 * no CORS header at all, and a texture from one of those uploads as black.
 * This is the fallback for exactly that case, so one unusual host cannot make
 * a store look broken.
 */

const TIMEOUT_MS = 10_000;
/** A shelf label is a few hundred pixels. Anything this size is not one. */
const MAX_BYTES = 8 * 1024 * 1024;

const ALLOWED = /^image\//;

export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("u");
  if (!raw) return new Response("Missing url", { status: 400 });

  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return new Response("Bad url", { status: 400 });
  }

  // Same boundary as the catalogue fetch: this endpoint takes a url from the
  // public, so it must never be usable to reach our own network.
  const internal =
    target.protocol !== "https:" ||
    /^(localhost|.*\.local|.*\.internal)$/.test(target.hostname) ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(target.hostname);
  if (internal) return new Response("Refused", { status: 400 });

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      headers: { "User-Agent": "Aisle/1.0 (+https://aisle.mediamen.services)" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate: 86_400 },
    });
  } catch {
    return new Response("Upstream timed out", { status: 504 });
  }

  const type = upstream.headers.get("content-type") ?? "";
  if (!upstream.ok || !ALLOWED.test(type)) {
    return new Response("Not an image", { status: 415 });
  }

  const length = Number(upstream.headers.get("content-length") ?? 0);
  if (length > MAX_BYTES) return new Response("Too large", { status: 413 });

  const body = await upstream.arrayBuffer();
  if (body.byteLength > MAX_BYTES) return new Response("Too large", { status: 413 });

  return new Response(body, {
    headers: {
      "content-type": type,
      // The whole point: hand the texture loader a same-origin-safe image.
      "access-control-allow-origin": "*",
      "cache-control": "public, max-age=86400, immutable",
    },
  });
}
