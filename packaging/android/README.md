# Android app (APK / Play Store)

The Android app is your own site wrapped as a **Trusted Web Activity (TWA)**. It opens your site in Chrome's engine,
full screen, with its own icon. That matters here: video export, the service worker and downloads behave exactly as they
do in Chrome, which a plain WebView wrapper would not guarantee.

You do not need Android Studio. [PWABuilder](https://www.pwabuilder.com) (free, from Microsoft) builds and signs it for you.

## Build it (about 5 minutes)

1. Deploy the site first (see the main README) and make sure it opens over `https://`.
2. Go to <https://www.pwabuilder.com>, paste your site address, press **Start**.
3. Open **Package for stores → Android**. Choose a package ID such as `app.yourname.storystudio` (keep it; you cannot change it later).
   Leave **Signing key** on *New* and let PWABuilder generate one. **Download and keep the zip safe**: it holds the signing key.
   Losing it means you can never update the app.
4. In the zip you get an `.apk` (install it on any phone to test) and an `.aab` (what the Play Store wants).
5. In the zip, find the signing-key details (and the ready-made `assetlinks.json`) and copy the **SHA-256 fingerprint**. It looks like `AA:BB:CC:…` (32 pairs). If you cannot find it, run `keytool -list -v -keystore signing.keystore` and copy the SHA256 line.

## Remove the browser bar

Without this step the app shows a small Chrome address bar at the top. Set two environment variables on your server
(Render → Environment) and redeploy:

```
ANDROID_APP_ID=app.yourname.storystudio
ANDROID_SHA256_FINGERPRINTS=AA:BB:CC:...:FF
```

The server then serves `https://your-site/.well-known/assetlinks.json`, which proves the app belongs to your site.
Check it by opening that address in a browser; it should show a short piece of JSON. (If you also publish to the Play Store,
Google re-signs the app: add the fingerprint from *Play Console → App integrity → App signing* to the same variable,
separated by a comma.)

## Install the APK on your phone

Send the `.apk` to the phone (or open the download link), tap it, and allow "install unknown apps" for the app you opened it from.
Play Protect may warn about an unknown developer: that is normal for apps that are not from the Play Store.

## Google Play

Publishing needs a Google Play developer account (one-time US$25). Upload the `.aab`, fill in the store listing and
privacy policy, and submit it for review. The ready-made store screenshots are in `public/screenshots/`.

## iPhone

There is no equivalent for iPhone without an Apple Developer account (US$99/year) and a Mac with Xcode. Until then iPhone
users install the web app from Safari (Share → Add to Home Screen); the in-app "How to install" explains it.
