import {
  IonActionSheet,
  IonAlert,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { add, createOutline, imageOutline, trashOutline } from 'ionicons/icons';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Mark, Picture, Screen, SharpQr, qrProvider, qrTitle } from '../components';
import { expiryState } from '../lib/expiry';
import { parseQrPh } from '../lib/qrph';
import { deleteQr, type SavedQr } from '../lib/store';
import { Editor } from './Editor';

/** One QR, laid out like the standee on a shop counter. */
function QrCard({ qr }: { qr: SavedQr }) {
  const provider = qrProvider(qr);
  const info = useMemo(() => (qr.content ? parseQrPh(qr.content) : null), [qr.content]);
  const expiry = expiryState(qr.expiresOn);
  return (
    <article
      className="card"
      data-id={qr.id}
      aria-label={qrTitle(qr)}
      style={{ background: provider.color, color: provider.on }}
    >
      <h2>{provider.name}</h2>
      <p className="card-label">{qr.label || 'Scan to pay me'}</p>
      <div className="card-qr">
        {qr.content ? (
          <SharpQr content={qr.content} />
        ) : (
          <Picture image={qr.image} alt={`Your ${qrTitle(qr)} QR`} />
        )}
      </div>
      {info?.name && <p className="card-name">{info.name}</p>}
      {info?.amount && <p className="card-amount">₱{info.amount}</p>}
      {expiry.level !== 'none' && (
        <p className={`card-expiry card-expiry-${expiry.level}`}>
          {expiry.level === 'expired' ? 'Expired. Get a new one, then tap Change.' : expiry.text}
        </p>
      )}
    </article>
  );
}

/** Index of the card nearest the middle of the swipe track. */
function centredCard(track: HTMLElement): number {
  const middle = track.scrollLeft + track.clientWidth / 2;
  let best = 0;
  let distance = Infinity;
  Array.from(track.children).forEach((child, i) => {
    const card = child as HTMLElement;
    const gap = Math.abs(card.offsetLeft + card.offsetWidth / 2 - middle);
    if (gap < distance) [best, distance] = [i, gap];
  });
  return best;
}

function scrollToMiddle(track: HTMLElement | null, index: number, behavior: ScrollBehavior) {
  const item = track?.children[index] as HTMLElement | undefined;
  if (!track || !item) return;
  track.scrollTo({ left: item.offsetLeft - (track.clientWidth - item.offsetWidth) / 2, behavior });
}

interface Props {
  qrs: SavedQr[];
  reload: () => Promise<void>;
}

export function Home({ qrs, reload }: Props) {
  const page = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const tiles = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [editing, setEditing] = useState<SavedQr | 'new' | null>(null);
  const [viewing, setViewing] = useState<SavedQr | null>(null);
  const [deleting, setDeleting] = useState<SavedQr | null>(null);
  const [error, setError] = useState('');
  /** A card to jump to once it is on screen, after adding it. */
  const [target, setTarget] = useState('');

  const current = qrs[Math.min(index, qrs.length - 1)] as SavedQr | undefined;

  const onScroll = useCallback(() => {
    if (track.current) setIndex(centredCard(track.current));
  }, []);

  useLayoutEffect(() => {
    const at = qrs.findIndex((q) => q.id === target);
    if (at >= 0) {
      scrollToMiddle(track.current, at, 'instant');
      setTarget('');
    }
    onScroll();
  }, [qrs, target, onScroll]);

  // Keep the current bank's tile in view when there are many.
  useEffect(() => scrollToMiddle(tiles.current, index, 'smooth'), [index]);

  async function remove(qr: SavedQr) {
    try {
      await deleteQr(qr.id);
      await reload();
    } catch {
      setError('This QR could not be deleted. Try again.');
    }
  }

  return (
    <>
      <div ref={page} className="page-holder">
        <Screen
          title="QR ko"
          action={
            <IonButton onClick={() => setEditing('new')} aria-label="Add a QR">
              <IonIcon slot="icon-only" icon={add} aria-hidden="true" />
            </IonButton>
          }
        >
          {!current ? (
            <section className="empty">
              <h2>Add your first QR</h2>
              <ol>
                <li>Open your bank or e-wallet app and go to its receive-money QR.</li>
                <li>Save the QR to your phone, or take a screenshot. Leave the amount blank.</li>
                <li>Come back here and add the picture.</li>
              </ol>
              <IonButton expand="block" onClick={() => setEditing('new')}>
                Add a QR
              </IonButton>
            </section>
          ) : (
            <>
              <div ref={track} className="cards" onScroll={onScroll} role="group" aria-label="Your QRs">
                {qrs.map((qr) => (
                  <QrCard key={qr.id} qr={qr} />
                ))}
              </div>

              {qrs.length > 1 && (
                <div ref={tiles} className="tiles" role="group" aria-label="Go to a QR">
                  {qrs.map((qr, i) => (
                    <button
                      key={qr.id}
                      type="button"
                      className="tile"
                      aria-label={qrTitle(qr)}
                      aria-current={qr === current}
                      onClick={() => scrollToMiddle(track.current, i, 'smooth')}
                    >
                      <Mark provider={qrProvider(qr)} />
                    </button>
                  ))}
                </div>
              )}

              <div className="actions">
                <button type="button" onClick={() => setEditing(current)}>
                  <IonIcon icon={createOutline} aria-hidden="true" />
                  Change
                </button>
                <button type="button" onClick={() => setViewing(current)}>
                  <IonIcon icon={imageOutline} aria-hidden="true" />
                  Original
                </button>
                <button type="button" className="danger" onClick={() => setDeleting(current)}>
                  <IonIcon icon={trashOutline} aria-hidden="true" />
                  Delete
                </button>
              </div>
            </>
          )}
        </Screen>
      </div>

      <Editor
        target={editing}
        presentingElement={page.current ?? undefined}
        onClose={() => setEditing(null)}
        onSaved={async (id) => {
          setTarget(id);
          await reload();
        }}
      />

      <IonModal
        isOpen={viewing !== null}
        presentingElement={page.current ?? undefined}
        onDidDismiss={() => setViewing(null)}
      >
        <IonHeader>
          <IonToolbar>
            <IonTitle>Original picture</IonTitle>
            <IonButtons slot="end">
              <IonButton strong onClick={() => setViewing(null)}>
                Done
              </IonButton>
            </IonButtons>
          </IonToolbar>
        </IonHeader>
        <IonContent className="original">
          {viewing && <Picture image={viewing.image} alt={`Uploaded picture of ${qrTitle(viewing)}`} />}
        </IonContent>
      </IonModal>

      <IonActionSheet
        isOpen={deleting !== null}
        header={deleting ? `Delete ${qrTitle(deleting)}?` : ''}
        subHeader="This removes it from QR ko only. Your bank account is not affected."
        buttons={[
          {
            text: 'Delete QR',
            role: 'destructive',
            handler: () => {
              if (deleting) void remove(deleting);
            },
          },
          { text: 'Cancel', role: 'cancel' },
        ]}
        onDidDismiss={() => setDeleting(null)}
      />

      <IonAlert
        isOpen={error !== ''}
        header="Something went wrong"
        message={error}
        buttons={['OK']}
        onDidDismiss={() => setError('')}
      />
    </>
  );
}
