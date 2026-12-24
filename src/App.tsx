import {
  IonApp,
  IonContent,
  IonIcon,
  IonLabel,
  IonPage,
  IonTab,
  IonTabBar,
  IonTabButton,
  IonTabs,
} from '@ionic/react';
import { businessOutline, qrCodeOutline } from 'ionicons/icons';
import { lazy, startTransition, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Backdrop, type Painter } from './Backdrop';
import { Notice } from './components';
import { listQrs, type SavedQr } from './lib/store';
import { Home } from './screens/Home';

const Banks = lazy(async () => ({ default: (await import('./screens/Banks')).Banks }));

/** Fetches the code for the other screens, once the first one is there. */
const loadTheRest = () =>
  Promise.all([
    import('./screens/Editor'),
    import('./screens/Download'),
    import('./screens/Banks'),
  ]);

export function App() {
  const [qrs, setQrs] = useState<SavedQr[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState('qrs');
  const [banksUsed, setBanksUsed] = useState(false);
  const [settled, setSettled] = useState(false);
  const backdrop = useRef<Painter>(null);

  const reload = useCallback(async () => {
    try {
      setQrs(await listQrs());
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => void reload(), [reload]);

  // Gets the sheets ready in a quiet moment, so that the first one opens at once.
  useEffect(() => {
    const prepare = () => void loadTheRest().then(() => startTransition(() => setSettled(true)));
    // Safari has no requestIdleCallback.
    const soon = setTimeout(() => (window.requestIdleCallback ?? setTimeout)(prepare), 1200);
    return () => clearTimeout(soon);
  }, []);

  if (failed) {
    return (
      <IonApp>
        <IonPage>
          <IonContent className="ion-padding">
            <Notice level="bad">
              QR ko can’t open its storage on this phone. If you are in a private browsing window,
              open it in a normal one.
            </Notice>
          </IonContent>
        </IonPage>
      </IonApp>
    );
  }

  const coloured = qrs !== null && qrs.length > 0;
  return (
    <IonApp>
      {coloured && <Backdrop ref={backdrop} qrs={qrs} />}
      <IonTabs
        className={coloured && tab === 'qrs' ? 'on-backdrop' : undefined}
        onIonTabsWillChange={({ detail }) => {
          setTab(detail.tab);
          if (detail.tab === 'banks') setBanksUsed(true);
        }}
      >
        <IonTab tab="qrs">
          {qrs && (
            <Home
              qrs={qrs}
              reload={reload}
              open={tab === 'qrs'}
              settled={settled}
              backdrop={backdrop}
            />
          )}
        </IonTab>
        <IonTab tab="banks">
          <Suspense>{banksUsed && <Banks />}</Suspense>
        </IonTab>
        <IonTabBar slot="bottom" translucent>
          <IonTabButton tab="qrs">
            <IonIcon icon={qrCodeOutline} aria-hidden="true" />
            <IonLabel>My QRs</IonLabel>
          </IonTabButton>
          <IonTabButton tab="banks">
            <IonIcon icon={businessOutline} aria-hidden="true" />
            <IonLabel>Banks</IonLabel>
          </IonTabButton>
        </IonTabBar>
      </IonTabs>
    </IonApp>
  );
}
