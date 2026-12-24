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
import { useCallback, useEffect, useState } from 'react';
import { Notice } from './components';
import { listQrs, type SavedQr } from './lib/store';
import { Banks } from './screens/Banks';
import { Home } from './screens/Home';

export function App() {
  const [qrs, setQrs] = useState<SavedQr[] | null>(null);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    try {
      setQrs(await listQrs());
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => void reload(), [reload]);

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

  return (
    <IonApp>
      <IonTabs>
        <IonTab tab="qrs">{qrs && <Home qrs={qrs} reload={reload} />}</IonTab>
        <IonTab tab="banks">
          <Banks />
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
