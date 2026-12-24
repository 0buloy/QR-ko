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
import { memo, useEffect, useMemo, useState, type ReactNode } from 'react';
import { MARK_PATH, MARK_SIZE } from './lib/brand';
import type { Provider } from './lib/providers';

/** QR ko's own mark, in the current text colour. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${MARK_SIZE} ${MARK_SIZE}`} aria-hidden="true">
      <path d={MARK_PATH} fill="currentColor" />
    </svg>
  );
}

/** The square tile with a bank's short name. */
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
  back,
  action,
  className,
  children,
}: {
  title: string;
  back?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <IonPage className={className}>
      <IonHeader translucent>
        <IonToolbar>
          {back && <IonButtons slot="start">{back}</IonButtons>}
          <IonTitle className="small-title">{title}</IonTitle>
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
export const SharpQr = memo(function SharpQr({ content }: { content: Uint8Array }) {
  const { size, path } = useMemo(() => {
    const { modules } = QRCode.create([{ data: content, mode: 'byte' }], {
      errorCorrectionLevel: 'M',
    });
    // One rectangle for each run of dark squares: fewer shapes are faster to draw.
    let d = '';
    for (let y = 0; y < modules.size; y++) {
      for (let x = 0; x < modules.size; x++) {
        const start = x;
        while (x < modules.size && modules.get(y, x)) x++;
        if (x > start) d += `M${start} ${y}h${x - start}v1H${start}z`;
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
});

export function Picture({ image, alt }: { image: Blob; alt: string }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const next = URL.createObjectURL(image);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [image]);
  return url ? <img className="picture" src={url} alt={alt} /> : null;
}
