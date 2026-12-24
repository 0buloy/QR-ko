import '@fontsource-variable/inter';
import '@fontsource/lilita-one/latin-400.css';
import '@fontsource/lilita-one/latin-ext-400.css';
import '@ionic/react/css/core.css';
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';
import '@ionic/react/css/palettes/dark.class.css';
import './styles.css';
import { App as NativeApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { setupIonicReact } from '@ionic/react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { startTheme } from './lib/theme';

// The iOS look on every phone, Android included.
setupIonicReact({ mode: 'ios', hardwareBackButton: true });
startTheme();

if (Capacitor.isNativePlatform()) {
  // Listening here makes Capacitor pass Android's Back button on to Ionic, which
  // closes any open sheet first. With nothing open, Back leaves the app.
  void NativeApp.addListener('backButton', () => {});
  document.addEventListener('ionBackButton', (event) => {
    (
      event as CustomEvent<{ register: (priority: number, run: () => void) => void }>
    ).detail.register(-1, () => void NativeApp.minimizeApp());
  });
} else {
  void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }));
}

createRoot(document.getElementById('root')!).render(<App />);
