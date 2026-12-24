import { useEffect, useRef } from 'react';
import bulbOff from './assets/lightbulb-off.svg';
import bulbOn from './assets/lightbulb-on.svg';
import { shared } from './lib/cord';
import { calm } from './lib/motion';
import { switchTheme, useDark } from './lib/theme';
import { Wire } from './lib/wire';

const MIDDLE = 30; // of the 60px wide container
const PULL = 34; // px of extra wire that flips the switch
const MOST = 84; // px of extra wire there is

/**
 * Dark mode switch: a wire with a light bulb on the end. Pull it down and let go,
 * or tap it. The wire is a small rope simulation that only runs while it moves.
 */
export function LightSwitch() {
  const cord = useRef<HTMLDivElement>(null);
  const dark = useDark();
  useEffect(() => hang(cord.current!), []);
  return (
    <div ref={cord} className="cord">
      <span className="cord-glow" aria-hidden="true" />
      <svg aria-hidden="true">
        <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <button type="button" role="switch" aria-checked={dark} aria-label="Dark mode">
        <span className="bulb">
          <img className="bulb-off" src={bulbOff} alt="" draggable={false} />
          <img className="bulb-on" src={bulbOn} alt="" draggable={false} />
        </span>
      </button>
    </div>
  );
}

/** Hangs the wire and returns how to take it down. */
function hang(cord: HTMLElement) {
  const button = cord.querySelector('button')!;
  const bulb = cord.querySelector<HTMLElement>('.bulb')!;
  const glow = cord.querySelector<HTMLElement>('.cord-glow')!;
  const path = cord.querySelector('path')!;
  const events = new AbortController();
  const { signal } = events;

  // The style sheet sets how far down the wire reaches.
  let length = cord.offsetHeight;
  const wire = new Wire(MIDDLE, length);

  // ---- Drawing

  const draw = () => {
    const points = wire.line;
    // A smooth curve through every point of the wire (Catmull-Rom).
    let d = `M${points[0].x} -60L${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[Math.max(i - 1, 0)];
      const b = points[i];
      const c = points[i + 1];
      const e = points[i + 2] ?? wire.bulb;
      d +=
        `C${(b.x + (c.x - a.x) / 6).toFixed(1)} ${(b.y + (c.y - a.y) / 6).toFixed(1)} ` +
        `${(c.x - (e.x - b.x) / 6).toFixed(1)} ${(c.y - (e.y - b.y) / 6).toFixed(1)} ` +
        `${c.x.toFixed(1)} ${c.y.toFixed(1)}`;
    }
    path.setAttribute('d', d);
    const spot = `translate(${wire.socket.x.toFixed(2)}px, ${wire.socket.y.toFixed(2)}px)`;
    button.style.transform = spot;
    glow.style.transform = spot;
    bulb.style.transform = `rotate(${wire.tilt.toFixed(4)}rad)`;
  };

  let frame = 0;
  let last = 0;

  const tick = (now: number) => {
    const moving = wire.advance((now - last) / 1000);
    last = now;
    draw();
    frame = moving ? requestAnimationFrame(tick) : 0;
  };

  /** Runs only while something moves. */
  const run = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const place = () => {
    const box = cord.getBoundingClientRect();
    return { x: box.left + wire.bulb.x, y: box.top + wire.bulb.y };
  };

  // ---- Pulling

  let pointer: number | null = null;
  let from = { x: 0, y: 0 };
  let grip = { x: 0, y: 0 };
  let dragged = false;
  let ready = false;
  let tugging = false;

  const pullTo = (x: number, y: number) => {
    const dx = x - MIDDLE;
    const dy = Math.max(y, 30);
    const far = Math.hypot(dx, dy);
    // The switch gives way a little, and less the harder it is pulled.
    const give = MOST * (1 - Math.exp(-Math.max(0, far - wire.reach) / MOST));
    const kept = Math.min(far, wire.reach + give);
    const edge = innerWidth - cord.getBoundingClientRect().left - 14;
    wire.hand = { x: Math.min(MIDDLE + (dx / far) * kept, edge), y: (dy / far) * kept };
    if (give >= PULL !== ready) {
      ready = !ready;
      cord.classList.toggle('ready', ready);
      if (!calm) wire.click();
    }
    if (calm) {
      wire.hang(wire.hand);
      draw();
    } else {
      run();
    }
  };

  const letGo = (switchIt: boolean) => {
    pointer = null;
    ready = false;
    cord.classList.remove('ready');
    if (switchIt) switchTheme(place());
    if (calm) {
      wire.hand = null;
      wire.hang();
      draw();
    } else {
      wire.release();
      run();
    }
  };

  button.addEventListener(
    'pointerdown',
    (event) => {
      if (pointer !== null || tugging || event.button !== 0) return;
      pointer = event.pointerId;
      button.setPointerCapture(pointer);
      dragged = false;
      from = { x: event.clientX, y: event.clientY };
    },
    { signal },
  );

  button.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerId !== pointer) return;
      const dx = event.clientX - from.x;
      const dy = event.clientY - from.y;
      if (!dragged) {
        if (Math.hypot(dx, dy) < 5) return;
        dragged = true;
        // The bulb may be swinging: take hold of it where it is now.
        grip = { x: wire.bulb.x - dx, y: wire.bulb.y - dy };
      }
      pullTo(grip.x + dx, grip.y + dy);
    },
    { signal },
  );

  const up = (event: PointerEvent) => {
    if (event.pointerId === pointer) letGo(event.type === 'pointerup' && dragged && ready);
  };
  button.addEventListener('pointerup', up, { signal });
  button.addEventListener('pointercancel', up, { signal });

  // A tap or the keyboard gives the wire one quick tug.
  button.addEventListener(
    'click',
    (event) => {
      if (dragged && event.detail !== 0) {
        dragged = false;
        return;
      }
      if (tugging) return;
      if (calm) return switchTheme(place());
      tugging = true;
      const start = performance.now();
      const { x, y } = wire.bulb;
      const tug = (now: number) => {
        const t = Math.min(Math.max(now - start, 0) / 230, 1);
        const ease = t * t * (3 - 2 * t);
        wire.hand = { x: x + (MIDDLE - x) * ease, y: y + (wire.reach + 50 - y) * ease };
        run();
        if (now - start < 290) return requestAnimationFrame(tug);
        tugging = false;
        letGo(true);
      };
      requestAnimationFrame(tug);
    },
    { signal },
  );

  // Ace pulls the wire the way a hand would.
  shared.cord = {
    bulb: place,
    grab() {
      if (pointer !== null || tugging) return false;
      tugging = true;
      grip = { x: wire.bulb.x, y: wire.bulb.y };
      return true;
    },
    pull(dx, dy) {
      pullTo(grip.x + dx, grip.y + dy);
    },
    letGo() {
      tugging = false;
      letGo(ready);
    },
  };

  const sizes = new ResizeObserver(() => {
    if (cord.offsetHeight === 0 || cord.offsetHeight === length) return;
    length = cord.offsetHeight;
    wire.resize(length);
    if (!wire.hand) wire.hang();
    draw();
  });
  sizes.observe(cord);

  draw();
  return () => {
    events.abort();
    sizes.disconnect();
    cancelAnimationFrame(frame);
    shared.cord = undefined;
  };
}
