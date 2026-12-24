import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    rolldownOptions: {
      treeshake: {
        // Ionic doesn't say that its unused components can be left out, but they can.
        moduleSideEffects: [{ test: /@ionic\/(core|react)\/.*\.js$/, sideEffects: false }],
      },
    },
  },
  plugins: [
    react(),
    // Lets the web build be added to an iPhone or Android home screen and work offline.
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // registered in main.tsx, and only outside the native app
      includeAssets: ['apple-touch-icon.png'],
      workbox: { globPatterns: ['**/*.{js,css,html,png,svg,woff2}'] },
      manifest: {
        name: 'QR ko',
        short_name: 'QR ko',
        description: 'Keep your bank and e-wallet receive QRs in one place.',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#F2F2F7',
        theme_color: '#F2F2F7',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
