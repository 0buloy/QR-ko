/** The phone's Reduce Motion setting. */
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* These animate elements directly. Browsers' own view transitions would be less
   code, but Chromium 113 freezes the screen on this one, and phones run many
   versions. */

const TIMING: KeyframeAnimationOptions = {
  duration: 420,
  easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
};

/** Moves a card from where another one was, growing or shrinking to its own size. */
export function moveFrom(card: Element, from: DOMRect) {
  const to = card.getBoundingClientRect();
  const cut = Math.max(0, to.height - from.height);
  card.animate(
    [
      {
        transform: `translateY(${from.top - to.top}px)`,
        clipPath: `inset(0 0 ${cut}px round 1.75rem)`,
      },
      { transform: 'none', clipPath: 'inset(0 0 0 round 1.75rem)' },
    ],
    TIMING,
  );
}

/** Slides cards up from below the screen. */
export function slideIn(cards: Iterable<Element>) {
  // Measured together first, because measuring after a change is slow.
  const starts = Array.from(cards, (card) => ({
    card,
    below: innerHeight - card.getBoundingClientRect().top,
  }));
  for (const { card, below } of starts) {
    card.animate([{ transform: `translateY(${below}px)` }, { transform: 'none' }], TIMING);
  }
}

/**
 * Leaves a copy of something on screen after the original has gone. It also blocks
 * taps, so a double tap can't press what appears underneath.
 */
export function copyOnTop(original: HTMLElement, holder: HTMLElement) {
  const { top, left, width, height } = original.getBoundingClientRect();
  const copy = original.cloneNode(true) as HTMLElement;
  Object.assign(copy.style, {
    position: 'absolute',
    top: `${top}px`,
    left: `${left}px`,
    width: `${width}px`,
    height: `${height}px`,
    margin: 0,
    animation: 'none',
  });
  const layer = document.createElement('div');
  layer.className = 'leaving-layer';
  layer.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  layer.append(copy);
  holder.append(layer);

  /** Animates the copy away and then removes it. */
  return {
    copy,
    leave(keyframes: Keyframe[], duration = 420) {
      const done = () => layer.remove();
      copy
        .animate(keyframes, { duration, easing: 'ease-in', fill: 'forwards' })
        .finished.then(done, done);
    },
  };
}
