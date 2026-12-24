/** Canvas parts shared by the download styles and the counter sign. */
import QRCode from 'qrcode';
import { MARK_PATH, MARK_SIZE } from './brand';
import type { Provider } from './providers';
import { parseQrPh } from './qrph';
import { qrProvider, type SavedQr } from './store';

export type Ctx = CanvasRenderingContext2D;

export const BODY = "-apple-system, 'Inter Variable', sans-serif";
/** Chunky lettering, like the painted sign of a sari-sari store. */
const DISPLAY = `'Lilita One', ${BODY}`;

/** A saved QR with everything needed to draw it straight away. */
export interface QrArt {
  id: string;
  provider: Provider;
  label: string;
  /** Account name and amount, when the QR carries them. */
  name?: string;
  amount?: string;
  /** The QR's squares, or null when only the uploaded picture is available. */
  modules: { size: number; get(row: number, col: number): number | boolean } | null;
  picture: ImageBitmap | null;
}

export async function prepareQr(qr: SavedQr): Promise<QrArt> {
  const provider = qrProvider(qr);
  const info = qr.content ? parseQrPh(qr.content) : null;
  return {
    id: qr.id,
    provider,
    label: qr.label,
    name: info?.name,
    amount: info?.amount,
    modules: qr.content
      ? QRCode.create([{ data: qr.content, mode: 'byte' }], { errorCorrectionLevel: 'M' }).modules
      : null,
    picture: qr.content ? null : await createImageBitmap(qr.image),
  };
}

/**
 * A canvas falls back to another font unless these are loaded first. The fonts
 * come in parts, so name the characters needed.
 */
export async function loadFonts(letters: string): Promise<void> {
  await Promise.all(
    [
      "400 48px 'Inter Variable'",
      "600 48px 'Inter Variable'",
      "800 48px 'Inter Variable'",
      "400 48px 'Lilita One'",
    ].map((font) => document.fonts.load(font, `${letters}₱`)),
  );
}

interface TextOptions {
  x: number;
  /** Vertical middle of the line. */
  y: number;
  size: number;
  /** The text shrinks to fit this width. */
  max: number;
  color: string;
  weight?: 400 | 600 | 800;
  display?: boolean;
  align?: CanvasTextAlign;
}

/** Draws one line and returns its width. */
export function drawText(ctx: Ctx, value: string, o: TextOptions): number {
  let size = o.size;
  do ctx.font = o.display ? `400 ${size}px ${DISPLAY}` : `${o.weight ?? 400} ${size}px ${BODY}`;
  while (ctx.measureText(value).width > o.max && (size *= 0.97) > 8);
  ctx.fillStyle = o.color;
  ctx.textAlign = o.align ?? 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(value, o.x, o.y);
  return ctx.measureText(value).width;
}

export function roundedRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawMark(ctx: Ctx, x: number, y: number, size: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / MARK_SIZE, size / MARK_SIZE);
  ctx.fillStyle = color;
  ctx.fill(new Path2D(MARK_PATH));
  ctx.restore();
}

/** The mark and name side by side, centred on x and y. */
export function drawBrand(ctx: Ctx, x: number, y: number, size: number, color: string) {
  ctx.font = `400 ${size}px ${DISPLAY}`;
  const mark = size * 0.86;
  const gap = size * 0.3;
  const left = x - (mark + gap + ctx.measureText('QR ko').width) / 2;
  drawMark(ctx, left, y - mark / 2, mark, color);
  drawText(ctx, 'QR ko', { x: left + mark + gap, y, size, max: Infinity, color, display: true });
}

/** The bank's colour with a little depth, and the mark cropped large in the corner. */
export function drawBankFill(ctx: Ctx, w: number, h: number, provider: Provider) {
  ctx.fillStyle = provider.color;
  ctx.fillRect(0, 0, w, h);
  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgb(0 0 0 / 0)');
  shade.addColorStop(1, 'rgb(0 0 0 / 0.22)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.globalAlpha = 0.1;
  drawMark(ctx, w * 0.62, -w * 0.12, w * 0.52, provider.on);
  ctx.restore();
}

/** The square tile with the bank's short name. */
export function drawTile(ctx: Ctx, x: number, y: number, size: number, provider: Provider) {
  roundedRect(ctx, x, y, size, size, size * 0.25);
  ctx.fillStyle = provider.color;
  ctx.fill();
  drawText(ctx, provider.mark, {
    x: x + size / 2,
    y: y + size * 0.52,
    size: size * 0.36,
    max: size * 0.8,
    color: provider.on,
    weight: 800,
    align: 'center',
  });
}

/** A white panel with the QR inside, including the blank border scanners need. */
export function drawQrPanel(ctx: Ctx, art: QrArt, x: number, y: number, size: number, r: number) {
  ctx.save();
  roundedRect(ctx, x, y, size, size, r);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.clip();
  if (art.modules) {
    drawModules(ctx, art.modules, x, y, size);
  } else if (art.picture) {
    const { width, height } = art.picture;
    const scale = Math.min(size / width, size / height);
    const [w, h] = [width * scale, height * scale];
    ctx.drawImage(art.picture, x + (size - w) / 2, y + (size - h) / 2, w, h);
  }
  ctx.restore();
}

/** Below this many pixels per square, only a preview, so smooth scaling is fine. */
const SHARP = 5;

function drawModules(
  ctx: Ctx,
  modules: NonNullable<QrArt['modules']>,
  x: number,
  y: number,
  size: number,
) {
  const { a: scale, e, f } = ctx.getTransform();
  const across = modules.size + 8;
  const exact = Math.floor((size * scale) / across);
  const square = Math.max(exact, SHARP);

  const qr = document.createElement('canvas');
  qr.width = qr.height = square * modules.size;
  const q = qr.getContext('2d')!;
  q.fillStyle = '#fff';
  q.fillRect(0, 0, qr.width, qr.height);
  q.fillStyle = '#000';
  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size; col++) {
      if (modules.get(row, col)) q.fillRect(col * square, row * square, square, square);
    }
  }

  if (exact < SHARP) {
    const edge = (size / across) * 4;
    ctx.drawImage(qr, x + edge, y + edge, size - edge * 2, size - edge * 2);
    return;
  }
  // Whole pixels keep the edges sharp, so place it without any scaling.
  ctx.save();
  ctx.resetTransform();
  const inset = (size * scale - qr.width) / 2;
  ctx.drawImage(qr, Math.round(e + x * scale + inset), Math.round(f + y * scale + inset));
  ctx.restore();
}

/** A shop awning across the top, with a scalloped edge and a shadow on the wall. */
export function drawAwning(ctx: Ctx, w: number, h: number, colors: string[], count: number) {
  const stripe = w / count;
  const straight = h - stripe / 2;
  const shape = (i: number, drop: number) => {
    ctx.beginPath();
    ctx.rect(i * stripe, 0, stripe + 0.5, straight + drop);
    ctx.arc((i + 0.5) * stripe, straight + drop, stripe / 2, 0, Math.PI);
  };
  ctx.fillStyle = 'rgb(0 0 0 / 0.13)';
  for (let i = 0; i < count; i++) {
    shape(i, h * 0.07);
    ctx.fill();
  }
  for (let i = 0; i < count; i++) {
    shape(i, 0);
    ctx.fillStyle = colors[i % colors.length];
    ctx.fill();
  }
  // The cloth darkens towards the fold, then hangs down in the light.
  const fold = straight - stripe * 0.2;
  const shade = ctx.createLinearGradient(0, 0, 0, fold);
  shade.addColorStop(0, 'rgb(0 0 0 / 0)');
  shade.addColorStop(1, 'rgb(0 0 0 / 0.12)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, fold);
}

/** Banderitas: strings of paper flags, as at a town fiesta. */
export function drawBanderitas(ctx: Ctx, w: number, size: number) {
  const colors = ['#E4352B', '#FFFFFF', '#1E5BD8', '#F0569C', '#17894C'];
  const strings = [
    { from: size * 0.1, to: size * 1.1, sag: size * 0.8 },
    { from: size * 1.4, to: size * 0.15, sag: size * 0.9 },
  ];
  strings.forEach(({ from, to, sag }, s) => {
    const at = (t: number) => ({
      x: t * w,
      y: from + (to - from) * t + sag * 4 * t * (1 - t) * 0.6,
    });
    const flags = Math.round(w / (size * 0.92));
    for (let i = 0; i < flags; i++) {
      const a = at((i + 0.1) / flags);
      const b = at((i + 0.9) / flags);
      const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + size };
      ctx.fillStyle = colors[(i + s * 2) % colors.length];
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(middle.x, middle.y);
      ctx.fill();
      ctx.fillStyle = 'rgb(0 0 0 / 0.1)';
      ctx.beginPath();
      ctx.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(middle.x, middle.y);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgb(27 23 18 / 0.7)';
    ctx.lineWidth = size * 0.05;
    ctx.beginPath();
    for (let t = 0; t <= 1.001; t += 0.02) ctx.lineTo(at(t).x, at(t).y);
    ctx.stroke();
  });
}

/** Mixes a #RRGGBB colour with white. */
export function tint(hex: string, white: number): string {
  const part = (at: number) =>
    Math.round(parseInt(hex.slice(at, at + 2), 16) * (1 - white) + 255 * white);
  return `rgb(${part(1)} ${part(3)} ${part(5)})`;
}

/** Runs a drawing at full size and returns it as a base64 PNG. */
export function toPng(width: number, height: number, draw: (ctx: Ctx) => void): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  // Not toBlob: it waits for the device to be idle, which can take many seconds.
  return canvas.toDataURL('image/png').split(',')[1];
}
