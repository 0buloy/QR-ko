import { Capacitor, registerPlugin } from '@capacitor/core';

// Implemented in android/app/src/main/java/com/qrko/app/SaveImagePlugin.java.
const SaveImage = registerPlugin<{ save(options: { name: string; data: string }): Promise<void> }>(
  'SaveImage',
);

/** Saves a base64 PNG to the phone. Returns what to tell the user, or null if they cancelled. */
export async function saveImage(png: string, name: string): Promise<string | null> {
  if (Capacitor.isNativePlatform()) {
    await SaveImage.save({ name, data: png });
    return 'Saved to your gallery, in the QR ko album';
  }

  // On an iPhone the share sheet is the way to save to Photos.
  const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
  const file = new File([bytes], name, { type: 'image/png' });
  if (/iPhone|iPad/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch (e) {
      if (!(e instanceof Error && e.name === 'AbortError')) throw e;
    }
    return null;
  }

  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  return 'Saved to your downloads';
}
