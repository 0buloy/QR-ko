import { openDB, type DBSchema } from 'idb';
import { OTHER, getProvider, type Provider } from './providers';

export interface SavedQr {
  id: string;
  providerId: string;
  /** Used only when providerId is "other". */
  otherName: string;
  /** The owner's own name for this QR, such as "Personal" or "Store". */
  label: string;
  /** The picture exactly as it was uploaded. */
  image: Blob;
  /** The QR's content, or null when it could not be read from the picture. */
  content: Uint8Array | null;
  /** YYYY-MM-DD, or empty when there is no expiry date. */
  expiresOn: string;
  createdAt: number;
  /** When the picture was last replaced. */
  imageAt: number;
}

export function qrProvider(qr: Pick<SavedQr, 'providerId' | 'otherName'>): Provider {
  if (qr.providerId !== 'other') return getProvider(qr.providerId);
  return { ...OTHER, name: qr.otherName || OTHER.name };
}

/** For example "GCash (Personal)". */
export function qrTitle(qr: SavedQr): string {
  const { name } = qrProvider(qr);
  return qr.label ? `${name} (${qr.label})` : name;
}

/**
 * The picture is stored as plain bytes. A stored Blob can stay linked to the
 * file it came from and become unreadable later.
 */
type StoredQr = Omit<SavedQr, 'image'> & { image: { bytes: ArrayBuffer; type: string } | Blob };

interface Schema extends DBSchema {
  qrs: { key: string; value: StoredQr };
}

function fromStored(qr: StoredQr): SavedQr {
  const { image } = qr;
  // Version 1.0 stored Blobs.
  return { ...qr, image: image instanceof Blob ? image : new Blob([image.bytes], { type: image.type }) };
}

const db = openDB<Schema>('qr-ko', 1, {
  upgrade: (d) => void d.createObjectStore('qrs', { keyPath: 'id' }),
});

export async function listQrs(): Promise<SavedQr[]> {
  const all = await (await db).getAll('qrs');
  return all.map(fromStored).sort((a, b) => a.createdAt - b.createdAt);
}

export async function saveQr(qr: SavedQr): Promise<void> {
  const image = { bytes: await qr.image.arrayBuffer(), type: qr.image.type };
  await (await db).put('qrs', { ...qr, image });
  // Ask the browser not to clear the saved QRs when the phone is low on space.
  void navigator.storage?.persist?.();
}

export async function deleteQr(id: string): Promise<void> {
  await (await db).delete('qrs', id);
}
