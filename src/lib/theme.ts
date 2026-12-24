import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { useSyncExternalStore } from 'react';
import { calm } from './motion';

/* Follows the phone's light or dark mode until the light switch says otherwise.
   index.html sets the same class before the first paint. */

const DARK = 'ion-palette-dark';
const root = document.documentElement;
const phone = matchMedia('(prefers-color-scheme: dark)');
const watchers = new Set<() => void>();

export const isDark = () => root.classList.contains(DARK);

/** Runs something each time the theme has changed. Returns how to stop that. */
export function onTheme(run: () => void) {
  watchers.add(run);
  return () => void watchers.delete(run);
}

export const useDark = () => useSyncExternalStore(onTheme, isDark);

function apply(dark: boolean) {
  root.classList.toggle(DARK, dark);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', dark ? '#000000' : '#F2F2F7');
  if (Capacitor.isNativePlatform()) {
    // The clock and battery at the top of the screen stay readable.
    void SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light });
  }
  watchers.forEach((run) => run());
}

export function startTheme() {
  const follow = () => {
    let choice: string | null = null;
    try {
      choice = localStorage.getItem('theme');
    } catch {
      // Private browsing: follow the phone.
    }
    apply(choice ? choice === 'dark' : phone.matches);
  };
  follow();
  phone.addEventListener('change', follow);
}

/** Switches the theme, spreading out from a point on the screen. */
export function switchTheme(from: { x: number; y: number }) {
  const dark = !isDark();
  try {
    // Choosing what the phone uses anyway means following it again.
    if (dark === phone.matches) localStorage.removeItem('theme');
    else localStorage.setItem('theme', dark ? 'dark' : 'light');
  } catch {
    // Private browsing: the choice just isn't remembered.
  }

  const old = document.querySelector<HTMLElement>('.backdrop');
  const shade = old?.querySelector<HTMLElement>('.backdrop-shade');
  if (calm || !old || !shade) return apply(dark);

  // A copy of the background in the new theme grows over the old one.
  const fresh = old.cloneNode(true) as HTMLElement;
  shade.style.background = getComputedStyle(shade).background;
  old.after(fresh);
  apply(dark);
  const reach = Math.hypot(Math.max(from.x, innerWidth - from.x), innerHeight);
  const at = `at ${from.x}px ${from.y}px`;
  const done = () => {
    fresh.remove();
    shade.style.background = '';
  };
  fresh
    .animate([{ clipPath: `circle(16px ${at})` }, { clipPath: `circle(${reach}px ${at})` }], {
      duration: 700,
      easing: 'cubic-bezier(0.5, 0, 0.3, 1)',
    })
    .finished.then(done, done);
}
