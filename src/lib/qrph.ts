/**
 * Reads the text inside a QR Ph / InstaPay QR.
 *
 * QR Ph follows the EMV merchant-presented format: a run of fields, each a
 * two-digit tag, a two-digit length and a value. Tags 26 to 51 hold nested
 * fields in the same format.
 */
export interface QrPhInfo {
  /** Marked for one-time use (tag 01 = 12) rather than reusable (11). */
  oneTime: boolean;
  /** Preset amount in pesos, as written in the QR. */
  amount?: string;
  /** Name shown to the payer. Usually partly masked by the bank. */
  name?: string;
  /** First eight characters of the receiving bank's BIC. */
  bankCode?: string;
  kind: 'person' | 'merchant';
}

type Fields = Map<string, string>;

function readFields(text: string): Fields | null {
  const fields: Fields = new Map();
  let i = 0;
  while (i < text.length) {
    const head = text.slice(i, i + 4);
    if (!/^\d{4}$/.test(head)) return null;
    const length = Number(head.slice(2));
    const value = text.slice(i + 4, i + 4 + length);
    if (value.length !== length) return null;
    fields.set(head.slice(0, 2), value);
    i += 4 + length;
  }
  return fields;
}

/** CRC-16/CCITT-FALSE, the checksum EMV QRs carry in their last field. */
export function crc16(bytes: Uint8Array): string {
  let crc = 0xffff;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function bytesToText(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    // Some banks write names such as "Peña" in a single-byte encoding.
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/** Returns null when the QR is not a valid Philippine payment QR. */
export function parseQrPh(bytes: Uint8Array): QrPhInfo | null {
  const checksum = bytesToText(bytes.slice(-4)).toUpperCase();
  if (crc16(bytes.slice(0, -4)) !== checksum) return null;

  // Field lengths may count characters or bytes, which differ for names with ñ.
  const fields =
    readFields(bytesToText(bytes)) ??
    readFields(new TextDecoder('windows-1252').decode(bytes));
  if (!fields || fields.get('00') !== '01' || fields.get('58') !== 'PH') return null;

  let kind: QrPhInfo['kind'] = 'merchant';
  let bankCode: string | undefined;
  for (let tag = 26; tag <= 51; tag++) {
    const nested = readFields(fields.get(String(tag)) ?? '');
    const network = nested?.get('00')?.toLowerCase();
    if (network === 'com.p2pqrpay' || network === 'ph.ppmi.p2m') {
      kind = network === 'com.p2pqrpay' ? 'person' : 'merchant';
      bankCode = nested?.get('01')?.slice(0, 8).toUpperCase();
      break;
    }
  }

  return {
    oneTime: fields.get('01') === '12',
    amount: fields.get('54'),
    name: fields.get('59')?.trim() || undefined,
    bankCode,
    kind,
  };
}
