import {
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonPage,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { alertCircle } from 'ionicons/icons';
import QRCode from 'qrcode';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { OTHER, getProvider, type Provider } from './lib/providers';
import type { SavedQr } from './lib/store';

export function qrProvider(qr: Pick<SavedQr, 'providerId' | 'otherName'>): Provider {
  if (qr.providerId !== 'other') return getProvider(qr.providerId);
  return { ...OTHER, name: qr.otherName || OTHER.name };
}

/** For example "GCash (Personal)". */
export function qrTitle(qr: SavedQr): string {
  const { name } = qrProvider(qr);
  return qr.label ? `${name} (${qr.label})` : name;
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

/** An iOS screen: a bar with the title, which shows large until you scroll. */
export function Screen({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <IonPage>
      <IonHeader translucent>
        <IonToolbar>
          <IonTitle>{title}</IonTitle>
          {action && <IonButtons slot="end">{action}</IonButtons>}
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <IonHeader collapse="condense">
          <IonToolbar>
            <IonTitle size="large">{title}</IonTitle>
          </IonToolbar>
        </IonHeader>
        {children}
      </IonContent>
    </IonPage>
  );
}

export function Notice({ level, children }: { level: 'warn' | 'bad'; children: ReactNode }) {
  return (
    <p className={`notice notice-${level}`} role={level === 'bad' ? 'alert' : undefined}>
      <IonIcon icon={alertCircle} aria-hidden="true" />
      <span>{children}</span>
    </p>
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
