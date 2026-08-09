import * as THREE from "three";
import type { Product } from "@/types";

/**
 * Product labels.
 *
 * When a product has a Shopify CDN image we load it straight off the CDN at a
 * shelf-appropriate size. When it does not, we draw a wrapper on a canvas.
 * The 3D layer never knows the difference, which is what lets a merchant go
 * live without uploading a single asset.
 */

const cache = new Map<string, THREE.Texture>();

/** Ask Shopify's CDN for a small image. Cuts a 2MB hero down to ~20KB. */
export function shelfImageUrl(url: string, px = 320): string {
  if (!url.includes("cdn.shopify.com")) return url;
  const [base, query] = url.split("?");
  const params = new URLSearchParams(query);
  params.set("width", String(px));
  return `${base}?${params.toString()}`;
}

export function getLabelTexture(product: Product): THREE.Texture {
  const key = product.id;
  const hit = cache.get(key);
  if (hit) return hit;

  const texture = product.image
    ? loadImageTexture(shelfImageUrl(product.image))
    : drawWrapperTexture(product);

  cache.set(key, texture);
  return texture;
}

function loadImageTexture(url: string): THREE.Texture {
  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin("anonymous");
  const texture = loader.load(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function drawWrapperTexture(product: Product): THREE.Texture {
  const W = 256;
  const H = 448;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  const bg = product.labelColor ?? "#4a3529";
  const ink = product.labelInk ?? "#f6efe6";

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, lighten(bg, 0.14));
  grad.addColorStop(0.55, bg);
  grad.addColorStop(1, lighten(bg, -0.12));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Hairline frame.
  ctx.strokeStyle = withAlpha(ink, 0.28);
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, W - 32, H - 32);

  ctx.textAlign = "center";
  ctx.fillStyle = withAlpha(ink, 0.72);
  ctx.font = "600 19px 'Helvetica Neue', Arial, sans-serif";
  ctx.fillText(spaced(product.collection.toUpperCase()), W / 2, 74);

  ctx.fillStyle = ink;
  const lines = wrap(ctx, product.title.toUpperCase(), W - 76, "700 40px 'Helvetica Neue', Arial, sans-serif");
  const startY = H / 2 - ((lines.length - 1) * 46) / 2 - 8;
  lines.forEach((line, i) => ctx.fillText(line, W / 2, startY + i * 46));

  ctx.strokeStyle = withAlpha(ink, 0.5);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 34, H - 128);
  ctx.lineTo(W / 2 + 34, H - 128);
  ctx.stroke();

  if (product.labelNote) {
    ctx.fillStyle = withAlpha(ink, 0.85);
    ctx.font = "600 21px 'Helvetica Neue', Arial, sans-serif";
    ctx.fillText(spaced(product.labelNote.toUpperCase()), W / 2, H - 92);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Aisle header sign above each gondola. */
export function getSignTexture(text: string, bg: string, ink: string): THREE.Texture {
  const key = `sign:${text}:${bg}:${ink}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const W = 1024;
  const H = 160;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "700 62px 'Helvetica Neue', Arial, sans-serif";
  ctx.fillText(spaced(text.toUpperCase()), W / 2, H / 2 + 3);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  cache.set(key, texture);
  return texture;
}

function wrap(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  font: string
): string[] {
  ctx.font = font;
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

function spaced(text: string): string {
  return text.split("").join(" ");
}

function parse(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function lighten(hex: string, amount: number): string {
  const [r, g, b] = parse(hex);
  const f = (c: number) =>
    Math.round(amount >= 0 ? c + (255 - c) * amount : c * (1 + amount));
  return `rgb(${f(r)}, ${f(g)}, ${f(b)})`;
}

function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = parse(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
