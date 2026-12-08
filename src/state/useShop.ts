"use client";

import { create } from "zustand";
import type { CartLine, Product, ProductVariant } from "@/types";

/** Where the focused garment hangs, so the camera can frame the real thing. */
export interface FocusPose {
  position: [number, number, number];
  rotationY: number;
  /** Index into the hanging batch, so the rail can hide the original. */
  index: number;
}

interface ShopState {
  cart: CartLine[];
  selected: Product | null;
  focusPose: FocusPose | null;
  hovered: Product | null;
  cartOpen: boolean;
  /** Set once the shopper has moved, so we can hide the onboarding hint. */
  hasMoved: boolean;
  /** True while the trolley is parked within reach of the checkout counter. */
  atCounter: boolean;
  picked: Record<string, number>;
  /** Set on the first drag, so the "how to look around" note can retire. */
  hasLooked: boolean;

  add: (product: Product, qty?: number, variant?: ProductVariant) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;

  select: (product: Product | null, pose?: FocusPose | null) => void;
  hover: (product: Product | null) => void;
  setCartOpen: (open: boolean) => void;
  markMoved: () => void;
  markLooked: () => void;
  setAtCounter: (at: boolean) => void;
  recordPickup: (product: Product, qty: number) => void;
}

export const useShop = create<ShopState>((set) => ({
  cart: [],
  selected: null,
  focusPose: null,
  hovered: null,
  cartOpen: false,
  hasMoved: false,
  atCounter: false,
  picked: {},
  hasLooked: false,

  add: (product, qty = 1, variant) =>
    set((s) => {
      // Two sizes of the same shirt are two lines, not one.
      if (product.available === false || variant?.available === false || !Number.isInteger(qty) || qty < 1) return s;
      if (product.variants?.length && !variant) variant = product.variants.find(v => v.available);
      if (product.variants?.length && !variant) return s;
      const key = lineKey({ product, qty, variant });
      const existing = s.cart.find((l) => lineKey(l) === key);
      const cart = existing
        ? s.cart.map((l) => (lineKey(l) === key ? { ...l, qty: l.qty + qty } : l))
        : [...s.cart, { product, qty, variant }];
      return { cart };
    }),

  setQty: (key, qty) =>
    set((s) => ({
      cart:
        qty <= 0
          ? s.cart.filter((l) => lineKey(l) !== key)
          : s.cart.map((l) => (lineKey(l) === key ? { ...l, qty } : l)),
    })),

  remove: (key) => set((s) => ({ cart: s.cart.filter((l) => lineKey(l) !== key) })),

  clear: () => set({ cart: [] }),

  select: (product, pose = null) =>
    set({ selected: product, focusPose: product ? pose : null }),
  hover: (product) => set({ hovered: product }),
  setCartOpen: (cartOpen) => set({ cartOpen }),
  markMoved: () => set({ hasMoved: true }),
  markLooked: () => set({ hasLooked: true }),
  setAtCounter: (atCounter) => set({ atCounter }),
  recordPickup: (product, qty) => set(s => ({picked:{...s.picked,[product.id]:(s.picked[product.id]??0)+qty}})),
}));

/** Stable identity for a cart line: a product in one particular size. */
export function lineKey(line: CartLine): string {
  return `${line.product.id}::${line.variant?.id ?? line.product.variantId}`;
}

export function cartCount(cart: CartLine[]): number {
  return cart.reduce((n, l) => n + l.qty, 0);
}

export function cartSubtotal(cart: CartLine[]): number {
  return cart.reduce((n, l) => n + l.qty * (l.variant?.price ?? l.product.price), 0);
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
    .map((l) => `${numericVariantId(l.variant?.id ?? l.product.variantId)}:${l.qty}`)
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
