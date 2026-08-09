"use client";

import { create } from "zustand";
import type { CartLine, Product } from "@/types";

export type MoveMode = "point" | "free";

interface ShopState {
  cart: CartLine[];
  selected: Product | null;
  hovered: Product | null;
  cartOpen: boolean;
  mode: MoveMode;
  /** Set once the shopper has moved, so we can hide the onboarding hint. */
  hasMoved: boolean;

  add: (product: Product, qty?: number) => void;
  setQty: (productId: string, qty: number) => void;
  remove: (productId: string) => void;
  clear: () => void;

  select: (product: Product | null) => void;
  hover: (product: Product | null) => void;
  setCartOpen: (open: boolean) => void;
  setMode: (mode: MoveMode) => void;
  markMoved: () => void;
}

export const useShop = create<ShopState>((set) => ({
  cart: [],
  selected: null,
  hovered: null,
  cartOpen: false,
  mode: "point",
  hasMoved: false,

  add: (product, qty = 1) =>
    set((s) => {
      const existing = s.cart.find((l) => l.product.id === product.id);
      const cart = existing
        ? s.cart.map((l) =>
            l.product.id === product.id ? { ...l, qty: l.qty + qty } : l
          )
        : [...s.cart, { product, qty }];
      return { cart };
    }),

  setQty: (productId, qty) =>
    set((s) => ({
      cart:
        qty <= 0
          ? s.cart.filter((l) => l.product.id !== productId)
          : s.cart.map((l) => (l.product.id === productId ? { ...l, qty } : l)),
    })),

  remove: (productId) =>
    set((s) => ({ cart: s.cart.filter((l) => l.product.id !== productId) })),

  clear: () => set({ cart: [] }),

  select: (product) => set({ selected: product }),
  hover: (product) => set({ hovered: product }),
  setCartOpen: (cartOpen) => set({ cartOpen }),
  setMode: (mode) => set({ mode }),
  markMoved: () => set({ hasMoved: true }),
}));

export function cartCount(cart: CartLine[]): number {
  return cart.reduce((n, l) => n + l.qty, 0);
}

export function cartSubtotal(cart: CartLine[]): number {
  return cart.reduce((n, l) => n + l.qty * l.product.price, 0);
}

/**
 * Shopify cart permalink. Works against any store with no API call and no
 * app install, and hands the shopper straight to Shopify's own checkout,
 * which is where every payment method and tax rule already lives.
 *
 * https://{domain}/cart/{variantId}:{qty},{variantId}:{qty}
 */
export function checkoutUrl(domain: string, cart: CartLine[]): string {
  const pairs = cart
    .map((l) => `${numericVariantId(l.product.variantId)}:${l.qty}`)
    .join(",");
  return `https://${domain}/cart/${pairs}`;
}

/** Accepts either a raw id or a Storefront API GID. */
function numericVariantId(variantId: string): string {
  const match = variantId.match(/(\d+)\s*$/);
  return match ? match[1] : variantId;
}

export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}
