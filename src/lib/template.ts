/** The styles a single QR can be downloaded in. */
import { INK, SUN } from './brand';
import {
  BODY,
  drawAwning,
  drawBanderitas,
  drawBankFill,
  drawBrand,
  drawQrPanel,
  drawText,
  drawTile,
  roundedRect,
  tint,
  type Ctx,
  type QrArt,
} from './draw';

export const WIDTH = 1080;
export const HEIGHT = 1520;
const EDGE = 90;
const INNER = WIDTH - EDGE * 2;
const HOW = 'Scan with your bank or e-wallet app';

interface Row {
  height: number;
  draw: (y: number) => void;
}

/** Stacks rows from top to bottom, centred in the space between two heights. */
function stack(rows: (Row | false)[], from: number, to: number) {
  const shown = rows.filter((row) => row !== false);
  let y = from + (to - from - shown.reduce((sum, row) => sum + row.height, 0)) / 2;
  for (const row of shown) {
    row.draw(y);
    y += row.height;
  }
}

const gap = (height: number): Row => ({ height, draw() {} });

/** Account name on the left and amount on the right, as on a receipt. */
function details(ctx: Ctx, art: QrArt, color: string): Row | false {
  if (!art.name && !art.amount) return false;
  return {
    height: 76,
    draw(y) {
      const amount = art.amount
        ? drawText(ctx, `₱${art.amount}`, {
            x: art.name ? WIDTH - EDGE : EDGE,
            y: y + 38,
            size: 60,
            max: INNER * 0.5,
            color,
            weight: 800,
            align: art.name ? 'right' : 'left',
          }) + 40
        : 0;
      if (art.name) {
        drawText(ctx, art.name, { x: EDGE, y: y + 38, size: 48, max: INNER - amount, color, weight: 600 });
      }
    },
  };
}

function bank(ctx: Ctx, art: QrArt) {
  const { provider } = art;
  drawBankFill(ctx, WIDTH, HEIGHT, provider);
  const line = (value: string, size: number, height: number, weight: 400 | 600 | 800): Row => ({
    height,
    draw: (y) =>
      void drawText(ctx, value, { x: EDGE, y: y + height / 2, size, max: INNER, color: provider.on, weight }),
  });
  stack(
    [
      line(provider.name, 104, 116, 800),
      art.label !== '' && line(art.label, 46, 62, 400),
      gap(36),
      { height: INNER, draw: (y) => drawQrPanel(ctx, art, EDGE, y, INNER, 56) },
      gap(32),
      details(ctx, art, provider.on),
      line(HOW, 36, 54, 400),
    ],
    30,
    HEIGHT - 110,
  );
  drawBrand(ctx, WIDTH / 2, HEIGHT - 76, 44, provider.on);
}

function clean(ctx: Ctx, art: QrArt) {
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const tile = 132;
  stack(
    [
      {
        height: tile,
        draw(y) {
          const x = EDGE + tile + 36;
          const max = WIDTH - EDGE - x;
          drawTile(ctx, EDGE, y, tile, art.provider);
          const middle = art.label ? y + 40 : y + tile / 2;
          drawText(ctx, art.provider.name, { x, y: middle, size: 76, max, color: INK, weight: 800 });
          if (art.label) drawText(ctx, art.label, { x, y: y + 104, size: 44, max, color: INK });
        },
      },
      gap(76),
      {
        // Set wider, so the QR's squares line up with the text and not its blank border.
        height: INNER,
        draw: (y) => drawQrPanel(ctx, art, EDGE - 72, y - 72, INNER + 144, 0),
      },
      gap(76),
      details(ctx, art, INK),
      { height: 54, draw: (y) => void drawText(ctx, HOW, { x: EDGE, y: y + 27, size: 36, max: INNER, color: INK }) },
    ],
    40,
    HEIGHT - 110,
  );
  drawBrand(ctx, WIDTH / 2, HEIGHT - 76, 44, INK);
}

function store(ctx: Ctx, art: QrArt) {
  const { provider } = art;
  const counter = 1300;
  ctx.fillStyle = tint(provider.color, 0.84);
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // The counter the QR stands on.
  ctx.fillStyle = provider.color;
  ctx.fillRect(0, counter, WIDTH, HEIGHT - counter);
  ctx.fillStyle = 'rgb(255 255 255 / 0.18)';
  ctx.fillRect(0, counter, WIDTH, 16);

  drawAwning(ctx, WIDTH, 214, [provider.color, '#FFFFFF'], 9);
  drawText(ctx, 'Scan to pay', {
    x: WIDTH / 2, y: 304, size: 124, max: INNER, color: INK, display: true, align: 'center',
  });

  // The standee, in front of the counter.
  const size = 800;
  const [x, y] = [(WIDTH - size) / 2, 412];
  const foot = 116;
  roundedRect(ctx, x - 24 + 14, y - 24 + 18, size + 48, size + 48 + foot, 48);
  ctx.fillStyle = 'rgb(0 0 0 / 0.16)';
  ctx.fill();
  roundedRect(ctx, x - 24, y - 24, size + 48, size + 48 + foot, 48);
  ctx.fillStyle = '#fff';
  ctx.fill();
  drawQrPanel(ctx, art, x, y, size, 0);
  drawTile(ctx, x + 24, y + size - 2, 92, provider);
  const left = x + 24 + 92 + 26;
  const amount = art.amount
    ? drawText(ctx, `₱${art.amount}`, {
        x: x + size - 24, y: y + size + 44, size: 56, max: 300, color: INK, weight: 800, align: 'right',
      }) + 24
    : 0;
  const max = x + size - 24 - left - amount;
  drawText(ctx, provider.name, { x: left, y: y + size + (art.name ? 22 : 44), size: 50, max, color: INK, weight: 800 });
  if (art.name) drawText(ctx, art.name, { x: left, y: y + size + 70, size: 36, max, color: INK });

  if (art.label) {
    drawText(ctx, art.label, {
      x: WIDTH / 2, y: 1408, size: 44, max: INNER, color: provider.on, weight: 600, align: 'center',
    });
  }
  drawBrand(ctx, WIDTH / 2, art.label ? 1468 : 1444, 40, provider.on);
}

function fiesta(ctx: Ctx, art: QrArt) {
  const { provider } = art;
  ctx.fillStyle = SUN;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  drawBanderitas(ctx, WIDTH, 92);

  const size = 790;
  const x = (WIDTH - size) / 2;
  stack(
    [
      {
        height: 150,
        draw: (y) =>
          void drawText(ctx, 'Scan to pay', {
            x: WIDTH / 2, y: y + 70, size: 136, max: size, color: INK, display: true, align: 'center',
          }),
      },
      { height: size, draw: (y) => drawQrPanel(ctx, art, x, y, size, 56) },
      gap(28),
      {
        height: 96,
        draw(y) {
          const pill = `${provider.name}${art.label ? `, ${art.label}` : ''}`;
          ctx.font = `600 48px ${BODY}`;
          const w = Math.min(size, ctx.measureText(pill).width + 88);
          roundedRect(ctx, (WIDTH - w) / 2, y, w, 96, 48);
          ctx.fillStyle = provider.color;
          ctx.fill();
          drawText(ctx, pill, {
            x: WIDTH / 2, y: y + 50, size: 48, max: w - 80, color: provider.on, weight: 600, align: 'center',
          });
        },
      },
      (art.name || art.amount) !== undefined && {
        height: 84,
        draw: (y) =>
          void drawText(ctx, [art.name, art.amount && `₱${art.amount}`].filter(Boolean).join('  '), {
            x: WIDTH / 2, y: y + 50, size: 48, max: size, color: INK, weight: 800, align: 'center',
          }),
      },
    ],
    262,
    HEIGHT - 110,
  );
  drawBrand(ctx, WIDTH / 2, HEIGHT - 70, 44, INK);
}

export const STYLES = [
  { id: 'bank', name: 'Bank', draw: bank },
  { id: 'clean', name: 'Clean', draw: clean },
  { id: 'store', name: 'Store', draw: store },
  { id: 'fiesta', name: 'Fiesta', draw: fiesta },
];

/** For example "QR-ko-GCash-Personal.png". */
export function pictureFileName({ provider, label }: QrArt): string {
  const slug = (text: string) =>
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  return `${['QR-ko', slug(provider.name), slug(label)].filter(Boolean).join('-')}.png`;
}
