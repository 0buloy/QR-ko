import {
  IonButton,
  IonButtons,
  IonCheckbox,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonModal,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { checkmark, downloadOutline } from 'ionicons/icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Mark, Notice } from '../components';
import { loadFonts, prepareQr, toPng, type Ctx, type QrArt } from '../lib/draw';
import { expiryState } from '../lib/expiry';
import { saveImage } from '../lib/saveImage';
import { MAX_ON_SIGN, PAPERS, drawSign, with300Dpi } from '../lib/sign';
import { qrProvider, qrTitle, type SavedQr } from '../lib/store';
import { HEIGHT, STYLES, WIDTH, pictureFileName } from '../lib/template';

interface Props {
  /** The QR in front when Download was tapped, or null while the sheet is closed. */
  target: SavedQr | null;
  qrs: SavedQr[];
  presentingElement?: HTMLElement;
  onClose: () => void;
}

export function Download({ target, qrs, presentingElement, onClose }: Props) {
  const [styleId, setStyleId] = useState(STYLES[0].id);
  return (
    <IonModal isOpen={target !== null} presentingElement={presentingElement} onDidDismiss={onClose}>
      {target && (
        <Sheet target={target} qrs={qrs} styleId={styleId} onStyle={setStyleId} onClose={onClose} />
      )}
    </IonModal>
  );
}

const DEFAULT_HEADING = 'Scan to pay';

/** The QR in front goes on the sign first, then others while there is room. */
function firstChoice(target: SavedQr, qrs: SavedQr[]): string[] {
  const usable = qrs.filter((qr) => qr !== target && expiryState(qr.expiresOn).level === 'none');
  return [target, ...usable].slice(0, MAX_ON_SIGN).map((qr) => qr.id);
}

interface SheetProps {
  target: SavedQr;
  qrs: SavedQr[];
  styleId: string;
  onStyle: (id: string) => void;
  onClose: () => void;
}

function Sheet({ target, qrs, styleId, onStyle, onClose }: SheetProps) {
  const [kind, setKind] = useState<'picture' | 'sign'>('picture');
  const [arts, setArts] = useState<QrArt[] | null>(null);
  const [chosen, setChosen] = useState(() => firstChoice(target, qrs));
  const [heading, setHeading] = useState(DEFAULT_HEADING);
  const [paperId, setPaperId] = useState(PAPERS[0].id);
  const [status, setStatus] = useState<'ready' | 'saving' | 'saved'>('ready');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let open = true;
    const letters = qrs.map((qr) => `${qrProvider(qr).name}${qr.label}`).join('');
    Promise.all([Promise.all(qrs.map(prepareQr)), loadFonts(letters)]).then(
      ([ready]) => open && setArts(ready),
      () => open && setError('The preview could not be made. Close this and try again.'),
    );
    return () => {
      open = false;
    };
  }, [qrs]);

  // Anything changed after saving is a new picture to save.
  useEffect(() => {
    setStatus('ready');
    setMessage('');
  }, [kind, styleId, chosen, heading, paperId]);

  const art = arts?.find((a) => a.id === target.id);
  const paper = PAPERS.find((p) => p.id === paperId)!;
  const style = STYLES.find((s) => s.id === styleId)!;
  const title = heading.trim() || DEFAULT_HEADING;
  const drawPaper = useCallback(
    (ctx: Ctx) => {
      const onSign = arts?.filter((a) => chosen.includes(a.id)) ?? [];
      drawSign(ctx, onSign, title, paper);
    },
    [arts, chosen, title, paper],
  );

  const used = kind === 'picture' ? [target] : qrs.filter((qr) => chosen.includes(qr.id));
  const expiring = used.flatMap((qr) => {
    const expiry = expiryState(qr.expiresOn);
    return expiry.level === 'none' ? [] : [{ qr, expiry }];
  });
  const canSave = arts !== null && used.length > 0 && status === 'ready';

  async function save() {
    if (!art || !canSave) return;
    setStatus('saving');
    setError('');
    // Let the button show its new state before the drawing keeps the phone busy.
    await new Promise((done) => setTimeout(done, 50));
    try {
      const png =
        kind === 'picture'
          ? toPng(WIDTH, HEIGHT, (ctx) => style.draw(ctx, art))
          : with300Dpi(toPng(paper.width, paper.height, drawPaper));
      const name = kind === 'picture' ? pictureFileName(art) : `QR-ko-sign-${paper.id}.png`;
      const saved = await saveImage(png, name);
      setStatus(saved ? 'saved' : 'ready');
      setMessage(saved ?? '');
    } catch (e) {
      setStatus('ready');
      setError(`This could not be saved. ${e instanceof Error ? e.message : ''}`.trim());
    }
  }

  return (
    <>
      <IonHeader>
        <IonToolbar>
          <IonTitle>Download</IonTitle>
          <IonButtons slot="end">
            <IonButton strong onClick={onClose}>
              Done
            </IonButton>
          </IonButtons>
        </IonToolbar>
        <IonToolbar>
          <IonSegment
            value={kind}
            onIonChange={(e) => setKind(e.detail.value as 'picture' | 'sign')}
            aria-label="What to download"
          >
            <IonSegmentButton value="picture">
              <IonLabel>Picture</IonLabel>
            </IonSegmentButton>
            <IonSegmentButton value="sign">
              <IonLabel>Counter sign</IonLabel>
            </IonSegmentButton>
          </IonSegment>
        </IonToolbar>
      </IonHeader>

      <IonContent>
        {kind === 'picture' ? (
          <>
            <Preview
              className="preview"
              label={`${qrTitle(target)} in the ${style.name} style`}
              width={WIDTH}
              height={HEIGHT}
              scale={0.6}
              art={art}
              draw={style.draw}
            />
            <div className="styles" role="radiogroup" aria-label="Style">
              {STYLES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={s.id === styleId}
                  onClick={() => onStyle(s.id)}
                >
                  <Preview width={WIDTH} height={HEIGHT} scale={0.2} art={art} draw={s.draw} />
                  {s.name}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <Preview
              className="preview paper"
              label={`Sign that says ${title}`}
              width={paper.width}
              height={paper.height}
              scale={0.27}
              art={art}
              draw={drawPaper}
            />
            <IonList inset>
              <IonItem>
                <IonInput
                  label="Heading"
                  placeholder={DEFAULT_HEADING}
                  maxlength={28}
                  value={heading}
                  onIonInput={(e) => setHeading(e.detail.value ?? '')}
                />
              </IonItem>
              <IonItem>
                <IonSelect
                  label="Paper"
                  interface="popover"
                  value={paperId}
                  onIonChange={(e) => setPaperId(e.detail.value)}
                >
                  {PAPERS.map((p) => (
                    <IonSelectOption key={p.id} value={p.id}>
                      {p.name}
                    </IonSelectOption>
                  ))}
                </IonSelect>
              </IonItem>
            </IonList>
            <h2 className="group-title">QRs on the sign</h2>
            <IonList inset>
              {qrs.map((qr) => {
                const on = chosen.includes(qr.id);
                return (
                  <IonItem key={qr.id}>
                    <span slot="start" className="row-mark">
                      <Mark provider={qrProvider(qr)} />
                    </span>
                    <IonCheckbox
                      checked={on}
                      disabled={!on && chosen.length >= MAX_ON_SIGN}
                      justify="space-between"
                      onIonChange={(e) =>
                        setChosen((was) =>
                          e.detail.checked ? [...was, qr.id] : was.filter((id) => id !== qr.id),
                        )
                      }
                    >
                      {qrTitle(qr)}
                    </IonCheckbox>
                  </IonItem>
                );
              })}
            </IonList>
            <IonNote className="footnote">
              {used.length === 0 ? 'Choose at least one QR.' : `Up to ${MAX_ON_SIGN} fit on one sign.`}{' '}
              Print it at 100% or “actual size”, and scan it once before you put it up.
            </IonNote>
          </>
        )}

        <div aria-live="polite" className="notices">
          {error && <Notice level="bad">{error}</Notice>}
          {expiring.map(({ qr, expiry }) => (
            <Notice key={qr.id} level="warn">
              {qrTitle(qr)}: {expiry.text}.{' '}
              {expiry.level === 'expired'
                ? 'This QR may no longer work.'
                : 'Copies you print or send may stop working after that too.'}
            </Notice>
          ))}
        </div>
      </IonContent>

      <IonFooter>
        <IonToolbar className="save-bar">
          <IonButton expand="block" disabled={!canSave} onClick={save}>
            {status === 'saving' && <IonSpinner slot="start" aria-hidden="true" />}
            {status !== 'saving' && (
              <IonIcon
                slot="start"
                icon={status === 'saved' ? checkmark : downloadOutline}
                aria-hidden="true"
              />
            )}
            {status === 'ready' ? 'Save picture' : status === 'saving' ? 'Saving' : 'Saved'}
          </IonButton>
          <p role="status" className="save-status">
            {message}
          </p>
        </IonToolbar>
      </IonFooter>
    </>
  );
}

interface PreviewProps {
  className?: string;
  /** Leave out for a preview that only decorates a labelled button. */
  label?: string;
  width: number;
  height: number;
  scale: number;
  art: QrArt | undefined;
  draw: (ctx: Ctx, art: QrArt) => void;
}

function Preview({ className, label, width, height, scale, art, draw }: PreviewProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx || !art) return;
    // Setting the size also clears the canvas.
    ctx.canvas.width = Math.round(width * scale);
    ctx.canvas.height = Math.round(height * scale);
    ctx.scale(scale, scale);
    draw(ctx, art);
  }, [width, height, scale, art, draw]);
  return (
    <canvas
      ref={canvas}
      className={className}
      style={{ aspectRatio: `${width} / ${height}` }}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    />
  );
}
