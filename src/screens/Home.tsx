import { Mark, qrProvider } from '../components';
import { expiryState } from '../lib/expiry';
import type { SavedQr } from '../lib/store';

function Row({ qr }: { qr: SavedQr }) {
  const provider = qrProvider(qr);
  const expiry = expiryState(qr.expiresOn);
  return (
    <li>
      <a className="row" href={`#/qr/${qr.id}`}>
        <Mark provider={provider} />
        <span className="row-text">
          <strong>{provider.name}</strong>
          {qr.label && <span>{qr.label}</span>}
        </span>
        {(expiry.level === 'soon' || expiry.level === 'expired') && (
          <span className={`tag tag-${expiry.level}`}>{expiry.text}</span>
        )}
      </a>
    </li>
  );
}

export function Home({ qrs }: { qrs: SavedQr[] }) {
  return (
    <main className="screen home">
      <header className="home-head">
        <h1>QR ko</h1>
        <a className="text-link" href="#/banks">
          Do QRs expire?
        </a>
      </header>

      {qrs.length === 0 ? (
        <section className="empty">
          <h2>Add your first QR</h2>
          <ol>
            <li>Open your bank or e-wallet app and go to its receive-money QR.</li>
            <li>Save the QR to your phone, or take a screenshot. Leave the amount blank.</li>
            <li>Come back here and add the picture.</li>
          </ol>
        </section>
      ) : (
        <ul className="rows">
          {qrs.map((qr) => (
            <Row key={qr.id} qr={qr} />
          ))}
        </ul>
      )}

      <div className="dock">
        <a className="button button-main" href="#/add">
          Add a QR
        </a>
      </div>
    </main>
  );
}
