import '@fontsource-variable/hanken-grotesk';
import './styles.css';
import { App as NativeApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { currentPath } from './lib/router';

if (Capacitor.isNativePlatform()) {
  // Android back button: close an open dialog, go back a screen, or leave the
  // app from the home screen.
  void NativeApp.addListener('backButton', () => {
    const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
    if (dialog) dialog.close();
    else if (currentPath() === '/') void NativeApp.minimizeApp();
    else window.history.back();
  });
} else {
  void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }));
}

createRoot(document.getElementById('root')!).render(<App />);
