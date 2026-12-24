import jsQR from 'jsqr';

/** Longest side, in pixels, to try reading at. Phone photos read best scaled down. */
const SIZES = [1200, 700, 2000, 400];
const MARGIN = 24;

/**
 * Finds the QR in a picture and returns its raw content, or null if none can be
 * read. Throws if the file is not a picture.
 */
export async function decodeQr(file: Blob): Promise<Uint8Array | null> {
  const bitmap = await createImageBitmap(file);
  try {
    const longest = Math.max(bitmap.width, bitmap.height);
    const scales = new Set(SIZES.map((size) => Math.min(1, size / longest)));
    for (const scale of scales) {
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width + MARGIN * 2;
      canvas.height = height + MARGIN * 2;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      // White backing and margin, for transparent or tightly cropped pictures.
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, MARGIN, MARGIN, width, height);
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const found = jsQR(data, canvas.width, canvas.height);
      if (found && found.binaryData.length > 0) return Uint8Array.from(found.binaryData);
    }
    return null;
  } finally {
    bitmap.close();
  }
}
