import QRCode from 'qrcode';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { OTHER, getProvider, type Provider } from './lib/providers';
import { goBack } from './lib/router';
import type { SavedQr } from './lib/store';

export function qrProvider(qr: Pick<SavedQr, 'providerId' | 'otherName'>): Provider {
  if (qr.providerId !== 'other') return getProvider(qr.providerId);
  return { ...OTHER, name: qr.otherName || OTHER.name };
}

export function Mark({ provider }: { provider: Provider }) {
  return (
    <span
      className="mark"
      data-long={provider.mark.length > 3 || undefined}
      style={{ background: provider.color, color: provider.on }}
      aria-hidden="true"
    >
      {provider.mark}
    </span>
  );
}

export function TopBar({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="topbar">
      <button type="button" className="icon-button" onClick={() => goBack()} aria-label="Back">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </button>
      <h1>{title}</h1>
      {children}
    </header>
  );
}

/** Redraws a QR from its exact content, so it stays sharp at any size. */
export function SharpQr({ content }: { content: Uint8Array }) {
  const { size, path } = useMemo(() => {
    const { modules } = QRCode.create([{ data: content, mode: 'byte' }], {
      errorCorrectionLevel: 'M',
    });
    let d = '';
    for (let y = 0; y < modules.size; y++) {
      for (let x = 0; x < modules.size; x++) {
        if (modules.get(y, x)) d += `M${x} ${y}h1v1h-1z`;
      }
    }
    return { size: modules.size, path: d };
  }, [content]);

  return (
    <svg
      className="sharp-qr"
      viewBox={`-4 -4 ${size + 8} ${size + 8}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label="QR code"
    >
      <rect x="-4" y="-4" width={size + 8} height={size + 8} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}

export function Picture({ image, alt }: { image: Blob; alt: string }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const next = URL.createObjectURL(image);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [image]);
  return url ? <img className="picture" src={url} alt={alt} /> : null;
}
