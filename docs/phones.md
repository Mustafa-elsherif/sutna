# The apps for Android and iPhone

Both are the page itself inside [Capacitor](https://capacitorjs.com), with what a phone expects around it: the session in the
phone's keychain, signing in through the phone's own browser, the back button, safe areas, a themed icon. Android 8 and
iOS 16 are the oldest they run on.

## Try the demo on a phone

Every run of the checks builds an Android app with the invented university inside it. Open the newest run of
[checks](https://github.com/Mustafa-elsherif/sutna/actions/workflows/checks.yml), take `sutna-demo-android` from the bottom of
the page, and open the APK on the phone. It works with no network at all.

## Build them

Node 24, and Android Studio or Xcode.

```sh
npm ci
npm run page -w apps/mobile -- demo                            # or the address of a real one: https://sutna.example.edu
cd apps/mobile
npx cap sync
npx cap open android       # or: ios
```

`Run` in Android Studio or Xcode puts it on a phone that is plugged in. For iPhone, choose your own team under *Signing*.

## Put them in the stores

This is for the university to do, in its own name, once Sutna is its service:

| | Google Play | App Store |
| --- | --- | --- |
| Account | [Play Console](https://play.google.com/console), as an organization, 25 dollars once | [Apple Developer Program](https://developer.apple.com/programs/), 99 dollars a year; universities can ask for a waiver |
| Before | Change `applicationId` in `android/app/build.gradle` and `appId` in `capacitor.config.ts` to a name of the university's, such as `eg.edu.sut.sutna` | The same `appId`, and the bundle identifier in Xcode |
| Build | *Build, Generate Signed App Bundle*. Keep the upload key in two places | *Product, Archive* |
| They will ask | What data is kept: answer from [privacy.md](privacy.md). A way to delete an account: it is in the app | The same, and an account their reviewer can sign in with |

What people write to each other is content made by users, so both stores look for reporting, blocking and moderation. All
three are in the app.
