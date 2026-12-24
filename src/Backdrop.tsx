import { memo, useImperativeHandle, useRef, type Ref } from 'react';
import { backdrop } from './lib/backdrop';
import { qrProvider, type SavedQr } from './lib/store';

export interface Painter {
  /** Shows the colour for a place in the deck, such as 1.5 between the second and
      third cards, taking some milliseconds to get there. */
  paint(position: number, ms: number): void;
}

/**
 * The home screen's colour, behind everything on it. Each card has a layer in its
 * bank's colour, faded in over the one before. Only their opacity changes during a
 * swipe or when the light changes, which a phone can do without drawing anything again.
 */
export const Backdrop = memo(function Backdrop({
  qrs,
  ref,
}: {
  qrs: SavedQr[];
  ref: Ref<Painter>;
}) {
  const holder = useRef<HTMLDivElement>(null);

  useImperativeHandle(ref, () => ({
    paint(position, ms) {
      holder.current!.querySelectorAll('i').forEach(({ style }, i) => {
        const opacity = String(Math.min(Math.max(position - i + 1, 0), 1));
        const duration = `${ms}ms`;
        if (style.transitionDuration !== duration) style.transitionDuration = duration;
        if (style.opacity !== opacity) style.opacity = opacity;
      });
    },
  }));

  return (
    <div ref={holder} className="backdrop" aria-hidden="true">
      {qrs.map((qr) => (
        <i key={qr.id} style={{ backgroundColor: `rgb(${backdrop(qrProvider(qr)).join(' ')})` }} />
      ))}
      <div className="backdrop-shade shade-light" />
      <div className="backdrop-shade shade-dark" />
    </div>
  );
});
