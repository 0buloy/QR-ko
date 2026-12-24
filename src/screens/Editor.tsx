import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Picture, TopBar } from '../components';
import { decodeQr } from '../lib/decode';
import { GROUPS, PROVIDERS, RULE_TEXT, getProvider, providerByBankCode } from '../lib/providers';
import { parseQrPh } from '../lib/qrph';
import { goBack, replacePath } from '../lib/router';
import { saveQr, type SavedQr } from '../lib/store';

interface Props {
  existing?: SavedQr;
  onChanged: () => Promise<void>;
}

export function Editor({ existing, onChanged }: Props) {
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

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!image) return;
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
    await onChanged();
    if (existing) goBack();
    else replacePath(`/qr/${qr.id}`);
  }

  return (
    <main className="screen">
      <TopBar title={existing ? 'Change QR' : 'Add a QR'} />

      <form className="form" onSubmit={save}>
        <label className={image ? 'picker picker-filled' : 'picker'}>
          <input
            type="file"
            accept="image/*"
            onChange={pick}
            // Lets the same file be picked twice in a row.
            onClick={(e) => (e.currentTarget.value = '')}
            disabled={reading}
            className="visually-hidden"
          />
          {image && <Picture image={image} alt="Your QR picture" />}
          <span className="button">
            {reading ? 'Reading picture…' : image ? 'Replace picture' : 'Choose a picture'}
          </span>
        </label>

        <div aria-live="polite" className="notices">
          {image && !content && (
            <p className="notice notice-warn">
              No QR could be read in this picture. Try a clearer or closer one. You can still save
              it, but test it before you rely on it.
            </p>
          )}
          {content && !info && (
            <p className="notice notice-warn">
              This is a QR, but not a QR Ph payment code. Other banks’ apps may not be able to scan
              it.
            </p>
          )}
          {info?.amount && (
            <p className="notice notice-warn">
              This QR asks for exactly ₱{info.amount}. To accept any amount, make one with the amount
              left blank.
            </p>
          )}
          {info?.oneTime && !info.amount && (
            <p className="notice notice-warn">
              This QR is marked for one-time use, so it may stop working. Look for your permanent
              receive QR in the app.
            </p>
          )}
        </div>
        {error && (
          <p className="notice notice-bad" role="alert">
            {error}
          </p>
        )}

        {image && (
          <>
            <div className="field">
              <label htmlFor="provider">Bank or e-wallet</label>
              <select
                id="provider"
                required
                value={providerId}
                onChange={(e) => {
                  setProviderId(e.target.value);
                  setBankNote('');
                }}
              >
                <option value="" disabled>
                  Choose one
                </option>
                {GROUPS.map((group) => (
                  <optgroup key={group} label={group}>
                    {PROVIDERS.filter((p) => p.group === group).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
                <option value="other">Other</option>
              </select>
              {bankNote && <p className="hint">{bankNote}</p>}
            </div>

            {providerId === 'other' && (
              <div className="field">
                <label htmlFor="other-name">Its name</label>
                <input
                  id="other-name"
                  required
                  maxLength={40}
                  value={otherName}
                  onChange={(e) => setOtherName(e.target.value)}
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="label">
                Your name for it <span className="optional">optional</span>
              </label>
              <input
                id="label"
                maxLength={40}
                placeholder="Personal, Store, Savings"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="expires">
                Expires on <span className="optional">optional</span>
              </label>
              <input
                id="expires"
                type="date"
                value={expiresOn}
                onChange={(e) => setExpiresOn(e.target.value)}
              />
              <p className="hint">
                {providerId && providerId !== 'other'
                  ? `${provider.name}: ${RULE_TEXT[provider.rule].toLowerCase()}. `
                  : ''}
                Fill this in only if your app shows a date.
              </p>
            </div>

            <div className="dock">
              <button type="submit" className="button button-main" disabled={reading || saving}>
                {existing ? 'Save changes' : 'Save QR'}
              </button>
            </div>
          </>
        )}
      </form>
    </main>
  );
}
