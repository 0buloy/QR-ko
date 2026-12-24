/** A print-size counter sign with one or more QRs. */
import { INK, SUN } from './brand';
import {
  drawAwning,
  drawBankFill,
  drawBrand,
  drawQrPanel,
  drawText,
  roundedRect,
  type Ctx,
  type QrArt,
} from './draw';

/** More than this and each QR gets too small to scan from across a counter. */
export const MAX_ON_SIGN = 4;

/** Paper sizes in pixels at 300 dots per inch. */
export const PAPERS = [
  { id: 'a4', name: 'A4', width: 2480, height: 3508 },
  { id: 'letter', name: 'Short bond', width: 2550, height: 3300 },
  { id: 'a5', name: 'A5', width: 1748, height: 2480 },
];
export type Paper = (typeof PAPERS)[number];

export function drawSign(ctx: Ctx, arts: QrArt[], heading: string, { width: w, height: h }: Paper) {
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);

  // The awning takes its stripes from the banks on the sign.
  const colors = arts.flatMap((art) => [art.provider.color, '#FFFFFF']);
  if (colors.length === 0) colors.push(SUN, '#FFFFFF');
  const stripes = Math.max(1, Math.round(11 / colors.length)) * colors.length;
  drawAwning(ctx, w, h * 0.115, colors, colors.length === 2 ? 11 : stripes);

  const footer = h * 0.072;
  ctx.fillStyle = SUN;
  ctx.fillRect(0, h - footer, w, footer);
  const edge = w * 0.06;
  drawText(ctx, 'Scan with your bank or e-wallet app', {
    x: edge, y: h - footer / 2, size: w * 0.03, max: w * 0.62, color: INK, weight: 600,
  });
  drawBrand(ctx, w - edge - w * 0.085, h - footer / 2, w * 0.045, INK);

  drawText(ctx, heading, {
    x: w / 2, y: h * 0.19, size: w * 0.135, max: w - edge * 2, color: INK, display: true, align: 'center',
  });

  if (arts.length === 0) return;

  // Choose the number of columns that leaves the largest QRs.
  const top = h * 0.25;
  const room = { w: w - edge * 2, h: h - footer - h * 0.03 - top };
  const gap = w * 0.03;
  const layouts = arts.map((_, i) => {
    const cols = i + 1;
    const rows = Math.ceil(arts.length / cols);
    // Each card is as wide as its QR plus a border, with text above and below it.
    const byWidth = (room.w - gap * (cols - 1)) / cols;
    const byHeight = (room.h - gap * (rows - 1)) / rows / CARD_RATIO;
    return { cols, rows, card: Math.min(byWidth, byHeight) };
  });
  const best = layouts.reduce((a, b) => (b.card > a.card ? b : a));
  const cardHeight = best.card * CARD_RATIO;
  const y0 = top + (room.h - cardHeight * best.rows - gap * (best.rows - 1)) * 0.4;
  arts.forEach((art, i) => {
    const row = Math.floor(i / best.cols);
    const inRow = Math.min(best.cols, arts.length - row * best.cols);
    const x0 = (w - best.card * inRow - gap * (inRow - 1)) / 2;
    ctx.save();
    ctx.translate(x0 + (i % best.cols) * (best.card + gap), y0 + row * (cardHeight + gap));
    drawCard(ctx, art, best.card);
    ctx.restore();
  });
}

const CARD_RATIO = 1.3;

function drawCard(ctx: Ctx, art: QrArt, w: number) {
  const h = w * CARD_RATIO;
  const pad = w * 0.06;
  const inner = w - pad * 2;
  const { provider } = art;
  ctx.save();
  roundedRect(ctx, 0, 0, w, h, w * 0.08);
  ctx.clip();
  drawBankFill(ctx, w, h, provider);
  ctx.restore();

  const head = h - inner - pad * 2;
  const both = head * 0.62;
  drawText(ctx, provider.name, {
    x: pad, y: pad * 0.6 + both * (art.label ? 0.36 : 0.52), size: w * 0.105, max: inner, color: provider.on, weight: 800,
  });
  if (art.label) {
    drawText(ctx, art.label, { x: pad, y: pad * 0.6 + both * 0.82, size: w * 0.05, max: inner, color: provider.on });
  }
  const y = pad * 0.6 + both + pad * 0.5;
  drawQrPanel(ctx, art, pad, y, inner, w * 0.05);
  const middle = (y + inner + h) / 2;
  const amount = art.amount
    ? drawText(ctx, `₱${art.amount}`, {
        x: w - pad, y: middle, size: w * 0.07, max: inner * 0.45, color: provider.on, weight: 800, align: 'right',
      }) + pad
    : 0;
  if (art.name) {
    drawText(ctx, art.name, { x: pad, y: middle, size: w * 0.058, max: inner - amount, color: provider.on, weight: 600 });
  }
}

/** The PNG field that says 300 dots per inch, so the sign prints at its paper size. */
const DPI_300 = 'AAAACXBIWXMAAC4jAAAuIwF4pT92';

/** Puts the field after the PNG's 33-byte opening, which is 44 characters in base64. */
export function with300Dpi(png: string): string {
  return png.slice(0, 44) + DPI_300 + png.slice(44);
}
