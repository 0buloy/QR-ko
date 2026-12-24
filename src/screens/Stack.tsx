import { useEffect, useRef, type CSSProperties } from 'react';
import { Logo } from '../components';
import { expiryState } from '../lib/expiry';
import { parseQrPh } from '../lib/qrph';
import { qrProvider, qrTitle, type SavedQr } from '../lib/store';

function Pass({ qr, current, onOpen }: { qr: SavedQr; current: boolean; onOpen: () => void }) {
  const provider = qrProvider(qr);
  const holder = qr.content && parseQrPh(qr.content)?.name;
  const expiry = expiryState(qr.expiresOn);
  return (
    <li>
      <button
        type="button"
        className="pass"
        aria-label={`Show ${qrTitle(qr)}`}
        aria-current={current}
        style={{ backgroundColor: provider.color, color: provider.on }}
        onClick={onOpen}
      >
        <Logo className="card-logo" />
        <span className="pass-name">{provider.name}</span>
        {qr.label && <span className="pass-detail">{qr.label}</span>}
        {holder && <span className="pass-holder">{holder}</span>}
        {(expiry.level === 'soon' || expiry.level === 'expired') && (
          <span className={`card-expiry card-expiry-${expiry.level}`}>
            {expiry.level === 'expired' ? 'Expired' : expiry.text}
          </span>
        )}
      </button>
    </li>
  );
}

interface Props {
  qrs: SavedQr[];
  current: SavedQr;
  onOpen: (index: number) => void;
}

/** Every card at once, each overlapping the one above, like Apple Wallet. */
export function Stack({ qrs, current, onOpen }: Props) {
  const list = useRef<HTMLUListElement>(null);

  // With many cards, start where the one you were looking at can be seen.
  useEffect(() => {
    list.current?.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest' });
  }, []);

  return (
    <ul ref={list} className="stack" style={{ '--count': qrs.length } as CSSProperties}>
      {qrs.map((qr, i) => (
        <Pass key={qr.id} qr={qr} current={qr === current} onOpen={() => onOpen(i)} />
      ))}
    </ul>
  );
}
