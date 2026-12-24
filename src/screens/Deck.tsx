import { memo, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { Swiper as SwiperDeck } from 'swiper';
import { EffectCards } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';
import 'swiper/css/effect-cards';
import { Logo, Picture, SharpQr } from '../components';
import { expiryState } from '../lib/expiry';
import { calm } from '../lib/motion';
import { parseQrPh } from '../lib/qrph';
import { qrProvider, qrTitle, type SavedQr } from '../lib/store';

/** One QR, laid out like a pass in Apple Wallet. */
const QrCard = memo(function QrCard({ qr, leaving }: { qr: SavedQr; leaving: boolean }) {
  const provider = qrProvider(qr);
  const info = useMemo(() => (qr.content ? parseQrPh(qr.content) : null), [qr.content]);
  const expiry = expiryState(qr.expiresOn);
  return (
    <article
      className={leaving ? 'card card-leaving' : 'card'}
      aria-label={qrTitle(qr)}
      style={{ backgroundColor: provider.color, color: provider.on }}
    >
      <Logo className="card-logo" />
      <h2>{provider.name}</h2>
      <p className="card-label">{qr.label || 'Scan to pay me'}</p>
      <div className="card-qr">
        {qr.content ? (
          <SharpQr content={qr.content} />
        ) : (
          <Picture image={qr.image} alt={`Your ${qrTitle(qr)} QR`} />
        )}
      </div>
      {(info?.name || info?.amount) && (
        <div className="card-foot">
          {info.name && <p className="card-name">{info.name}</p>}
          {info.amount && <p className="card-amount">₱{info.amount}</p>}
        </div>
      )}
      {expiry.level !== 'none' && (
        <p className={`card-expiry card-expiry-${expiry.level}`}>
          {expiry.level === 'expired' ? 'Expired. Get a new one, then tap Change.' : expiry.text}
        </p>
      )}
    </article>
  );
});

/** How many cards on each side of the front one are drawn. The rest are out of sight. */
const NEARBY = 3;

interface Props {
  qrs: SavedQr[];
  current: SavedQr;
  /** Id of the card being deleted, while it animates away. */
  leaving: string;
  deck: RefObject<SwiperDeck | null>;
  onMove: (index: number) => void;
  /** Where the deck is, such as 1.5 between the second and third cards, and how
      many milliseconds it will take to get there. */
  onSlide: (position: number, ms: number) => void;
  /** The cards move: with a finger on them, or on their way to a rest. */
  onMoving: (held: boolean) => void;
}

/** Overlapping cards you swipe through, one bank each. */
export const Deck = memo(function Deck({
  qrs,
  current,
  leaving,
  deck,
  onMove,
  onSlide,
  onMoving,
}: Props) {
  const index = qrs.indexOf(current);
  const holder = useRef<HTMLDivElement>(null);
  const duration = useRef(0);
  const [visible, setVisible] = useState(false);

  // Swiper loses the cards' positions if it measures them while they are hidden,
  // which happens at startup and on the other tab. So its own resize handling is
  // off, and it is told to measure only when the deck has a width.
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === 0) return;
      setVisible(true);
      deck.current?.update();
    });
    observer.observe(holder.current!);
    return () => observer.disconnect();
  }, [deck]);

  return (
    <div ref={holder} className="deck">
      {visible && (
        <Swiper
          modules={[EffectCards]}
          effect="cards"
          cardsEffect={{ perSlideOffset: 9, perSlideRotate: 3, rotate: !calm, slideShadows: false }}
          speed={calm ? 200 : 420}
          resizeObserver={false}
          updateOnWindowResize={false}
          initialSlide={index}
          onSwiper={(swiper) => (deck.current = swiper)}
          // During a drag, updating the rest of the screen waits until the finger lifts.
          onSlideChange={({ activeIndex, touchEventsData }) => {
            if (!touchEventsData.isMoved) onMove(activeIndex);
          }}
          onTouchEnd={({ activeIndex, touchEventsData }) => {
            onMove(activeIndex);
            if (touchEventsData.isMoved) onMoving(false);
          }}
          onSetTransition={(_, ms) => (duration.current = ms)}
          onSetTranslate={({ progress, slides }) =>
            onSlide((progress || 0) * (slides.length - 1), duration.current)
          }
          onSliderFirstMove={() => onMoving(true)}
          onTransitionStart={() => onMoving(false)}
          role="group"
          aria-label="Your QRs"
        >
          {qrs.map((qr, i) => (
            <SwiperSlide key={qr.id} aria-hidden={i !== index}>
              {Math.abs(i - index) <= NEARBY && <QrCard qr={qr} leaving={qr.id === leaving} />}
            </SwiperSlide>
          ))}
        </Swiper>
      )}
    </div>
  );
});
