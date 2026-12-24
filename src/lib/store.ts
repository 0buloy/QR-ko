import { openDB, type DBSchema } from 'idb';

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

interface Schema extends DBSchema {
  qrs: { key: string; value: SavedQr };
}

const db = openDB<Schema>('qr-ko', 1, {
  upgrade: (d) => void d.createObjectStore('qrs', { keyPath: 'id' }),
});

export async function listQrs(): Promise<SavedQr[]> {
  const all = await (await db).getAll('qrs');
  return all.sort((a, b) => a.createdAt - b.createdAt);
}

export async function saveQr(qr: SavedQr): Promise<void> {
  await (await db).put('qrs', qr);
  // Ask the browser not to clear the saved QRs when the phone is low on space.
  void navigator.storage?.persist?.();
}

export async function deleteQr(id: string): Promise<void> {
  await (await db).delete('qrs', id);
}
