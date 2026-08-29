import type { Metadata } from "next";
import { StoreBuilder } from "@/ui/StoreBuilder";

export const metadata: Metadata = {
  title: "Build a store, Aisle",
  description:
    "Paste any public Shopify address and walk through the catalogue as a shop floor. No install, no token, nothing to set up.",
};

export default function BuildPage() {
  return <StoreBuilder />;
}
