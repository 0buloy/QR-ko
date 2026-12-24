import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonList,
  IonModal,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToolbar,
  useIonActionSheet,
} from '@ionic/react';
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type RefObject } from 'react';
import { Notice, Picture } from '../components';
import { decodeQr } from '../lib/decode';
import { PROVIDERS, RULE_TEXT, getProvider, providerByBankCode } from '../lib/providers';
import { parseQrPh } from '../lib/qrph';
import { saveQr, type SavedQr } from '../lib/store';

interface Props {
  /** The QR to change, "new" to add one, or null while the sheet is closed. */
  target: SavedQr | 'new' | null;
  presentingElement?: HTMLElement;
  onClose: () => void;
  onSaved: (id: string) => Promise<void>;
}

export function Editor({ target, presentingElement, onClose, onSaved }: Props) {
  const modal = useRef<HTMLIonModalElement>(null);
  /** Whether closing now would lose something. */
  const unsaved = useRef(false);
  const [ask] = useIonActionSheet();

  // Runs for Cancel, a swipe down and Android's Back button alike.
  const mayClose = async () => {
    if (!unsaved.current) return true;
    return new Promise<boolean>((resolve) => {
      void ask({
        header: target === 'new' ? 'Discard this QR?' : 'Discard your changes?',
        buttons: [
          { text: target === 'new' ? 'Discard QR' : 'Discard changes', role: 'destructive' },
          { text: 'Keep editing', role: 'cancel' },
        ],
        onDidDismiss: (e) => {
          const discard = e.detail.role === 'destructive';
          // Closing the sheet checks again, and should not ask twice.
          if (discard) unsaved.current = false;
          resolve(discard);
        },
      });
    });
  };

  return (
    <IonModal
      ref={modal}
      isOpen={target !== null}
      presentingElement={presentingElement}
      canDismiss={mayClose}
      onDidDismiss={onClose}
    >
      {target && (
        <Form
          existing={target === 'new' ? undefined : target}
          unsaved={unsaved}
          onClose={() => void modal.current?.dismiss()}
          onSaved={onSaved}
        />
      )}
    </IonModal>
  );
}

interface FormProps {
  existing?: SavedQr;
  unsaved: RefObject<boolean>;
  onClose: () => void;
  onSaved: (id: string) => Promise<void>;
}

function Form({ existing, unsaved, onClose, onSaved }: FormProps) {
  const [image, setImage] = useState<Blob | null>(existing?.image ?? null);
  const [content, setContent] = useState<Uint8Array | null>(existing?.content ?? null);
  const [providerId, setProviderId] = useState(existing?.providerId ?? '');
  const [otherName, setOtherName] = useState(existing?.otherName ?? '');
  const [label, setLabel] = useState(existing?.label ?? '');
  const [expiresOn, setExpiresOn] = useState(existing?.expiresOn ?? '');
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [bankNote, setBankNote] = useState('');

  const info = useMemo(() => (content ? parseQrPh(content) : null), [content]);
  const provider = getProvider(providerId);

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setReading(true);
    setError('');
    setBankNote('');
    try {
      // Android may allow a picked file to be read only once, so copy it into
      // memory first and use only the copy from here on.
      const copy = new Blob([await file.arrayBuffer()], { type: file.type });
      const found = await decodeQr(copy);
      setImage(copy);
      setContent(found);
      // An old expiry date belongs to the old picture.
      setExpiresOn('');
      const detected = providerByBankCode((found && parseQrPh(found))?.bankCode);
      if (detected && detected.id !== providerId) {
        setProviderId(detected.id);
        setBankNote(
          providerId
            ? `Changed to ${detected.name} to match this QR.`
            : `${detected.name} was read from the QR.`,
        );
      }
    } catch {
      setError('That file could not be opened as a picture. Choose a PNG or JPG saved on your phone.');
    } finally {
      setReading(false);
    }
  }

  const changed =
    image !== (existing?.image ?? null) ||
    providerId !== (existing?.providerId ?? '') ||
    otherName !== (existing?.otherName ?? '') ||
    label !== (existing?.label ?? '') ||
    expiresOn !== (existing?.expiresOn ?? '');
  useEffect(() => {
    unsaved.current = changed;
    return () => {
      unsaved.current = false;
    };
  }, [unsaved, changed]);

  const complete =
    image !== null && providerId !== '' && (providerId !== 'other' || otherName.trim() !== '');

  async function save() {
    if (!image || !complete) return;
    setSaving(true);
    setError('');
    const now = Date.now();
    const qr: SavedQr = {
      id: existing?.id ?? `${now.toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
      providerId,
      otherName: providerId === 'other' ? otherName.trim() : '',
      label: label.trim(),
      image,
      content,
      expiresOn,
      createdAt: existing?.createdAt ?? now,
      imageAt: existing && existing.image === image ? existing.imageAt : now,
    };
    try {
      await saveQr(qr);
    } catch (e) {
      const reason = e instanceof Error ? e.name : 'Unknown';
      setSaving(false);
      setError(
        reason === 'QuotaExceededError'
          ? 'This QR could not be saved because your phone is low on storage. Free up some space, then try again.'
          : `This QR could not be saved (${reason}). Choose the picture again, then save.`,
      );
      return;
    }
    unsaved.current = false;
    await onSaved(qr.id);
    onClose();
  }

  return (
    <>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonButton onClick={onClose}>Cancel</IonButton>
          </IonButtons>
          <IonTitle>{existing ? 'Change QR' : 'Add a QR'}</IonTitle>
          <IonButtons slot="end">
            <IonButton strong disabled={!complete || reading || saving} onClick={save}>
              Save
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      <IonContent>
        <label className="picker">
          <input
            type="file"
            accept="image/*"
            className="visually-hidden"
            disabled={reading}
            onChange={pick}
            // Lets the same file be picked twice in a row.
            onClick={(e) => (e.currentTarget.value = '')}
          />
          {image && <Picture image={image} alt="Your QR picture" />}
          <span className="picker-button">
            {reading && <IonSpinner aria-hidden="true" />}
            {reading ? 'Reading picture' : image ? 'Replace picture' : 'Choose a picture'}
          </span>
        </label>

        <div aria-live="polite" className="notices">
          {error && <Notice level="bad">{error}</Notice>}
          {image && !content && (
            <Notice level="warn">
              No QR could be read in this picture. Try a clearer or closer one. You can still save
              it, but test it before you rely on it.
            </Notice>
          )}
          {content && !info && (
            <Notice level="warn">
              This is a QR, but not a QR Ph payment code. Other banks’ apps may not be able to scan
              it.
            </Notice>
          )}
          {info?.amount && (
            <Notice level="warn">
              This QR asks for exactly ₱{info.amount}. To accept any amount, make one with the amount
              left blank.
            </Notice>
          )}
          {info?.oneTime && !info.amount && (
            <Notice level="warn">
              This QR is marked for one-time use, so it may stop working. Look for your permanent
              receive QR in the app.
            </Notice>
          )}
        </div>

        {image && (
          <>
            <IonList inset>
              <IonItem>
                <IonSelect
                  label="Bank"
                  placeholder="Choose one"
                  interface="modal"
                  interfaceOptions={{ header: 'Bank or e-wallet' }}
                  cancelText="Cancel"
                  value={providerId || undefined}
                  onIonChange={(e) => {
                    setProviderId(e.detail.value);
                    setBankNote('');
                  }}
                >
                  {PROVIDERS.map((p) => (
                    <IonSelectOption key={p.id} value={p.id}>
                      {p.name}
                    </IonSelectOption>
                  ))}
                  <IonSelectOption value="other">Other</IonSelectOption>
                </IonSelect>
              </IonItem>
              {providerId === 'other' && (
                <IonItem>
                  <IonInput
                    label="Bank name"
                    placeholder="Required"
                    maxlength={40}
                    value={otherName}
                    onIonInput={(e) => setOtherName(e.detail.value ?? '')}
                  />
                </IonItem>
              )}
              <IonItem>
                <IonInput
                  label="Label"
                  placeholder="Personal, Store, Savings"
                  maxlength={40}
                  value={label}
                  onIonInput={(e) => setLabel(e.detail.value ?? '')}
                />
              </IonItem>
              <IonItem>
                <IonInput
                  label="Expires on"
                  type="date"
                  value={expiresOn}
                  onIonInput={(e) => setExpiresOn(e.detail.value ?? '')}
                />
              </IonItem>
            </IonList>
            <IonNote className="footnote">
              {bankNote && `${bankNote} `}
              {providerId && providerId !== 'other'
                ? `${provider.name}: ${RULE_TEXT[provider.rule].toLowerCase()}. `
                : ''}
              Set an expiry date only if your app shows one.
            </IonNote>
          </>
        )}
      </IonContent>
    </>
  );
}
