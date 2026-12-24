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
  chevronBack,
  createOutline,
  downloadOutline,
  imageOutline,
  trashOutline,
} from 'ionicons/icons';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Swiper as SwiperDeck } from 'swiper';
import { Logo, Mark, Picture, Screen } from '../components';
import { backdrop, blend } from '../lib/backdrop';
import { calm, copyOnTop, moveFrom, slideIn } from '../lib/motion';
import { deleteQr, qrProvider, qrTitle, type SavedQr } from '../lib/store';
import { Deck } from './Deck';
import { Download } from './Download';
import { Editor } from './Editor';
import { Stack } from './Stack';

/** How long a deleted card takes to fly off. Matches .card-leaving in styles.css. */
const LEAVE_MS = 260;

type BackEvent = CustomEvent<{
  register: (priority: number, run: (next: () => void) => void) => void;
}>;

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
  const [wantsAll, setWantsAll] = useState(false);

  const current = qrs[Math.min(index, qrs.length - 1)] as SavedQr | undefined;
  const all = wantsAll && qrs.length > 1;

  /** Colours the screen for where the deck is, blending between two cards. */
  const paint = useCallback(
    (position: number, ms: number) => {
      if (qrs.length === 0) return;
      const at = Math.min(Math.max(position, 0), qrs.length - 1);
      const [from, to] = [Math.floor(at), Math.ceil(at)].map((i) => backdrop(qrProvider(qrs[i])));
      // Set on the tabs so that the tab bar takes the colour too.
      const { style } = page.current!.closest('ion-tabs')!;
      style.setProperty('--backdrop', `rgb(${blend(from, to, at % 1).join(' ')})`);
      style.setProperty('--backdrop-time', `${ms}ms`);
    },
    [qrs],
  );

  useLayoutEffect(() => paint(deck.current?.activeIndex ?? 0, 300), [paint]);

  /** Switches between the stack of all cards and one card at a time. */
  async function show(everything: boolean, card = index) {
    const holder = page.current;
    const scroller = await holder?.querySelector('ion-content')?.getScrollElement();
    if (!holder || !scroller) return;
    const change = () => {
      scroller.scrollTop = 0;
      flushSync(() => {
        setWantsAll(everything);
        deck.current?.slideTo(card, 0);
      });
    };
    const find = (selector: string) => holder.querySelector<HTMLElement>(selector);
    const front = '.swiper-slide-active .card';
    const pass = `.stack li:nth-child(${card + 1}) .pass`;
    const old = find(everything ? front : pass);
    if (calm || !old) return change();

    const from = old.getBoundingClientRect();
    if (everything) {
      const last = copyOnTop(old, holder);
      change();
      const own = find(pass)!;
      const shift = own.getBoundingClientRect().top - from.top;
      last.leave([{}, { opacity: 0, transform: `translateY(${shift}px)` }], 220);
      moveFrom(own, from);
      slideIn(holder.querySelectorAll(`.stack li:not(:nth-child(${card + 1})) .pass`));
    } else {
      // The tapped card grows while the others drop out of the way.
      const others = copyOnTop(find('.stack')!, holder);
      others.copy.querySelectorAll<HTMLElement>('.pass')[card].style.visibility = 'hidden';
      change();
      others.leave([{}, { transform: 'translateY(100vh)' }]);
      moveFrom(find(front)!, from);
    }
  }

  // Android's Back button leaves the stack for the deck.
  useEffect(() => {
    if (!all) return;
    const back = (event: Event) =>
      (event as BackEvent).detail.register(10, (next) => {
        // offsetParent is null while the Banks tab is open.
        if (page.current?.offsetParent) void show(false);
        else next();
      });
    document.addEventListener('ionBackButton', back);
    return () => document.removeEventListener('ionBackButton', back);
  });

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
          title={all ? 'All cards' : 'QR ko'}
          className={current && 'coloured'}
          back={
            qrs.length > 1 &&
            !all && (
              <IonButton onClick={() => void show(true)}>
                <IonIcon slot="start" icon={chevronBack} aria-hidden="true" />
                All cards
              </IonButton>
            )
          }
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
              {all && <Stack qrs={qrs} current={current} onOpen={(i) => void show(false, i)} />}

              {/* Stays in place under the stack, because Swiper can't measure it otherwise. */}
              <div className={all ? 'one one-covered' : 'one'}>
                <Deck
                  qrs={qrs}
                  current={current}
                  leaving={leaving}
                  deck={deck}
                  onMove={setIndex}
                  onSlide={paint}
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
          setWantsAll(false);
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
          {viewing && (
            <Picture image={viewing.image} alt={`Uploaded picture of ${qrTitle(viewing)}`} />
          )}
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
