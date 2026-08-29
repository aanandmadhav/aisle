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

/**
 * A shelf-sized, CORS-safe url for a product photo.
 *
 * Shopify's CDN resizes on request and answers every origin, so those load
 * straight into WebGL: no bandwidth of ours, no proxy hop, and a 2MB hero cut
 * to about 20KB. Every other host is relayed, because a photo served without
 * a CORS header uploads as a black texture and there is no way to detect that
 * before it has already happened.
 */
export function shelfImageUrl(url: string, px = 256): string {
  if (url.includes("cdn.shopify.com")) {
    const [base, query] = url.split("?");
    const params = new URLSearchParams(query);
    params.set("width", String(px));
    return `${base}?${params.toString()}`;
  }
  if (/^https:\/\//.test(url)) return `/api/img?u=${encodeURIComponent(url)}`;
  return url;
}

/**
 * The face of a product on the shelf.
 *
 * Never the raw photo stretched onto the label quad: a square Shopify photo on
 * a tall box front distorts, and hundreds of white-background cutouts side by
 * side read as a smear. The photo is cropped to the label's own aspect and
 * framed in the product's colour, so an arbitrary catalogue arrives looking
 * like packaging rather than like a contact sheet.
 */
export function getLabelTexture(product: Product, aspect = 0.62): THREE.Texture {
  const key = `${product.id}:${aspect.toFixed(2)}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const texture = product.image
    ? drawPackTexture(product, aspect)
    : drawWrapperTexture(product, aspect);

  cache.set(key, texture);
  return texture;
}

/**
 * Short side of a pack label, in pixels.
 *
 * A shelf label covers about sixty screen pixels from the walkway, so this is
 * already generous. It is small because it is multiplied by the catalogue: at
 * 512 a three-hundred product store allocated hundreds of megabytes of texture
 * and lost the WebGL context outright. Raise it only with that in mind.
 */
const LABEL_PX = 176;

function drawPackTexture(product: Product, aspect: number): THREE.Texture {
  const H = aspect >= 1 ? Math.round(LABEL_PX / aspect) : LABEL_PX;
  const W = Math.max(96, Math.round(H * aspect));
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  const border = product.labelColor ?? "#4a3529";
  ctx.fillStyle = border;
  ctx.fillRect(0, 0, W, H);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const image = new Image();
  image.crossOrigin = "anonymous";
  image.onload = () => {
    const pad = Math.round(Math.min(W, H) * 0.055);
    const bw = W - pad * 2;
    const bh = H - pad * 2;

    // Cover, not contain. A letterboxed photo leaves dead bands that make the
    // whole shelf look like a slideshow.
    const scale = Math.max(bw / image.width, bh / image.height);
    const dw = image.width * scale;
    const dh = image.height * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad, pad, bw, bh);
    ctx.clip();
    ctx.drawImage(image, pad + (bw - dw) / 2, pad + (bh - dh) / 2, dw, dh);
    ctx.restore();

    // Hairline, so two pale packs side by side still read as two packs.
    ctx.strokeStyle = "rgba(0,0,0,0.22)";
    ctx.lineWidth = 2;
    ctx.strokeRect(pad + 1, pad + 1, bw - 2, bh - 2);

    texture.needsUpdate = true;
  };
  image.onerror = () => {
    // A dead image url must not leave a flat colour block on the shelf.
    const fallback = drawWrapperCanvas(product, W, H);
    ctx.drawImage(fallback, 0, 0);
    texture.needsUpdate = true;
  };
  image.src = shelfImageUrl(product.image!);

  return texture;
}

/**
 * A brand asset recoloured on a canvas.
 *
 * Merchants hand over one logo, almost always black artwork on transparency,
 * and half the templates are dark rooms. Rather than ask for a second export
 * we treat the alpha channel as a mask and paint through it, so the one file
 * they already have works on any wall.
 *
 * Omit the tint to use the artwork as supplied, which is what photographs and
 * full-colour panels want.
 */
export interface BrandTextureOptions {
  /** Paint the artwork through its own alpha in this colour. */
  tint?: string;
  /**
   * Fractional band of the source to keep, measured from the top. Logo files
   * are usually a wide mark centred on a square canvas, and a square panel
   * wastes most of a counter face.
   */
  crop?: { y: number; h: number };
}

export function getBrandTexture(
  url: string,
  { tint, crop }: BrandTextureOptions = {}
): THREE.Texture {
  const key = `brand:${url}:${tint ?? "as-is"}:${
    crop ? `${crop.y}-${crop.h}` : "full"
  }`;
  const hit = cache.get(key);
  if (hit) return hit;

  const canvas = document.createElement("canvas");
  // Something has to exist before the image arrives, or three uploads a
  // zero-by-zero texture and warns.
  canvas.width = 8;
  canvas.height = 8;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const image = new Image();
  image.crossOrigin = "anonymous";
  image.onload = () => {
    const sy = crop ? Math.round(image.height * crop.y) : 0;
    const sh = crop ? Math.round(image.height * crop.h) : image.height;
    const max = 1024;
    const scale = Math.min(1, max / Math.max(image.width, sh));
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(sh * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, sy, image.width, sh, 0, 0, canvas.width, canvas.height);
    if (tint) {
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = "source-over";
    }
    texture.needsUpdate = true;
  };
  image.src = url;

  cache.set(key, texture);
  return texture;
}

/**
 * The wrapper a product gets when it has no usable photo.
 *
 * Drawn rather than downloaded, so a catalogue with missing images still fills
 * a shelf with things that look like products instead of grey blanks.
 */
function drawWrapperCanvas(
  product: Product,
  W: number,
  H: number
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  const bg = product.labelColor ?? "#4a3529";
  const ink = product.labelInk ?? "#f6efe6";
  // Every measurement is a fraction of the card, so one drawing works on a
  // tall box front and on a wide cake carton alike.
  const u = Math.min(W, H);

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, lighten(bg, 0.14));
  grad.addColorStop(0.55, bg);
  grad.addColorStop(1, lighten(bg, -0.12));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = withAlpha(ink, 0.28);
  ctx.lineWidth = Math.max(2, u * 0.012);
  ctx.strokeRect(u * 0.06, u * 0.06, W - u * 0.12, H - u * 0.12);

  ctx.textAlign = "center";
  ctx.fillStyle = withAlpha(ink, 0.72);
  ctx.font = `600 ${Math.round(u * 0.075)}px 'Helvetica Neue', Arial, sans-serif`;
  ctx.fillText(spaced(product.collection.toUpperCase()), W / 2, H * 0.17);

  ctx.fillStyle = ink;
  const titleSize = Math.round(u * 0.155);
  const lines = wrap(
    ctx,
    product.title.toUpperCase(),
    W - u * 0.3,
    `700 ${titleSize}px 'Helvetica Neue', Arial, sans-serif`
  );
  const step = titleSize * 1.15;
  const startY = H / 2 - ((lines.length - 1) * step) / 2;
  lines.forEach((line, i) => ctx.fillText(line, W / 2, startY + i * step));

  if (product.labelNote) {
    ctx.fillStyle = withAlpha(ink, 0.85);
    ctx.font = `600 ${Math.round(u * 0.08)}px 'Helvetica Neue', Arial, sans-serif`;
    ctx.fillText(spaced(product.labelNote.toUpperCase()), W / 2, H * 0.87);
  }

  return canvas;
}

function drawWrapperTexture(product: Product, aspect: number): THREE.Texture {
  const H = aspect >= 1 ? Math.round(LABEL_PX / aspect) : LABEL_PX;
  const W = Math.max(96, Math.round(H * aspect));
  const texture = new THREE.CanvasTexture(drawWrapperCanvas(product, W, H));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * Swing ticket on a garment's chest, carrying its size. Only a handful of
 * distinct labels exist in a store, so these cache down to a few textures.
 */
export function getSizeTagTexture(label: string): THREE.Texture {
  const key = `size:${label}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const W = 128;
  const H = 88;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#f4f2ee";
  roundRect(ctx, 2, 2, W - 4, H - 4, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.18)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Punch hole, so it reads as a ticket rather than a sticker.
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath();
  ctx.arc(W / 2, 15, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#16181d";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${label.length > 2 ? 34 : 42}px 'Helvetica Neue', Arial, sans-serif`;
  ctx.fillText(label.toUpperCase(), W / 2, H / 2 + 12);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  cache.set(key, texture);
  return texture;
}

/** Header above one product's size run: the style name, and who it is for. */
export function getRailSignTexture(
  title: string,
  audience: string | undefined,
  ink: string,
  accent: string
): THREE.Texture {
  const key = `rail:${title}:${audience ?? ""}:${ink}:${accent}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const W = 900;
  const H = 200;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#0b0d12";
  roundRect(ctx, 0, 0, W, H, 14);
  ctx.fill();
  ctx.strokeStyle = withAlpha(ink, 0.16);
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = ink;
  const size = title.length > 26 ? 52 : title.length > 18 ? 62 : 74;
  ctx.font = `700 ${size}px 'Helvetica Neue', Arial, sans-serif`;
  ctx.fillText(clip(ctx, title.toUpperCase(), W - 70), W / 2, audience ? 96 : 122);

  if (audience) {
    ctx.fillStyle = accent;
    ctx.font = "700 34px 'Helvetica Neue', Arial, sans-serif";
    ctx.fillText(spaced(audience.toUpperCase()), W / 2, 152);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  cache.set(key, texture);
  return texture;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Trim to fit rather than overflow the sign. */
function clip(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 4 && ctx.measureText(`${out}...`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out.trimEnd()}...`;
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
