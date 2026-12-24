# QR ko

A phone app that keeps all your bank and e-wallet receive QRs in one place. Open it, swipe to the bank you want, and let the other person scan.

- **Add** a QR from a screenshot or photo. The app reads the QR and fills in the bank for you.
- **Swipe** through the overlapping QR cards on the home screen, or tap a bank's tile to jump to it. The whole screen takes the colour of the bank in front.
- **All cards** shows every bank at once, stacked like Apple Wallet. Tap one to bring it to the front.
- **Download** a QR as a picture in one of four styles: Bank, Clean, Store or Fiesta. On Android it goes to the gallery, in an album called QR ko.
- **Counter sign** puts up to four QRs on one print-size page (A4, short bond or A5), with your own heading. It is in the Download sheet.
- **Original** shows the picture you uploaded.
- **Change** the picture, bank, name or expiry date at any time.
- **Delete** a QR you no longer use.
- The **Banks** tab lists 21 common Philippine banks and e-wallets, with search, and what each says about expiry.

QRs are stored only in the app on your phone. The app has no account, server or tracking, and works offline. Android's own backup may include the app's data if you have it turned on.

It has an iOS look on every phone and follows Apple's [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/). It is built with [Ionic](https://ionicframework.com), React and [Swiper](https://swiperjs.com), and [Capacitor](https://capacitorjs.com) turns it into an Android app.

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

## Design

- **Mark and colours:** `src/lib/brand.ts`. The mark is a QR corner whose loose square makes it a Q. If you change it, change `assets/icon.svg`, the PNGs in `public/` and `android/app/src/main/res/drawable/ic_launcher_foreground.xml` too.
- **Home screen colour:** `src/lib/backdrop.ts` turns a bank's colour into the background, always at the same lightness, so text stays readable on any bank. `npm test` checks the contrast for every bank.
- **Download styles:** `src/lib/template.ts`. Add one by writing a drawing function and listing it in `STYLES`.
- **Counter sign:** `src/lib/sign.ts`.

QRs are redrawn from the original's content, so they scan the same. A QR the app could not read is shown as the picture you uploaded.

## Updating the bank list

Banks, colours, QR Ph bank codes and expiry notes are all in `src/lib/providers.ts`. Update `CHECKED_ON` when you recheck the notes.
