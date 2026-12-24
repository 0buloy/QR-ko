# QR ko

A phone app that keeps all your bank and e-wallet receive QRs in one place. Open it, swipe to the bank you want, and let the other person scan.

**[Download the Android app (APK)](https://github.com/0buloy/QR-ko/releases/latest/download/QR-ko.apk)**. It needs Android 8 or later. When Android asks, allow your browser to install apps.

- **Add** a QR from a screenshot or photo. The app reads the QR and fills in the bank for you.
- **Swipe** through the overlapping QR cards on the home screen, or tap a bank's tile to jump to it. The whole screen takes the colour of the bank in front.
- **All cards** shows every bank at once, stacked like Apple Wallet. Tap one to bring it to the front.
- **Light switch**: pull the bulb at the top, or tap it, for light or dark mode. Until then the app follows the phone.
- **Ace**, the pet, walks along the top of your cards, never in front of a QR for long. Tap him, throw him, or drop him on the bulb. Hold a finger on him to let him sleep, and tap to wake him.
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

The app is then at `android/app/build/outputs/apk/release/app-release.apk`. It is a release build, which runs faster than a debug one, signed with your computer's debug key. An update only installs over an app signed with the same key. The downloads are signed with one key that is not in this repository. To make an update that installs over them, put that key at `~/.android/debug.keystore` before you build, raise `versionCode` and `versionName` in `android/app/build.gradle`, and add the APK to a new GitHub release as `QR-ko.apk`. The download link always gives the newest release.

## iPhone

Host the `dist/` folder on any HTTPS site, open it in Safari, then choose Share and **Add to Home Screen**. It works offline after the first visit.

## Design

- **Mark and colours:** `src/lib/brand.ts`. The mark is a QR corner whose loose square makes it a Q. If you change it, change `assets/icon.svg`, the PNGs in `public/` and `android/app/src/main/res/drawable/ic_launcher_foreground.xml` too.
- **Home screen colour:** `src/lib/backdrop.ts` turns a bank's colour into the background, always at the same lightness, so text stays readable on any bank. `npm test` checks the contrast for every bank.
- **Smooth movement:** while cards move or the light changes, only `transform` and `opacity` may change, so that the phone moves finished pictures instead of drawing new ones. The background (`src/Backdrop.tsx`) is one layer of colour for each card, faded in and out. Avoid blurs, filters and animated colours on the home screen.
- **Light and dark:** `src/lib/theme.ts` sets the class `ion-palette-dark` and spreads the light out from the bulb. That is one small picture, stretched and faded, over two shades that are always there. The cards look the same in both modes, so the QRs are not drawn again. Use that in styles, not `prefers-color-scheme`.
- **Ace:** `src/lib/ace.ts` draws him and `src/Pet.tsx` decides what he does. Nothing of his runs while cards move, on other screens, or once he sleeps. He dozes off after 45 seconds without a touch.
- **Download styles:** `src/lib/template.ts`. Add one by writing a drawing function and listing it in `STYLES`.
- **Counter sign:** `src/lib/sign.ts`.

The light bulb pictures are Microsoft's, under the licence in `src/assets/README.md`.

QRs are redrawn from the original's content, so they scan the same. A QR the app could not read is shown as the picture you uploaded.

## Updating the bank list

Banks, colours, QR Ph bank codes and expiry notes are all in `src/lib/providers.ts`. Update `CHECKED_ON` when you recheck the notes.
