# QR ko

A phone app that keeps all your bank and e-wallet receive QRs in one place. Open it, tap a QR, and let the other person scan.

- **Add** a QR from a screenshot or photo. The app reads the QR and fills in the bank for you.
- **Show** it large and sharp, or as the original picture.
- **Change** the picture, bank, name or expiry date at any time.
- **Delete** a QR you no longer use.
- **Do QRs expire?** lists 21 common Philippine banks and e-wallets and what each says about expiry.

QRs are stored only in the app on your phone. The app has no account, server or tracking, and works offline. Android's own backup may include the app's data if you have it turned on.

## Run it

Needs Node 24 or later.

```sh
npm install
npm run dev     # open the address it prints
npm test
npm run build   # web version, in dist/
```

## Android

Needs JDK 21 and the Android SDK (easiest with [Android Studio](https://developer.android.com/studio)).

```sh
npm run android:apk
```

The app is then at `android/app/build/outputs/apk/debug/app-debug.apk`.

## iPhone

Host the `dist/` folder on any HTTPS site, open it in Safari, then choose Share and **Add to Home Screen**. It works offline after the first visit.

## Updating the bank list

Banks, colours, QR Ph bank codes and expiry notes are all in `src/lib/providers.ts`. Update `CHECKED_ON` when you recheck the notes.
