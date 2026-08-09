/**
 * React Three Fiber sizes its canvas from a ResizeObserver and refuses to
 * create a renderer until that observer reports a non-zero box. A few
 * embedded webviews ship a ResizeObserver that exists but never fires, and
 * the shopper then gets a blank screen where the store should be.
 *
 * Probe once at startup, and if the native observer stays silent, swap in a
 * polling implementation before the canvas mounts.
 */

const PROBE_TIMEOUT_MS = 250;
const POLL_INTERVAL_MS = 250;

let ready: Promise<void> | null = null;

export function prepareResizeObserver(): Promise<void> {
  if (ready) return ready;

  ready = new Promise<void>((resolve) => {
    if (typeof window === "undefined") return resolve();

    const Native = window.ResizeObserver;
    if (!Native) {
      install();
      return resolve();
    }

    const probe = document.createElement("div");
    probe.style.cssText =
      "position:fixed;top:-9999px;left:-9999px;width:10px;height:10px;pointer-events:none";
    document.body.appendChild(probe);

    let settled = false;
    const finish = (broken: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        observer.disconnect();
      } catch {
        // A broken implementation may throw here too. Nothing to do.
      }
      probe.remove();
      if (broken) install();
      resolve();
    };

    const observer = new Native(() => finish(false));
    const timer = window.setTimeout(() => finish(true), PROBE_TIMEOUT_MS);
    observer.observe(probe);
  });

  return ready;
}

function install() {
  if (typeof window === "undefined") return;
  window.ResizeObserver = PollingResizeObserver as unknown as typeof ResizeObserver;
}

/** Minimal ResizeObserver that polls layout instead of listening for it. */
class PollingResizeObserver {
  private readonly targets = new Map<Element, { w: number; h: number }>();
  private timer: number | null = null;

  constructor(private readonly callback: ResizeObserverCallback) {}

  observe(target: Element) {
    this.targets.set(target, { w: -1, h: -1 });
    this.tick();
    if (this.timer === null) {
      this.timer = window.setInterval(() => this.tick(), POLL_INTERVAL_MS);
    }
  }

  unobserve(target: Element) {
    this.targets.delete(target);
    if (this.targets.size === 0) this.stop();
  }

  disconnect() {
    this.targets.clear();
    this.stop();
  }

  private stop() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private tick() {
    const entries: ResizeObserverEntry[] = [];
    for (const [target, last] of this.targets) {
      const rect = target.getBoundingClientRect();
      if (rect.width === last.w && rect.height === last.h) continue;
      last.w = rect.width;
      last.h = rect.height;
      entries.push({
        target,
        contentRect: rect,
        borderBoxSize: [{ inlineSize: rect.width, blockSize: rect.height }],
        contentBoxSize: [{ inlineSize: rect.width, blockSize: rect.height }],
        devicePixelContentBoxSize: [
          { inlineSize: rect.width, blockSize: rect.height },
        ],
      } as unknown as ResizeObserverEntry);
    }
    if (entries.length > 0) {
      this.callback(entries, this as unknown as ResizeObserver);
    }
  }
}
