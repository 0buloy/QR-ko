import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { useSyncExternalStore } from 'react';
import { calm } from './motion';

/* Follows the phone's light or dark mode until the light switch says otherwise.
   index.html sets the same class before the first paint. */

const DARK = 'ion-palette-dark';
const root = document.documentElement;
const phone = matchMedia('(prefers-color-scheme: dark)');
const watchers = new Set<() => void>();

let dark = root.classList.contains(DARK);

export const isDark = () => dark;

/** Runs something each time the theme changes. Returns how to stop that. */
export function onTheme(run: () => void) {
  watchers.add(run);
  return () => void watchers.delete(run);
}

export const useDark = () => useSyncExternalStore(onTheme, isDark);

function set(next: boolean) {
  dark = next;
  watchers.forEach((run) => run());
}

let bars: ReturnType<typeof setTimeout> | undefined;

/** Gives the page its new colours. */
function colour(wait = 0) {
  root.classList.toggle(DARK, dark);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', dark ? '#000000' : '#F2F2F7');
  if (!Capacitor.isNativePlatform()) return;
  // Keeps the clock and battery at the top of the screen readable. Android redraws the
  // whole window for it, so it can wait until the light has nearly finished spreading.
  clearTimeout(bars);
  bars = setTimeout(
    () => SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }),
    wait,
  );
}

export function startTheme() {
  const follow = () => {
    let choice: string | null = null;
    try {
      choice = localStorage.getItem('theme');
    } catch {
      // Private browsing: follow the phone.
    }
    set(choice ? choice === 'dark' : phone.matches);
    colour();
  };
  follow();
  phone.addEventListener('change', follow);
}

/** Switches the theme, spreading out from a point on the screen. */
export function switchTheme(from: { x: number; y: number }) {
  set(!dark);
  try {
    // Choosing what the phone uses anyway means following it again.
    if (dark === phone.matches) localStorage.removeItem('theme');
    else localStorage.setItem('theme', dark ? 'dark' : 'light');
  } catch {
    // Private browsing: the choice just isn't remembered.
  }

  if (calm) return colour();
  spread(from);
  // Every colour on the page changes at once, which takes a moment. One frame later the
  // light is already spreading, and does so without this code.
  requestAnimationFrame(() => colour(400));
}

/** How long the light or dark takes to spread. The shades in styles.css take a little less. */
const SPREAD_MS = 640;

/**
 * A soft circle in the new colour of the screen grows from the bulb until it covers
 * everything, and fades to show the real background. It is one small picture that is
 * only stretched and faded, so the phone draws nothing again while it moves.
 */
function spread(from: { x: number; y: number }) {
  const holder = document.querySelector<HTMLElement>('.backdrop');
  const front = Array.from(holder?.querySelectorAll('i') ?? [])
    .filter(({ style }) => Number(style.opacity) > 0.5)
    .at(-1);
  if (!holder || !front) return;

  // The bank's colour under the middle of the shade.
  const [shade, much] = dark ? [0, 0.3] : [255, 0.64];
  const mix = front.style.backgroundColor
    .match(/\d+/g)!
    .map((part) => Math.round(Number(part) * (1 - much) + shade * much))
    .join(' ');

  holder.querySelector('.spread')?.remove();
  const circle = document.createElement('div');
  circle.className = 'spread';
  circle.style.background = `radial-gradient(closest-side, rgb(${mix}) 70%, rgb(${mix} / 0))`;
  holder.append(circle);

  const reach = Math.hypot(Math.max(from.x, innerWidth - from.x), innerHeight - from.y);
  const place = `translate(${from.x}px, ${from.y}px)`;
  const size = (radius: number) => `${place} scale(${radius / (circle.offsetWidth / 2)})`;
  const done = () => circle.remove();
  circle
    .animate(
      [
        { transform: size(16), opacity: 1, easing: 'cubic-bezier(0.5, 0, 0.5, 1)' },
        { transform: size(reach), opacity: 1, offset: 0.65, easing: 'ease-out' },
        { transform: size(reach * 1.4), opacity: 0 },
      ],
      SPREAD_MS,
    )
    .finished.then(done, done);
}
