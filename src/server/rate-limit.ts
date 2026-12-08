/**
 * Per-IP budget for the one route that makes outbound requests on our behalf.
 *
 * Deliberately in-process. A build is cheap for us and expensive for nobody,
 * so the thing worth stopping is a script looping distinct domains through our
 * IP: that burns function time and points our egress at other people's stores.
 * A shared store (Redis, KV) would count exactly across instances, at the cost
 * of a service, a key and a network hop on every request. This counts per
 * instance instead, which under-counts when Vercel runs several, and resets on
 * a cold start. It is a brake, not a gate, and it is honest about that.
 *
 * Repeat builds of the SAME domain mostly never arrive here: the route is
 * cached at the edge for STORE_REVALIDATE, so the budget is really a budget on
 * distinct domains, which is exactly the abuse shape.
 */
const WINDOW_MS = 60_000;
/** Distinct-domain builds one person can start in a minute. */
const PER_IP = 8;
/** Circuit breaker for the whole instance, so a botnet cannot multiply PER_IP. */
const PER_INSTANCE = 120;
/** Past this many tracked clients we sweep before inserting. */
const SWEEP_AT = 5_000;

type Window = {count: number; resetAt: number};
const clients = new Map<string, Window>();
let instance: Window = {count: 0, resetAt: 0};

/** Vercel sets x-forwarded-for; the left-most entry is the real client. */
export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function take(window: Window, limit: number, now: number): {ok: boolean; retryAfter: number} {
  if (now >= window.resetAt) {
    window.count = 0;
    window.resetAt = now + WINDOW_MS;
  }
  if (window.count >= limit) {
    return {ok: false, retryAfter: Math.max(1, Math.ceil((window.resetAt - now) / 1000))};
  }
  window.count += 1;
  return {ok: true, retryAfter: 0};
}

export type RateVerdict = {ok: true} | {ok: false; retryAfter: number; scope: "ip" | "instance"};

export function checkRate(request: Request): RateVerdict {
  const now = Date.now();

  const global = take(instance, PER_INSTANCE, now);
  if (!global.ok) return {ok: false, retryAfter: global.retryAfter, scope: "instance"};

  const key = clientKey(request);
  let window = clients.get(key);
  if (!window) {
    if (clients.size >= SWEEP_AT) {
      for (const [id, w] of clients) if (now >= w.resetAt) clients.delete(id);
    }
    window = {count: 0, resetAt: 0};
    clients.set(key, window);
  }

  const mine = take(window, PER_IP, now);
  if (!mine.ok) return {ok: false, retryAfter: mine.retryAfter, scope: "ip"};
  return {ok: true};
}
