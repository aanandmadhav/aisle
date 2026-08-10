"use client";

import { useState } from "react";
import type { StoreData, StoreTemplate } from "@/types";
import {
  cartSubtotal,
  checkoutUrl,
  formatMoney,
  lineKey,
  useShop,
} from "@/state/useShop";

export function CartDrawer({
  store,
  template,
}: {
  store: StoreData;
  template: StoreTemplate;
}) {
  const open = useShop((s) => s.cartOpen);
  const setCartOpen = useShop((s) => s.setCartOpen);
  const cart = useShop((s) => s.cart);
  const setQty = useShop((s) => s.setQty);
  const [permalink, setPermalink] = useState<string | null>(null);

  const subtotal = cartSubtotal(cart);
  const currency = cart[0]?.product.currency ?? "GBP";

  const checkout = () => {
    const url = checkoutUrl(store.domain, cart);
    if (store.demo) {
      setPermalink(url);
      return;
    }
    window.location.href = url;
  };

  return (
    <div
      className={`absolute inset-0 z-40 ${open ? "" : "pointer-events-none"}`}
      aria-hidden={!open}
    >
      <button
        type="button"
        aria-label="Close cart"
        onClick={() => setCartOpen(false)}
        className={`absolute inset-0 cursor-default bg-neutral-900/35 backdrop-blur-[2px] transition-opacity duration-200 ${
          open ? "opacity-100" : "opacity-0"
        }`}
      />

      <aside
        className={`absolute inset-y-0 right-0 flex w-full max-w-sm flex-col bg-white shadow-[0_0_60px_rgba(0,0,0,0.25)] transition-transform duration-300 ease-out ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <header className="flex items-center justify-between border-b border-neutral-150 px-5 py-4">
          <h2 className="text-[15px] font-semibold tracking-tight text-neutral-900">
            Your basket
          </h2>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            className="rounded-lg px-2 py-1 text-sm font-medium text-neutral-500"
          >
            Close
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {cart.length === 0 ? (
            <p className="mt-8 text-center text-[13px] text-neutral-500">
              Nothing in here yet. Walk the aisles and tap something.
            </p>
          ) : (
            <ul className="space-y-3.5">
              {cart.map((line) => (
                <li key={lineKey(line)} className="flex items-start gap-3">
                  <div
                    className="h-14 w-9 shrink-0 rounded-md"
                    style={{
                      background: line.product.labelColor ?? "#4a3529",
                      backgroundImage: line.product.image
                        ? `url(${line.product.image})`
                        : undefined,
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-neutral-900">
                      {line.product.title}
                    </p>
                    {line.variant?.title && (
                      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                        Size {line.variant.title}
                      </p>
                    )}
                    <p className="text-[12px] tabular-nums text-neutral-500">
                      {formatMoney(line.product.price, line.product.currency)}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <QtyButton
                        label="−"
                        onClick={() => setQty(lineKey(line), line.qty - 1)}
                      />
                      <span className="text-[12px] font-semibold tabular-nums text-neutral-800">
                        {line.qty}
                      </span>
                      <QtyButton
                        label="+"
                        onClick={() => setQty(lineKey(line), line.qty + 1)}
                      />
                    </div>
                  </div>
                  <p className="text-[13px] font-semibold tabular-nums text-neutral-900">
                    {formatMoney(
                      line.product.price * line.qty,
                      line.product.currency
                    )}
                  </p>
                </li>
              ))}
            </ul>
          )}

          {permalink && (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                Demo store
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-amber-900">
                A real store hands off to Shopify checkout at this permalink.
                No API call, no app install.
              </p>
              <code className="mt-2 block break-all rounded-lg bg-white/70 p-2 text-[10px] leading-relaxed text-amber-900">
                {permalink}
              </code>
            </div>
          )}
        </div>

        <footer className="border-t border-neutral-150 px-5 py-4">
          <div className="mb-3 flex items-baseline justify-between">
            <span className="text-[13px] text-neutral-500">Subtotal</span>
            <span className="text-[17px] font-semibold tabular-nums text-neutral-900">
              {formatMoney(subtotal, currency)}
            </span>
          </div>
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={checkout}
            className="w-full rounded-xl px-4 py-3.5 text-sm font-semibold text-white transition-transform active:scale-[0.98] disabled:opacity-40"
            style={{ background: template.palette.accent }}
          >
            Checkout on Shopify
          </button>
          <p className="mt-2 text-center text-[10.5px] text-neutral-400">
            Payment, tax and shipping are handled by Shopify
          </p>
        </footer>
      </aside>
    </div>
  );
}

function QtyButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-6 w-6 rounded-md border border-neutral-200 text-[13px] font-semibold leading-none text-neutral-600"
    >
      {label}
    </button>
  );
}
