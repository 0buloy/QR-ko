import { describe, expect, it } from 'vitest';
import { backdrop, type Rgb } from '../src/lib/backdrop';
import { OTHER, PROVIDERS } from '../src/lib/providers';

const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];

/** One colour with some of another laid over it. */
const blend = (under: Rgb, over: Rgb, opacity: number): Rgb =>
  under.map((v, i) => v + (over[i] - v) * opacity) as Rgb;

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

describe('backdrop', () => {
  // These opacities are the gradients and materials in styles.css.
  it.each([...PROVIDERS, OTHER])('$name keeps text readable in dark mode', (bank) => {
    const top = backdrop(bank);
    const low = blend(top, BLACK, 0.45);
    expect(contrast(WHITE, top)).toBeGreaterThan(4.5);
    const button = blend(low, BLACK, 0.42);
    expect(contrast([255, 105, 97], button)).toBeGreaterThan(4.5);
    const tabBar = blend(blend(top, BLACK, 0.55), BLACK, 0.25);
    expect(contrast(blend(tabBar, WHITE, 0.72), tabBar)).toBeGreaterThan(4.5);
  });

  it.each([...PROVIDERS, OTHER])('$name keeps text readable in light mode', (bank) => {
    const top = blend(backdrop(bank), WHITE, 0.5);
    const low = blend(backdrop(bank), WHITE, 0.7);
    expect(contrast(BLACK, top)).toBeGreaterThan(4.5);
    const button = blend(low, WHITE, 0.72);
    expect(contrast([215, 0, 21], button)).toBeGreaterThan(4.5);
    const tabBar = blend(blend(backdrop(bank), WHITE, 0.75), WHITE, 0.32);
    expect(contrast(blend(tabBar, BLACK, 0.68), tabBar)).toBeGreaterThan(4.5);
  });

  it('keeps the bank’s own colour', () => {
    const [r, g, b] = backdrop({ color: '#0B2F7D', on: '#fff' });
    expect(b).toBeGreaterThan(g);
    expect(b).toBeGreaterThan(2 * r);
  });

  it('uses the text colour of a black card', () => {
    const [r, g, b] = backdrop({ color: '#101513', on: '#75EEA5' });
    expect(g).toBeGreaterThan(r);
    expect(g).toBeGreaterThan(b);
  });
});
