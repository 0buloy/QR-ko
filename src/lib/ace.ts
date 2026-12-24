/**
 * Ace, the pet: a tiny co-pilot with goggles, a propeller hat and a ribbon
 * scarf. This file only knows how Ace looks and how his body reacts. Where he
 * goes is decided in Pet.tsx.
 *
 * Everything is drawn in Ace's own units, with (x, y) at his feet. He is about
 * 48 wide and 66 tall, propeller included.
 */
type Color = number[];
type Canvas = CanvasRenderingContext2D;

export type Mood = 'walk' | 'fly' | 'loop' | 'held' | 'air' | 'hang' | 'sleep';

const TAU = Math.PI * 2;
const CORAL: Color = [222, 118, 84];
const RIBBON: Color[] = [
  [42, 122, 228],
  [22, 178, 204],
  [74, 196, 132],
  [246, 192, 62],
  [242, 116, 74],
  [226, 84, 150],
  [140, 92, 232],
];
const INK = '#1a1d26';
const LINK = 5.4; // between two points of the scarf

export const clamp = (v: number, low = 0, high = 1) => Math.max(low, Math.min(high, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Eases towards a value at the same pace on every screen. */
export const chase = (from: number, to: number, pace: number, dt: number) =>
  lerp(from, to, 1 - Math.exp(-pace * dt));

const css = (c: Color) => `rgb(${c.map(Math.round).join(' ')})`;
const mix = (a: Color, b: Color, t: number) => a.map((v, i) => lerp(v, b[i], t));
const light = (c: Color, t: number) => mix(c, [255, 255, 255], t);
const deep = (c: Color, t: number) => mix(c, [50, 14, 34], t);
const ribbon = (t: number) => {
  const at = clamp(t) * (RIBBON.length - 1);
  const i = Math.min(Math.floor(at), RIBBON.length - 2);
  return mix(RIBBON[i], RIBBON[i + 1], at - i);
};

export class Ace {
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  /** How far his body is turned, in radians. */
  turn = 0;
  mood: Mood = 'fly';
  /** Where he looks, in his own units, or null for straight ahead. */
  eyesOn: { x: number; y: number } | null = null;
  /** What lies below him, for his shadow and his scarf. */
  floor: number | null = null;
  dizzy = 0;
  word = '';
  wordFor = 0;

  private time = 0;
  private stride = 0;
  private propeller = 0;
  private squash = 0;
  private squashSpeed = 0;
  private lid = 0;
  private blinkIn = 1.5;
  private scarf = Array.from({ length: 11 }, () => ({ x: 0, y: 0, px: 0, py: 0 }));

  /** Puts him somewhere without anything flapping behind. */
  place(x: number, y: number) {
    this.x = x;
    this.y = y;
    for (const n of this.scarf) {
      n.x = n.px = x;
      n.y = n.py = y - 19;
    }
  }

  say(word: string, seconds = 1.9) {
    this.word = word;
    this.wordFor = seconds;
  }

  /** Squashes him, as after a landing. */
  thump(strength: number) {
    this.squashSpeed += strength;
  }

  move(dt: number) {
    this.time += dt;
    this.dizzy = Math.max(0, this.dizzy - dt);
    this.wordFor = Math.max(0, this.wordFor - dt);
    this.squashSpeed += (-this.squash * 380 - this.squashSpeed * 15) * dt;
    this.squash = clamp(this.squash + this.squashSpeed * dt, -0.35, 0.45);

    this.blinkIn -= dt;
    if (this.blinkIn < 0) {
      this.lid = 1;
      this.blinkIn = Math.random() < 0.25 ? 0.22 : 1.4 + Math.random() * 2.6;
    }
    this.lid = Math.max(0, this.lid - dt * 7);

    const flying = this.mood === 'fly' || this.mood === 'loop';
    this.propeller += dt * (flying ? 46 : this.mood === 'hang' ? 5 : 15);
    this.stride += this.mood === 'walk' ? Math.abs(this.vx) * dt * 0.17 : dt * (flying ? 14 : 26);
    this.wave(dt);
  }

  /** The scarf: a chain of points that trails behind and flutters. */
  private wave(dt: number) {
    const h = Math.min(dt, 0.02);
    const back = -Math.sign(this.vx || 1);
    const speed = clamp(Math.hypot(this.vx, this.vy) / 120, 0.25, 1);
    const [knot] = this.scarf;
    knot.x = this.x + back * 19;
    knot.y = this.y - 19;
    this.scarf.forEach((n, i) => {
      if (!i) return;
      const vx = (n.x - n.px) * 0.94;
      const vy = (n.y - n.py) * 0.94;
      n.px = n.x;
      n.py = n.y;
      n.x += vx + back * 900 * speed * h * h;
      n.y += vy + (260 + Math.sin(this.time * 17 - i * 0.9) * 1500 * speed) * h * h;
    });
    for (let round = 0; round < 5; round++) {
      for (let i = 1; i < this.scarf.length; i++) {
        const a = this.scarf[i - 1];
        const b = this.scarf[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const gap = Math.hypot(dx, dy) || 1;
        const fix = (gap - LINK) / gap;
        const share = i === 1 ? 0 : 0.5; // the knot stays where it is
        a.x += dx * fix * share;
        a.y += dy * fix * share;
        b.x -= dx * fix * (1 - share);
        b.y -= dy * fix * (1 - share);
        if (this.floor !== null) b.y = Math.min(b.y, this.floor - 3);
      }
    }
  }

  draw(c: Canvas, dark: boolean) {
    const { mood } = this;
    const walking = mood === 'walk';
    const asleep = mood === 'sleep';
    c.lineCap = 'round';

    if (this.floor !== null) {
      const near = 1 / (1 + Math.max(0, this.floor - this.y) / 46);
      c.fillStyle = `rgb(20 26 44 / ${(dark ? 0.5 : 0.16) * near})`;
      this.oval(c, this.x, this.floor + 1, 25 * (0.55 + 0.45 * near), 3.4 * near);
    }

    this.scarf.forEach((n, i) => {
      if (!i) return;
      const from = this.scarf[i - 1];
      c.strokeStyle = css(ribbon((i - 1) / 9));
      this.line(c, 9 - i * 0.18, from.x, from.y, n.x, n.y);
    });

    const bob = walking ? Math.abs(Math.sin(this.stride)) * 3 : asleep ? -3 : 0;
    c.save();
    c.translate(this.x, this.y - 30);
    c.rotate(this.turn);
    c.scale(1 + this.squash * 0.5, 1 - this.squash * 0.6);
    c.translate(0, 30);

    [-15, -5, 5, 15].forEach((x, i) => {
      const phase = this.stride * 2 + i * 1.7;
      const swing = asleep ? 0 : Math.sin(phase) * (walking ? 5 : 3);
      const lift = asleep ? 0 : Math.max(0, Math.cos(phase)) * 5;
      c.strokeStyle = css(deep(CORAL, i % 2 ? 0.16 : 0.3));
      this.line(c, 8, x, -15 - bob, x + swing, -4 - lift);
    });

    c.translate(0, -bob);
    c.strokeStyle = css(deep(CORAL, 0.1));
    for (const side of [-1, 1]) {
      if (mood === 'hang') {
        // Both arms up, holding on to the bulb.
        this.line(c, 7.5, side * 21, -27, side * 11, -76);
        continue;
      }
      const wag = walking ? Math.sin(this.stride * 2) * 5 * -side : asleep ? 6 : -13;
      this.line(c, 8.5, side * 22, -25, side * 30, -23 + wag);
    }

    // Body, with the scarf tied around it.
    const skin = c.createLinearGradient(-20, -50, 18, -8);
    skin.addColorStop(0, css(light(CORAL, 0.3)));
    skin.addColorStop(0.5, css(CORAL));
    skin.addColorStop(1, css(deep(CORAL, 0.14)));
    c.fillStyle = skin;
    c.beginPath();
    c.roundRect(-24, -50, 48, 40, 13);
    c.fill();
    const band = c.createLinearGradient(-24, 0, 24, 0);
    RIBBON.forEach((color, i) => band.addColorStop(i / 6, css(color)));
    c.save();
    c.clip();
    c.fillStyle = band;
    c.fillRect(-24, -20, 48, 7);
    c.restore();

    // Propeller hat.
    const hat = c.createLinearGradient(-14, 0, 14, 0);
    [0, 1, 5, 6].forEach((color, i) => {
      hat.addColorStop(i / 4, css(RIBBON[color]));
      hat.addColorStop((i + 1) / 4, css(RIBBON[color]));
    });
    c.fillStyle = hat;
    c.beginPath();
    c.ellipse(0, -49, 15, 10, 0, Math.PI, TAU);
    c.fill();
    c.strokeStyle = c.fillStyle = dark ? '#dfe5ef' : '#3a4152';
    this.line(c, 2.6, 0, -58, 0, -63);
    const blade = Math.cos(this.propeller) * 19;
    this.oval(c, blade / 2, -64, Math.abs(blade / 2) + 1, 2.6);
    this.oval(c, -blade / 2, -64, Math.abs(blade / 2) + 1, 2.6);

    // Goggles and face lean the way he is going.
    const lean = asleep ? 0 : clamp(this.vx * 0.03, -4, 4);
    c.fillStyle = '#2c3242';
    c.fillRect(-24, -38, 48, 6);
    for (const side of [-1, 1]) {
      const x = side * 9.5 + lean;
      c.fillStyle = '#3f4a63';
      this.oval(c, x, -35, 10.6);
      c.fillStyle = '#cfe8ff';
      this.oval(c, x, -35, 8.2);
      this.eye(c, x, -35, 6.6);
    }
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(lean, -25.5, 3.6, 0.15 * Math.PI, 0.85 * Math.PI);
    c.stroke();
    c.fillStyle = '#fff';
    c.fillRect(lean + 0.4, -22.6, 3, 3);
    c.restore();

    if (asleep) {
      c.fillStyle = dark ? '#98a0ae' : '#59606d';
      c.font = '600 12px "Inter Variable", sans-serif';
      c.fillText('z', this.x + 27, this.y - 50);
      c.font = '600 16px "Inter Variable", sans-serif';
      c.fillText('z', this.x + 35, this.y - 61);
    }
  }

  /** What he mumbles, in a bubble above his head. Sizes are in his units. */
  drawWord(c: Canvas, dark: boolean, scale: number, left: number, right: number) {
    if (this.wordFor <= 0) return;
    const k = 1 / scale;
    c.save();
    c.globalAlpha = Math.min(1, this.wordFor * 5);
    c.font = `500 ${13 * k}px "Inter Variable", sans-serif`;
    const wide = c.measureText(this.word).width + 20 * k;
    const tall = 26 * k;
    const x = clamp(this.x - wide / 2, left, right - wide);
    const y = this.y - 78 - tall;
    c.fillStyle = dark ? '#f2f4f8' : '#0b0d12';
    c.beginPath();
    c.roundRect(x, y, wide, tall, tall / 2);
    c.moveTo(this.x - 5 * k, y + tall - 1);
    c.lineTo(this.x, y + tall + 6 * k);
    c.lineTo(this.x + 5 * k, y + tall - 1);
    c.fill();
    c.fillStyle = dark ? '#0b0d12' : '#fff';
    c.textBaseline = 'middle';
    c.fillText(this.word, x + 10 * k, y + tall / 2 + 0.5 * k);
    c.restore();
  }

  private eye(c: Canvas, x: number, y: number, r: number) {
    if (this.mood === 'sleep') {
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, y - 2, r * 0.6, 0.12 * Math.PI, 0.88 * Math.PI);
      c.stroke();
      return;
    }
    const to = this.eyesOn ?? { x: this.x + Math.sign(this.vx || 1) * 90, y: this.y - 34 + Math.sin(this.time * 2.3) * 26 };
    const dx = to.x - this.x;
    const dy = to.y - (this.y - 34);
    const far = Math.max(40, Math.hypot(dx, dy));
    // His body may be upside down: the eyes still look the right way.
    const cos = Math.cos(-this.turn);
    const sin = Math.sin(-this.turn);
    const px = ((dx * cos - dy * sin) / far) * r * 0.36;
    const py = ((dx * sin + dy * cos) / far) * r * 0.36;
    c.save();
    c.translate(x, y);
    c.scale(1, Math.max(0.1, 1 - this.lid));
    c.fillStyle = '#fff';
    this.oval(c, 0, 0, r);
    if (this.dizzy > 0) {
      c.strokeStyle = INK;
      c.lineWidth = r * 0.24;
      c.beginPath();
      for (let i = 0; i <= 26; i++) {
        const angle = i * 0.52 + this.time * 11;
        const out = (i / 26) * r * 0.8;
        c.lineTo(Math.cos(angle) * out, Math.sin(angle) * out);
      }
      c.stroke();
    } else {
      c.fillStyle = INK;
      this.oval(c, px, py, r * 0.6);
      c.fillStyle = '#fff';
      this.oval(c, px - r * 0.2, py - r * 0.24, r * 0.2);
    }
    c.restore();
  }

  private oval(c: Canvas, x: number, y: number, rx: number, ry = rx) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, TAU);
    c.fill();
  }

  private line(c: Canvas, width: number, x1: number, y1: number, x2: number, y2: number) {
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
  }
}
