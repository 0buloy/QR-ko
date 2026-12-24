import { memo, useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { Ace, chase, clamp } from './lib/ace';
import { shared } from './lib/cord';
import { calm } from './lib/motion';
import { isDark, onTheme } from './lib/theme';

export interface PetHandle {
  /** Jumps and stays up while the cards under him move, then lands. */
  lift(up: boolean): void;
  /** Whether he is on his feet, rather than flying or pulling the light switch. */
  walking(): boolean;
}

/**
 * Ace, the pet. He walks along the top edges of the cards, and only where no words
 * or buttons are behind him, so he is never in front of a QR for long. Tap him, pick
 * him up and throw him, or drop him on the light bulb. Hold a finger on him and he
 * goes to sleep, until you tap him again.
 */
export const Pet = memo(function Pet({
  active,
  view,
  ref,
}: {
  /** False while he can't be seen. Nothing runs then. */
  active: boolean;
  /** Changes when there is something else to stand on. */
  view: string;
  ref: Ref<PetHandle>;
}) {
  const sky = useRef<HTMLDivElement>(null);
  const life = useRef<ReturnType<typeof live> | null>(null);

  useEffect(() => {
    life.current = live(sky.current!);
    return () => life.current?.end();
  }, []);
  useEffect(() => life.current?.show(active), [active]);
  useEffect(() => life.current?.look(), [view]);
  useImperativeHandle(ref, () => ({
    lift: (up) => life.current?.lift(up),
    walking: () => life.current?.walking() ?? false,
  }));

  return (
    <div ref={sky} className="sky">
      <div className="pet">
        <canvas aria-hidden="true" />
        <button type="button" />
      </div>
    </div>
  );
});

// The canvas travels with him. His feet are at (WIDE / 2, FEET).
const WIDE = 184;
const TALL = 134;
const FEET = 106;
const GRAVITY = 1500;
const HANG = 88; // from the bulb down to his feet, in his units
const CORNER = 20; // the round part of an edge, where he can't stand
const FRAME = 14; // least milliseconds between two pictures of him
const TIRED = 45; // seconds without a touch until he dozes off
const WORDS = ['ka-ching!', 'scan me!', 'salamat!', 'beep boop…', 'bayad na?', 'QR ko ’to!'];
const EDGES = '.stack .pass, .one:not(.one-covered) .deck, .empty';

interface Spot {
  edge: HTMLElement;
  /** The part he walks on, measured from the left of the element. */
  from: number;
  to: number;
  /** The free space above him for a speech bubble, in screen pixels. */
  room: [left: number, right: number];
}

type Doing = 'walk' | 'fly' | 'loop' | 'held' | 'air' | 'hang';

function remember(asleep: boolean) {
  try {
    localStorage.setItem('pet', asleep ? 'asleep' : 'awake');
  } catch {
    // Private browsing: the choice just isn't remembered.
  }
}

function recall() {
  try {
    return localStorage.getItem('pet');
  } catch {
    return null;
  }
}

/** Brings him to life. All positions are screen pixels, at his feet. */
function live(sky: HTMLElement) {
  const home = sky.parentElement!;
  const pet = sky.querySelector<HTMLElement>('.pet')!;
  const canvas = sky.querySelector('canvas')!;
  const grab = sky.querySelector('button')!;
  const pen = canvas.getContext('2d')!;
  const events = new AbortController();
  const { signal } = events;

  const ace = new Ace();
  let scale = 1;
  let height = 0; // of the clear space he needs above an edge
  let half = 0; // of his width

  let x = -60;
  let y = 40;
  let vx = 0;
  let vy = 0;
  let way = 1; // 1 walks right, -1 left

  const between = (low: number, high: number) => low + Math.random() * (high - low);

  // ---- Drawing

  const measure = () => {
    scale = innerWidth < 700 ? 0.76 : 0.92; // fits between the title and the cards
    height = 68 * scale;
    half = 27 * scale;
    const dots = Math.min(devicePixelRatio || 1, 2);
    canvas.width = WIDE * dots;
    canvas.height = TALL * dots;
    grab.style.width = `${60 * scale}px`;
    grab.style.height = `${64 * scale}px`;
  };

  const draw = (floor: number | null) => {
    const dots = canvas.width / WIDE;
    ace.x = x / scale;
    ace.y = y / scale;
    ace.floor = floor === null ? null : floor / scale;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    const k = dots * scale;
    pen.setTransform(k, 0, 0, k, (WIDE / 2) * dots - x * dots, FEET * dots - y * dots);
    ace.draw(pen, isDark());
    const [left, right] = spot?.room ?? [6, sky.clientWidth - 6];
    ace.drawWord(
      pen,
      isDark(),
      scale,
      Math.max(left, x - WIDE / 2 + 4) / scale,
      Math.min(right, x + WIDE / 2 - 4) / scale,
    );
    pet.style.transform = `translate3d(${(x - WIDE / 2).toFixed(1)}px, ${(y - FEET).toFixed(1)}px, 0)`;
  };

  // ---- Where he can stand

  /** The words and buttons on screen that he should not stand in front of. */
  const things = () => {
    const boxes: DOMRect[] = [];
    const range = document.createRange();
    const texts = document.createTreeWalker(home, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const text = texts.currentNode as Text;
      if (
        !text.data.trim() ||
        text.parentElement!.closest('.sky, .one-covered, .swiper, .small-title')
      ) {
        continue;
      }
      range.selectNodeContents(text);
      boxes.push(...range.getClientRects());
    }
    for (const button of home.querySelectorAll('ion-toolbar ion-button')) {
      boxes.push(button.getBoundingClientRect());
    }
    const bulb = shared.cord?.bulb();
    if (bulb) boxes.push(new DOMRect(bulb.x - 18, bulb.y - 20, 36, 40));
    return boxes.filter((box) => box.width > 2);
  };

  const survey = (edges: Iterable<HTMLElement> = home.querySelectorAll<HTMLElement>(EDGES)) => {
    const spots: Spot[] = [];
    const roof = (home.querySelector('ion-header')?.getBoundingClientRect().bottom ?? 0) - 10;
    let boxes: DOMRect[] | undefined;
    for (const edge of edges) {
      const box = edge.getBoundingClientRect();
      if (!edge.isConnected || box.width < 2) continue;
      if (box.top - height < roof || box.top > sky.clientHeight - 6) continue;
      boxes ??= things();
      let free = [[box.left + CORNER, box.right - CORNER]];
      for (const b of boxes) {
        if (b.top > box.top - 3 || b.bottom < box.top - height) continue;
        free = free.flatMap(([a, z]) =>
          [
            [a, Math.min(z, b.left - half)],
            [Math.max(a, b.right + half), z],
          ].filter(([start, end]) => end - start > 40 * scale),
        );
      }
      const here = edge === spot?.edge && free.find(([a, z]) => x > a - 20 && x < z + 20);
      const best = here || free.sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0];
      if (!best) continue;
      const middle = (best[0] + best[1]) / 2;
      const room: Spot['room'] = [6, sky.clientWidth - 6];
      for (const b of boxes) {
        if (b.top > box.top - height || b.bottom < box.top - height - 40) continue;
        if (b.left + b.right < middle * 2) room[0] = Math.max(room[0], b.right + 6);
        else room[1] = Math.min(room[1], b.left - 6);
      }
      spots.push({ edge, from: best[0] - box.left, to: best[1] - box.left, room });
    }
    return spots;
  };

  let spot: Spot | null = null;

  const edgeOf = (s: Spot) => {
    const { top, left, right } = s.edge.getBoundingClientRect();
    return { top, from: left + s.from, to: left + s.to, left, right };
  };

  // ---- What he is doing

  let time = 0; // seconds
  let doing: Doing = 'fly';
  let since = 0;
  let goal = 0;
  let lookIn = 0; // seconds until the next survey
  let leaveIn = 6;
  let loopIn = 7;
  let speakIn = 1.2;
  let idle = 0; // seconds since the last touch
  let lifted = false;
  let toBulb = false;
  let thrown = false;
  let taps = 0;
  let greeted = false;

  const start = (what: Doing) => {
    doing = what;
    since = 0;
    grab.style.pointerEvents =
      what === 'walk' || what === 'air' || what === 'held' ? 'auto' : 'none';
  };

  /** Picks an edge to fly to, long ones more often. */
  const choose = () => {
    const spots = survey().filter((s) => s.edge !== spot?.edge);
    if (!spots.length) return false;
    const [best] = spots
      .map((s) => ({ s, score: (s.to - s.from) * Math.random() }))
      .sort((a, b) => b.score - a.score);
    spot = best.s;
    const e = edgeOf(spot);
    goal = between(e.from, e.to);
    return true;
  };

  const takeOff = () => {
    if (doing === 'walk') vy = -260;
    ace.wordFor = 0;
    start('fly');
  };

  const land = (hard = false) => {
    start('walk');
    ace.thump(hard ? 9 : 5);
    vy = 0;
    leaveIn = between(6, 13);
    if (hard && thrown) ace.dizzy = 1.5;
    thrown = false;
  };

  const speak = (dt: number) => {
    speakIn -= dt;
    if (speakIn > 0 || !spot || spot.room[1] - spot.room[0] < 100) return;
    ace.say(greeted ? WORDS[Math.floor(Math.random() * WORDS.length)] : 'hi, I’m Ace!');
    greeted = true;
    speakIn = between(6, 11);
  };

  const walk = (dt: number) => {
    if (!spot) return takeOff();
    if (idle > TIRED) return sleep();
    lookIn -= dt;
    if (lookIn < 0) {
      lookIn = 0.35;
      const now = survey([spot.edge])[0];
      if (!now) {
        spot = choose() ? spot : null;
        return takeOff();
      }
      spot = now;
    }
    const e = edgeOf(spot);
    y = e.top;
    // Something is in the way now: he hops over it.
    if (x < e.from - 30 || x > e.to + 30) {
      goal = clamp(x, e.from, e.to);
      return takeOff();
    }

    if (Math.abs(goal - x) < 20) goal = between(e.from, e.to);
    goal = clamp(goal, e.from, e.to);
    if (Math.abs(goal - x) > 10) way = Math.sign(goal - x);
    vx = chase(vx, way * (112 + Math.min(80, Math.abs(goal - x) * 0.25)) * scale, 6, dt);
    x += vx * dt;
    if (x < e.from && way < 0) way = 1;
    if (x > e.to && way > 0) way = -1;
    x = clamp(x, Math.min(e.left, e.from), Math.max(e.right, e.to));
    ace.turn = chase(ace.turn, clamp(vx * 0.0011, -0.2, 0.2), 9, dt);
    speak(dt);

    leaveIn -= dt;
    loopIn -= dt;
    if (loopIn < 0 && ace.dizzy <= 0) {
      loopIn = between(9, 16);
      start('loop');
    } else if (leaveIn < 0) {
      leaveIn = between(5, 10);
      if (choose()) takeOff();
    }
  };

  /** One loop the loop, landing on the same edge. */
  const loop = (dt: number) => {
    if (!spot) return takeOff();
    const e = edgeOf(spot);
    const p = clamp(since / 2.1);
    const rise = Math.sin(p * Math.PI);
    const turn = clamp((p - 0.28) / 0.44);
    y = e.top - rise ** 0.7 * clamp(e.top - 90, 24, 86);
    vx = way * 88 * scale;
    if (x + vx * dt > e.from && x + vx * dt < e.to) x += vx * dt;
    ace.turn = way * (0.16 * rise + Math.PI * 2 * turn * turn * (3 - 2 * turn));
    if (p < 1) return;
    ace.turn = 0;
    land();
  };

  const fly = (dt: number) => {
    lookIn -= dt;
    if (lookIn < 0 && !toBulb) {
      lookIn = 0.35;
      spot = (spot && survey([spot.edge])[0]) || (choose() ? spot : null);
    }

    let to: { x: number; y: number };
    const bulb = toBulb && shared.cord?.bulb();
    if (bulb) {
      to = { x: bulb.x, y: bulb.y + HANG * scale };
      if (bulb.y < 0 || since > 6) toBulb = false; // it scrolled away
    } else if (spot) {
      const e = edgeOf(spot);
      goal = clamp(goal, e.from, e.to);
      // He comes in from above, then settles.
      const over = Math.abs(goal - x) < 24;
      to = { x: goal, y: e.top - (over ? -2 : 46 * scale) };
      if (over && y > e.top - 4 && y < e.top + 12) {
        y = e.top;
        return land();
      }
    } else {
      // Nowhere to stand: he waits out of sight.
      to = { x: sky.clientWidth + 90, y: 90 };
    }

    vx = chase(vx, clamp((to.x - x) * 3.4, -640, 640), 5, dt);
    vy = chase(vy, clamp((to.y - y) * 4.4, -900, 900) + Math.sin(time * 9) * 22, 7, dt);
    x += vx * dt;
    y = clamp(y + vy * dt, -30, sky.clientHeight + 110);
    ace.turn = chase(ace.turn, clamp(vx * 0.0016, -0.6, 0.6), 7, dt);
    if (Math.abs(vx) > 30) way = Math.sign(vx);

    if (bulb && Math.hypot(to.x - x, to.y - y) < 16) takeBulb();
  };

  const takeBulb = () => {
    toBulb = false;
    if (!shared.cord?.grab()) return start('fly');
    thrown = false;
    start('hang');
  };

  const dropBulb = () => {
    shared.cord?.letGo();
    vx = -way * 130;
    vy = -190;
    start('air');
  };

  /** Hangs on the bulb with his whole weight, then lets go. */
  const hang = (dt: number) => {
    const { cord } = shared;
    if (!cord) return start('fly');
    const weight = 1 - Math.exp(-since * 7);
    cord.pull(Math.sin(since * 5.5) * 26 * way * weight, 68 * weight);
    const bulb = cord.bulb();
    const settle = Math.min(1, since * 9);
    vx = clamp((bulb.x - x) / dt, -400, 400);
    x += (bulb.x - x) * settle;
    y += (bulb.y + HANG * scale - y) * settle;
    ace.turn = chase(ace.turn, clamp(-vx * 0.002, -0.35, 0.35), 8, dt);
    if (since > 1.35) dropBulb();
  };

  const drop = (dt: number) => {
    const before = y;
    vy += GRAVITY * dt;
    x += vx * dt;
    y += vy * dt;
    ace.turn = chase(ace.turn, clamp(vx * 0.0016, -0.6, 0.6), 7, dt);
    const side = sky.clientWidth - half;
    if (x < half || x > side) {
      x = clamp(x, half, side);
      vx *= -0.6;
    }
    if (thrown && nearBulb()) return takeBulb();

    for (const s of vy > 0 ? survey() : []) {
      const e = edgeOf(s);
      if (before > e.top + 2 || y < e.top || x < e.from - 12 || x > e.to + 12) continue;
      spot = s;
      y = e.top;
      if (vy < 420) return land(true);
      vy *= -0.4;
      vx *= 0.7;
      ace.thump(8);
      return;
    }
    const ground = sky.clientHeight - 4;
    if (y > ground) {
      y = ground;
      vy *= -0.45;
      vx *= 0.7;
      ace.thump(8);
      if (thrown) ace.dizzy = 1.2;
    }
    // Nothing to land on: the propeller takes over.
    if (since > (thrown ? 1.5 : 0.35) || (y === ground && vy > -160)) {
      thrown = false;
      lookIn = 0;
      start('fly');
    }
  };

  // ---- Picking him up

  let finger: number | null = null;
  let from = { x: 0, y: 0, at: 0 };
  let hold = { x: 0, y: 0 };

  const nearBulb = () => {
    const bulb = shared.cord?.bulb();
    return !!bulb && Math.hypot(bulb.x - x, bulb.y - (y - 48 * scale)) < 56;
  };

  const carry = (dt: number) => {
    vx = chase(vx, (hold.x - x) * 16, 40, dt);
    vy = chase(vy, (hold.y + 38 * scale - y) * 16, 40, dt);
    x += vx * dt;
    y += vy * dt;
    ace.turn = chase(ace.turn, clamp(vx * 0.0016, -0.6, 0.6), 7, dt);
  };

  grab.addEventListener(
    'pointerdown',
    (event) => {
      if (finger !== null || event.button !== 0) return;
      finger = event.pointerId;
      grab.setPointerCapture(finger);
      from = { x: event.clientX, y: event.clientY, at: event.timeStamp };
      hold = { x: event.clientX, y: event.clientY };
      if (!awake) return;
      ace.wordFor = 0;
      toBulb = false;
      start('held');
    },
    { signal },
  );

  grab.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerId === finger) hold = { x: event.clientX, y: event.clientY };
    },
    { signal },
  );

  const letGo = (event: PointerEvent) => {
    if (event.pointerId !== finger) return;
    finger = null;
    const still = Math.hypot(event.clientX - from.x, event.clientY - from.y) < 7;
    if (!awake) {
      if (still && event.type === 'pointerup') getUp();
      return;
    }
    if (still && event.timeStamp - from.at < 400) return tap();
    if (still && event.type === 'pointerup') return goToBed();
    vx = clamp(vx, -800, 800);
    vy = clamp(vy, -900, 600);
    thrown = true;
    if (nearBulb()) return takeBulb();
    if (Math.hypot(vx, vy) > 350) ace.say('whee!', 1);
    start('air');
  };
  grab.addEventListener('pointerup', letGo, { signal });
  grab.addEventListener('pointercancel', letGo, { signal });

  // A screen reader or a keyboard can't tap and hold, so there it pauses him.
  grab.addEventListener(
    'click',
    (event) => {
      if (event.detail !== 0) return;
      if (awake) goToBed();
      else getUp();
    },
    { signal },
  );

  /** The first tap gets a loop, the next one the light, and so on. */
  const tap = () => {
    const bulb = shared.cord?.bulb();
    taps += 1;
    if (taps % 2 === 0 && bulb && bulb.y > 0) {
      toBulb = true;
      ace.say(isDark() ? 'lights on!' : 'lights off!', 1.3);
      vy = -260;
      return start('fly');
    }
    if (!spot) return start('fly');
    y = edgeOf(spot).top;
    start('loop');
  };

  // ---- Time

  let frame = 0;
  let last = 0;
  let shown = false;

  const step = (dt: number) => {
    time += dt;
    since += dt;
    idle += dt;
    ({ walk, loop, fly, hang, held: carry, air: drop })[doing](dt);
    if (!awake) return null; // he just fell asleep
    ace.mood = doing;
    ace.vx = vx / scale;
    ace.vy = vy / scale;
    ace.x = x / scale;
    ace.y = y / scale;
    const level = spot && (doing === 'walk' || doing === 'loop') ? edgeOf(spot).top : null;
    ace.floor = level === null ? null : level / scale;
    ace.move(dt);
    return level;
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (now - last < FRAME) return; // a 120 Hz screen
    const dt = clamp((now - last) / 1000, 0.001, 0.034);
    last = now;
    const floor = step(dt);
    if (awake) draw(floor);
  };

  const go = () => {
    cancelAnimationFrame(frame);
    if (!awake || !shown || lifted) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  let jump: Animation | undefined;

  /** Moves his picture from wherever it is in a jump. */
  const hop = (transform: string, duration: number, easing: string) => {
    const now = getComputedStyle(canvas).transform;
    jump?.cancel();
    jump = canvas.animate([{ transform: now }, { transform }], {
      duration,
      easing,
      fill: 'forwards',
    });
    // Being replaced is not an error.
    jump.finished.catch(() => {});
    return jump;
  };

  // ---- Awake or asleep

  let awake = false; // both are false until he comes in
  let asleep = false;
  let napping = 0;

  const label = () =>
    grab.setAttribute('aria-label', awake ? 'Pause Ace, the pet' : 'Wake Ace, the pet');

  /** Asleep on the edge of a card: one still picture. */
  const nap = () => {
    napping = 0;
    if (!asleep || !shown) return;
    spot = (spot && survey([spot.edge])[0]) || (choose() ? spot : null);
    pet.hidden = !spot;
    if (!spot) return;
    const e = edgeOf(spot);
    x = clamp(x, e.from, e.to);
    y = e.top;
    ace.mood = 'sleep';
    ace.turn = ace.dizzy = ace.wordFor = 0;
    ace.vx = ace.vy = -0.01; // his scarf lies to the right
    ace.floor = y / scale;
    ace.place(x / scale, y / scale);
    for (let i = 0; i < 90; i++) ace.move(1 / 60);
    draw(y);
  };

  const sleep = () => {
    if (doing === 'hang') shared.cord?.letGo();
    awake = false;
    asleep = true;
    cancelAnimationFrame(frame);
    grab.style.pointerEvents = 'auto';
    label();
    nap();
  };

  const wake = () => {
    awake = true;
    asleep = false;
    pet.hidden = false;
    idle = lookIn = 0;
    ace.place(x / scale, y / scale);
    start('fly');
    label();
    go();
  };

  let chosen = false; // to sleep, rather than just tired

  const goToBed = () => {
    chosen = true;
    remember(true);
    sleep();
  };

  const getUp = () => {
    chosen = false;
    remember(false);
    vy = -260;
    wake();
  };

  // ---- What happens around him

  // Any touch wakes him when he only dozed off.
  document.addEventListener(
    'pointerdown',
    (event) => {
      idle = 0;
      if (!asleep || chosen || !shown || event.target === grab) return;
      vy = -260;
      wake();
    },
    { signal, passive: true },
  );

  void home
    .querySelector('ion-content')
    ?.getScrollElement()
    .then((page) =>
      page.addEventListener(
        'scroll',
        () => {
          lookIn = Math.min(lookIn, 0.08);
          if (asleep) napping ||= requestAnimationFrame(nap);
        },
        { signal, passive: true },
      ),
    );

  const sizes = new ResizeObserver(() => {
    measure();
    nap();
  });
  sizes.observe(sky);
  const unwatch = onTheme(nap);

  measure();
  pet.hidden = true;
  label();
  const choice = recall();
  // He comes in once the cards are there.
  const entrance = setTimeout(() => {
    if (choice ? choice === 'asleep' : calm) {
      chosen = true;
      sleep();
    } else {
      wake();
    }
  }, 900);

  return {
    show(on: boolean) {
      if (on === shown) return;
      shown = on;
      if (!on && doing === 'hang') dropBulb();
      go();
      nap();
    },
    lift(up: boolean) {
      if (up === lifted) return;
      lifted = up;
      idle = 0;
      if (up) {
        go(); // stops
        if (!awake || !shown || doing !== 'walk') return;
        // One picture of him in the air, which the phone can move without this code
        // running, so that every frame goes to the cards.
        ace.mood = 'fly';
        ace.wordFor = 0;
        draw(null);
        hop('translateY(-26px)', 180, 'ease-out');
        return;
      }
      if (!jump || !shown) {
        jump?.cancel();
        jump = undefined;
        return go();
      }
      const landing = hop('none', 140, 'ease-in');
      landing.finished.then(
        () => {
          landing.cancel();
          jump = undefined;
          ace.thump(5);
          go();
        },
        () => {}, // another jump took over
      );
    },
    walking: () => awake && doing === 'walk',
    look() {
      lookIn = 0;
      nap();
    },
    end() {
      clearTimeout(entrance);
      events.abort();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(napping);
      sizes.disconnect();
      unwatch();
    },
  };
}
