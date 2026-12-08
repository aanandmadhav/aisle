import type { Metadata, Viewport } from "next";
import "./globals.css";

const DESCRIPTION =
  "Aisle turns a Shopify catalogue into a shop floor people walk through. Preview your public catalogue in a 3D showroom, with assisted brand styling and Shopify checkout.";

/** Set NEXT_PUBLIC_SITE_URL once the subdomain is decided; OG images need it absolute. */
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://aisle.mediamen.services";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Aisle, walk-in stores for Shopify",
  description: DESCRIPTION,
  openGraph: {
    title: "Aisle, walk-in stores for Shopify",
    description: DESCRIPTION,
    images: ["/marketing/hero-showroom.jpg"],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Aisle, walk-in stores for Shopify",
    description: DESCRIPTION,
    images: ["/marketing/hero-showroom.jpg"],
  },
};

export const viewport: Viewport = {
  themeColor: "#05060a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="bg-[#849782] text-[#20372a]">{children}</body>
    </html>
  );
}
