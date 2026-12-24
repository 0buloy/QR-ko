/**
 * A light bulb hanging from a pull switch, simulated with position-based
 * dynamics. The wire is a chain of light links that can bend and go slack but
 * not stretch. The bulb is a heavy weight below the socket, so it tips and
 * swings by itself. The only elastic part is the switch in the ceiling: it
 * pays out wire while you pull and snaps it back when you let go.
 *
 * Units are pixels and seconds. The ceiling is at y = 0.
 */
interface Node {
  x: number;
  y: number;
  /** Position before the current step. */
  px: number;
  py: number;
  vx: number;
  vy: number;
  /** Inverse mass: high is light. */
  w: number;
}

const LINKS = 12;
const STEP = 1 / 480;
const ROUNDS = 8;
const GRAVITY = 3200; // a swing of about 1.3s for the desktop wire
const DRAG = 1.1;
const BULB = 17; // from the socket to the bulb's center of mass
const SPRING = 230; // of the ceiling switch
const SPRING_DRAG = 5;
const CATCH = 0.42; // how much of a sudden stop bounces back
const TOP_SPEED = 1300;
/** How straight the cable stays over a number of links: slack turns into one
    wide bow instead of a zigzag. */
const STIFFNESS = [
  [2, 0.97],
  [4, 0.93],
  [7, 0.87],
];

export class Wire {
  nodes: Node[] = [];
  /** Extra wire pulled out of the ceiling. */
  give = 0;
  /** Where the hand wants the bulb, or null when nobody holds it. */
  hand: { x: number; y: number } | null = null;

  private x: number;
  private length: number;
  private giveSpeed = 0;
  private ceiling = 0;
  private spare = 0;

  constructor(x: number, length: number) {
    this.x = x;
    this.length = length;
    this.hang();
  }

  get socket() {
    return this.nodes[LINKS];
  }

  get bulb() {
    return this.nodes[LINKS + 1];
  }

  /** The wire as drawn, ceiling to socket. Averaging neighbors irons out
      wrinkles smaller than a real cable would show. */
  get line() {
    let line = this.nodes.slice(0, LINKS + 1).map(({ x, y }) => ({ x, y }));
    for (let round = 0; round < 4; round++) {
      line = line.map((p, i) => {
        const a = line[i - 1];
        const b = line[i + 1];
        return a && b ? { x: (a.x + 2 * p.x + b.x) / 4, y: (a.y + 2 * p.y + b.y) / 4 } : p;
      });
    }
    return line;
  }

  /** How far the bulb is tipped, in radians. */
  get tilt() {
    return Math.atan2(this.socket.x - this.bulb.x, this.bulb.y - this.socket.y);
  }

  /** From the ceiling to the bulb, when the wire is straight and not pulled. */
  get reach() {
    return this.length + BULB;
  }

  /** Straight and still, or straight towards a point. */
  hang(to = { x: this.x, y: this.reach }) {
    this.ceiling = 0;
    this.giveSpeed = 0;
    this.spare = 0;
    const far = Math.hypot(to.x - this.x, to.y) || 1;
    this.give = Math.max(0, far - this.reach);
    const wire = Math.max(far - BULB, 1) / far;
    this.nodes = Array.from({ length: LINKS + 2 }, (_, i) => {
      const along = i > LINKS ? 1 : (wire * i) / LINKS;
      const x = this.x + (to.x - this.x) * along;
      const y = to.y * along;
      return { x, y, px: x, py: y, vx: 0, vy: 0, w: i > LINKS ? 0.025 : 1 };
    });
  }

  resize(length: number) {
    this.length = length;
  }

  /** Starts above the page, to be lowered in. */
  raise() {
    this.hang();
    this.ceiling = -(this.reach + 40);
    for (const n of this.nodes) n.y += this.ceiling;
  }

  /** A sideways push, strongest at the bulb. */
  push(speed: number) {
    this.nodes.forEach((n, i) => (n.vx += (speed * i) / LINKS));
  }

  /** The switch clicks: a short shiver along the taut wire. */
  click() {
    this.nodes.forEach((n, i) => {
      if (i <= LINKS) n.vx += 230 * Math.sin((Math.PI * i) / LINKS);
    });
  }

  release() {
    this.hand = null;
    const { bulb } = this;
    const speed = Math.hypot(bulb.vx, bulb.vy);
    if (speed > TOP_SPEED) {
      bulb.vx *= TOP_SPEED / speed;
      bulb.vy *= TOP_SPEED / speed;
    }
    // No hand lets go perfectly straight, so the slack always bows to one side.
    const side = bulb.x > this.x ? 1 : -1;
    this.nodes.forEach((n, i) => {
      if (i <= LINKS) n.vx += side * 70 * Math.sin((Math.PI * i) / LINKS);
    });
    bulb.vx -= side * 60;
  }

  /** Moves on by some seconds. Returns false once everything hangs still. */
  advance(seconds: number) {
    this.spare += Math.min(seconds, 0.05);
    while (this.spare >= STEP) {
      this.spare -= STEP;
      this.step();
    }
    if (this.hand || this.ceiling < 0 || this.give > 0.1) return true;
    const { bulb } = this;
    return (
      Math.hypot(bulb.vx, bulb.vy) > 2.5 ||
      Math.abs(bulb.x - this.x) > 0.35 ||
      Math.abs(this.socket.x - this.x) > 0.35
    );
  }

  private step() {
    const { nodes } = this;
    const last = nodes.length - 1;
    const link = this.length / LINKS;

    this.ceiling = this.ceiling < -0.1 ? this.ceiling * (1 - 5.5 * STEP) : 0;

    if (!this.hand) {
      this.giveSpeed += (-SPRING * this.give - SPRING_DRAG * this.giveSpeed) * STEP;
      this.give += this.giveSpeed * STEP;
      // The switch hits its stop: the wire stops dead there, the bulb flies on.
      if (this.give < 0) {
        this.give = this.giveSpeed = 0;
        nodes.forEach((n, i) => (n.vy *= Math.min(1, i / LINKS)));
      }
    }

    for (let i = 1; i <= last; i++) {
      const n = nodes[i];
      if (i < last) {
        // Friction inside the cable calms sharp wiggles, not the swing.
        const a = nodes[i - 1];
        const b = nodes[i + 1];
        n.vx += ((a.vx + b.vx) / 2 - n.vx) * 0.12;
        n.vy += ((a.vy + b.vy) / 2 - n.vy) * 0.12;
      }
      n.vy += GRAVITY * STEP;
      const slow = 1 - DRAG * STEP;
      n.vx *= slow;
      n.vy *= slow;
      n.px = n.x;
      n.py = n.y;
      n.x += n.vx * STEP;
      n.y += n.vy * STEP;
    }

    const bulb = nodes[last];
    if (this.hand) {
      // The hand moves smoothly between pointer events.
      bulb.x = bulb.px + (this.hand.x - bulb.px) * 40 * STEP;
      bulb.y = bulb.py + (this.hand.y - bulb.py) * 40 * STEP;
      this.give = Math.max(0, Math.hypot(bulb.x - this.x, bulb.y - this.ceiling) - this.reach);
      this.giveSpeed = 0;
    } else {
      this.catchBulb();
    }

    const top = nodes[0];
    top.x = this.x;
    for (let round = 0; round < ROUNDS; round++) {
      top.y = this.ceiling;
      for (let i = 0; i < last; i++) {
        this.join(i, i + 1, i === LINKS ? BULB : i === 0 ? link + this.give : link, 1);
      }
      // A cable resists sharp bends, most of all where it enters the socket.
      for (const [skip, straight] of STIFFNESS) {
        for (let i = 0; i + skip <= last; i++) {
          const free = i + skip === last ? (skip - 1) * link + BULB : skip * link;
          const span = (free + (i === 0 ? this.give : 0)) * straight;
          const a = nodes[i];
          const b = nodes[i + skip];
          if (Math.hypot(b.x - a.x, b.y - a.y) < span) this.join(i, i + skip, span, 0.15);
        }
      }
    }
    top.y = this.ceiling;

    // Nothing gets further from the ceiling than there is wire.
    for (let i = 1; i <= last; i++) {
      if (i === last && this.hand) continue;
      this.tether(nodes[i], link * Math.min(i, LINKS) + this.give + (i > LINKS ? BULB : 0));
    }

    for (let i = 1; i <= last; i++) {
      const n = nodes[i];
      n.vx = (n.x - n.px) / STEP;
      n.vy = (n.y - n.py) / STEP;
    }
  }

  /** When the falling bulb pulls the wire taut, the switch gives a little. */
  private catchBulb() {
    const { bulb } = this;
    const dx = bulb.x - this.x;
    const dy = bulb.y - this.ceiling;
    const far = Math.hypot(dx, dy) || 1;
    if (far <= this.reach + this.give) return;
    const speed = (bulb.vx * dx + bulb.vy * dy) / far - this.giveSpeed;
    if (speed > 45) this.giveSpeed += speed * CATCH;
    this.tether(bulb, this.reach + this.give);
  }

  private tether(n: Node, limit: number) {
    const dx = n.x - this.x;
    const dy = n.y - this.ceiling;
    const far = Math.hypot(dx, dy);
    if (far <= limit) return;
    n.x = this.x + (dx / far) * limit;
    n.y = this.ceiling + (dy / far) * limit;
  }

  private join(i: number, j: number, span: number, strength: number) {
    const a = this.nodes[i];
    const b = this.nodes[j];
    const wa = i === 0 ? 0 : a.w;
    const wb = this.hand && j === this.nodes.length - 1 ? 0 : b.w;
    if (wa + wb === 0) return;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const gap = Math.hypot(dx, dy) || 0.001;
    const fix = (((gap - span) / gap) * strength) / (wa + wb);
    a.x += dx * fix * wa;
    a.y += dy * fix * wa;
    b.x -= dx * fix * wb;
    b.y -= dy * fix * wb;
  }
}
