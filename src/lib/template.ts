import QRCode from 'qrcode';
import type { Provider } from './providers';

export interface TemplateData {
  provider: Provider;
  label: string;
  /** Raw QR content, or null to use the uploaded picture instead. */
  content: Uint8Array | null;
  image: Blob;
  /** Account name and amount, when the QR carries them. */
  name?: string;
  amount?: string;
}

const WIDTH = 1080;
const HEIGHT = 1520;
const PANEL = 900;
const FONT = "-apple-system, 'Inter Variable', sans-serif";

/** Sets the largest font, up to `size`, that fits the text on one line. */
function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number) {
  let px = size;
  do ctx.font = `${weight} ${px}px ${FONT}`;
  while (ctx.measureText(text).width > PANEL && (px -= 2) > 20);
}

function drawQr(ctx: CanvasRenderingContext2D, content: Uint8Array, x: number, y: number) {
  const { modules } = QRCode.create([{ data: content, mode: 'byte' }], {
    errorCorrectionLevel: 'M',
  });
  // Whole pixels per square keep the edges sharp. Eight spare squares leave the
  // blank border that scanners need.
  const square = Math.floor(PANEL / (modules.size + 8));
  const inset = Math.floor((PANEL - square * modules.size) / 2);
  ctx.fillStyle = '#000';
  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size; col++) {
      if (modules.get(row, col)) {
        ctx.fillRect(x + inset + col * square, y + inset + row * square, square, square);
      }
    }
  }
}

/** The app's own mark: three QR corners and a coin. */
function drawLogo(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  const box = size * 0.44;
  const far = size - box;
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.1;
  for (const [dx, dy] of [
    [0, 0],
    [far, 0],
    [0, far],
  ]) {
    ctx.strokeRect(
      x + dx + ctx.lineWidth / 2,
      y + dy + ctx.lineWidth / 2,
      box - ctx.lineWidth,
      box - ctx.lineWidth,
    );
  }
  ctx.fillStyle = '#F6B40E';
  ctx.beginPath();
  ctx.arc(x + far + box / 2, y + far + box / 2, box / 2, 0, Math.PI * 2);
  ctx.fill();
}

/** Draws a QR in QR ko's own design, ready to save, send or print. Returns a PNG in base64. */
export async function renderTemplate(data: TemplateData): Promise<string> {
  const { provider } = data;
  // A canvas falls back to another font unless this one is loaded first. The font
  // comes in parts, so name the characters needed.
  const letters = `${provider.name}${data.label}${data.name ?? ''}₱`;
  await Promise.all(
    [400, 600, 800].map((w) => document.fonts.load(`${w} 48px 'Inter Variable'`, letters)),
  );

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = provider.color;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const line = (text: string, weight: number, size: number, height: number) => ({
    height,
    draw(y: number) {
      ctx.fillStyle = provider.on;
      fitFont(ctx, text, weight, size);
      ctx.fillText(text, WIDTH / 2, y + height / 2);
    },
  });

  const picture = data.content ? null : await createImageBitmap(data.image);
  const rows = [
    line(provider.name, 800, 88, 104),
    ...(data.label ? [line(data.label, 400, 44, 60)] : []),
    { height: 32, draw() {} },
    {
      height: PANEL,
      draw(y: number) {
        const x = (WIDTH - PANEL) / 2;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x, y, PANEL, PANEL, 48);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.clip();
        if (data.content) {
          drawQr(ctx, data.content, x, Math.round(y));
        } else if (picture) {
          const scale = Math.min(PANEL / picture.width, PANEL / picture.height);
          const [w, h] = [picture.width * scale, picture.height * scale];
          ctx.drawImage(picture, x + (PANEL - w) / 2, y + (PANEL - h) / 2, w, h);
        }
        ctx.restore();
      },
    },
    { height: 24, draw() {} },
    ...(data.name ? [line(data.name, 600, 46, 60)] : []),
    ...(data.amount ? [line(`₱${data.amount}`, 800, 60, 76)] : []),
    line('Scan with your bank or e-wallet app', 400, 34, 50),
  ];

  const footer = 84;
  let y = (HEIGHT - footer - rows.reduce((sum, row) => sum + row.height, 0)) / 2 + 8;
  for (const row of rows) {
    row.draw(y);
    y += row.height;
  }
  picture?.close();

  ctx.font = `600 32px ${FONT}`;
  const text = 'QR ko';
  const left = (WIDTH - (36 + 14 + ctx.measureText(text).width)) / 2;
  drawLogo(ctx, left, HEIGHT - footer + 4, 36, provider.on);
  ctx.fillStyle = provider.on;
  ctx.textAlign = 'left';
  ctx.fillText(text, left + 50, HEIGHT - footer + 23);

  // Not toBlob: it waits for the device to be idle, which can take many seconds.
  return canvas.toDataURL('image/png').split(',')[1];
}

/** For example "QR-ko-GCash-Personal.png". */
export function templateFileName(provider: Provider, label: string): string {
  const slug = (text: string) =>
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  return `${['QR-ko', slug(provider.name), slug(label)].filter(Boolean).join('-')}.png`;
}
