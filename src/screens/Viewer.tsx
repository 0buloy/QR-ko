import { useMemo, useRef, useState } from 'react';
import { Picture, SharpQr, TopBar, qrProvider } from '../components';
import { expiryState, formatDate } from '../lib/expiry';
import { parseQrPh } from '../lib/qrph';
import { goBack } from '../lib/router';
import { deleteQr, type SavedQr } from '../lib/store';

export function Viewer({ qr, onChanged }: { qr: SavedQr; onChanged: () => Promise<void> }) {
  const provider = qrProvider(qr);
  const info = useMemo(() => (qr.content ? parseQrPh(qr.content) : null), [qr.content]);
  const expiry = expiryState(qr.expiresOn);
  const [showPicture, setShowPicture] = useState(!qr.content);
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const fullName = qr.label ? `${provider.name} (${qr.label})` : provider.name;

  async function remove() {
    try {
      await deleteQr(qr.id);
    } catch {
      dialog.current?.close();
      setError('This QR could not be deleted. Try again.');
      return;
    }
    goBack();
    await onChanged();
  }

  return (
    <main className="screen viewer">
      <TopBar title="Scan to pay me" />

      {expiry.level === 'expired' && (
        <p className="notice notice-bad">
          This QR passed the expiry date you set. Get a new one from {provider.name}, then tap
          Change.
        </p>
      )}

      <section className="standee" style={{ background: provider.color, color: provider.on }}>
        <h2>{provider.name}</h2>
        {qr.label && <p>{qr.label}</p>}
        <div className="standee-qr">
          {showPicture || !qr.content ? (
            <Picture image={qr.image} alt={`Uploaded picture of your ${fullName} QR`} />
          ) : (
            <SharpQr content={qr.content} />
          )}
        </div>
        {info?.name && <p className="standee-name">{info.name}</p>}
        {info?.amount && <p className="standee-amount">₱{info.amount}</p>}
      </section>

      {qr.content && (
        <button type="button" className="text-link" onClick={() => setShowPicture(!showPicture)}>
          {showPicture ? 'Show large QR' : 'Show original picture'}
        </button>
      )}

      <p className="viewer-meta">
        Picture added {formatDate(new Date(qr.imageAt))}
        {expiry.level !== 'none' && ` · ${expiry.text}`}
      </p>
      {error && (
        <p className="notice notice-bad" role="alert">
          {error}
        </p>
      )}

      <div className="dock dock-split">
        <button
          type="button"
          className="button button-danger"
          onClick={() => dialog.current?.showModal()}
        >
          Delete
        </button>
        <a className="button button-main" href={`#/qr/${qr.id}/change`}>
          Change
        </a>
      </div>

      <dialog ref={dialog} aria-labelledby="delete-title">
        <h2 id="delete-title">Delete {fullName}?</h2>
        <p>
          This removes it from QR ko only. Your {provider.name} account is not affected, and you can
          add the QR again later.
        </p>
        <div className="dialog-actions">
          <button type="button" className="button" onClick={() => dialog.current?.close()}>
            Keep
          </button>
          <button type="button" className="button button-danger-solid" onClick={remove}>
            Delete
          </button>
        </div>
      </dialog>
    </main>
  );
}
