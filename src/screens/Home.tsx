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
import {
  add,
  createOutline,
  downloadOutline,
  imageOutline,
  trashOutline,
} from 'ionicons/icons';
import { useEffect, useRef, useState } from 'react';
import type { Swiper as SwiperDeck } from 'swiper';
import { Logo, Mark, Picture, Screen } from '../components';
import { deleteQr, qrProvider, qrTitle, type SavedQr } from '../lib/store';
import { Deck } from './Deck';
import { Download } from './Download';
import { Editor } from './Editor';

/** How long a deleted card takes to fly off. Matches .card-leaving in styles.css. */
const LEAVE_MS = 260;

interface Props {
  qrs: SavedQr[];
  reload: () => Promise<void>;
}

export function Home({ qrs, reload }: Props) {
  const page = useRef<HTMLDivElement>(null);
  const deck = useRef<SwiperDeck | null>(null);
  const tiles = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [editing, setEditing] = useState<SavedQr | 'new' | null>(null);
  const [viewing, setViewing] = useState<SavedQr | null>(null);
  const [deleting, setDeleting] = useState<SavedQr | null>(null);
  const [error, setError] = useState('');
  const [leaving, setLeaving] = useState('');
  const [downloading, setDownloading] = useState<SavedQr | null>(null);
  /** A card to move to once it is in the deck, after adding it. */
  const [target, setTarget] = useState('');

  const current = qrs[Math.min(index, qrs.length - 1)] as SavedQr | undefined;

  useEffect(() => {
    const swiper = deck.current;
    if (!swiper || swiper.destroyed) return;
    swiper.update();
    const at = qrs.findIndex((q) => q.id === target);
    if (at >= 0) {
      swiper.slideTo(at);
      setTarget('');
    }
    setIndex(swiper.activeIndex);
  }, [qrs, target]);

  // Keep the current bank's tile in view when there are many.
  useEffect(() => {
    const row = tiles.current;
    const tile = row?.children[index] as HTMLElement | undefined;
    if (!row || !tile) return;
    row.scrollTo({
      left: tile.offsetLeft - (row.clientWidth - tile.offsetWidth) / 2,
      behavior: 'smooth',
    });
  }, [index, qrs.length]);

  async function remove(qr: SavedQr) {
    setLeaving(qr.id);
    try {
      await new Promise((done) => setTimeout(done, LEAVE_MS));
      await deleteQr(qr.id);
      await reload();
    } catch {
      setError('This QR could not be deleted. Try again.');
    } finally {
      setLeaving('');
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
              <div className="empty-art" aria-hidden="true">
                <span />
                <span />
                <span>
                  <Logo />
                </span>
              </div>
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
              <Deck
                qrs={qrs}
                current={current}
                leaving={leaving}
                deck={deck}
                onMove={setIndex}
              />

              {qrs.length > 1 && (
                <div ref={tiles} className="tiles" role="group" aria-label="Go to a QR">
                  {qrs.map((qr, i) => (
                    <button
                      key={qr.id}
                      type="button"
                      className="tile"
                      aria-label={qrTitle(qr)}
                      aria-current={qr === current}
                      onClick={() => deck.current?.slideTo(i)}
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
                <button type="button" onClick={() => setDownloading(current)}>
                  <IonIcon icon={downloadOutline} aria-hidden="true" />
                  Download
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

      <Download
        target={downloading}
        qrs={qrs}
        presentingElement={page.current ?? undefined}
        onClose={() => setDownloading(null)}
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
