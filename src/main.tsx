import '@fontsource-variable/hanken-grotesk';
import './styles.css';
import { App as NativeApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { currentPath } from './lib/router';

if (Capacitor.isNativePlatform()) {
  // Android back button: go back a screen, or leave the app from the home screen.
  void NativeApp.addListener('backButton', () => {
    if (currentPath() === '/') void NativeApp.minimizeApp();
    else window.history.back();
  });
} else {
  void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }));
}

createRoot(document.getElementById('root')!).render(<App />);
