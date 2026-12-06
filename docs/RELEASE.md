# Releasing to F-Droid

Klockin targets the [F-Droid](https://f-droid.org/) repository. This document
describes how to prepare, build, and submit a release.

## Hard blockers (already resolved)

F-Droid forbids proprietary libraries and Google Play / ML Kit dependencies.
Klockin ships **no** proprietary native SDKs:

- QR scanning uses the FOSS [`react-native-nitro-zxing`](https://github.com/margelo/nitro-modules)
  (no `react-native-vision-camera-barcode-scanner` / Google ML Kit).
- App version/build info is exposed through the native `WidgetBridge` module
  (no `react-native-device-info` / Play Install Referrer).

If you add a new native dependency, verify it is free software and pulls no
`com.google.*` (non-FDroid) artifacts before it can ship on F-Droid.

## Build variants (F-Droid vs. Play Store)

Klockin ships in two variants selected at **bundle** time by the `ADS_ENABLED`
environment variable (default: enabled). Keep all three build-time gates in
sync — they all read the same variable and treat it as _disabled_ only when it
is explicitly falsy (`false` / `0` / empty):

| Gate           | File                              | Effect when `ADS_ENABLED=false`                                                     |
| -------------- | --------------------------------- | ----------------------------------------------------------------------------------- |
| JS constants   | `babel-plugin-inline-ads-flag.js` | inlines `ADS_ENABLED` to `false` and the ad unit IDs to `undefined`                 |
| JS bundle      | `metro.config.js`                 | resolves `react-native-google-mobile-ads` + `react-native-iap` to local no-op stubs |
| Native linking | `android/settings.gradle`         | strips both libraries from Gradle autolinking                                       |

Result:

- **F-Droid / ad-free build** (`ADS_ENABLED=false`) — no ad or billing code in
  the JS bundle and no closed-source binaries in the APK. The premium
  "remove ads" feature is hidden (the `premium` slice reports
  `available: false`).
- **Play Store / App Store build** (`ADS_ENABLED` enabled) — AdMob banner ads
  render, and a one-time "remove ads" in-app purchase (the **premium**
  entitlement) is offered on the About screen. Unlocking premium hides all ads.

### Play Console product (ads build only)

The premium unlock is a **non-consumable in-app product**, not a subscription.
Create it in the [Play Console](https://play.google.com/console) (and in App
Store Connect for iOS) with exactly this product ID before shipping the ads
build:

```
klockin_premium
```

It is defined once in `PREMIUM_PRODUCT_ID` (`src/features/premium/types.ts`)
and used by both the restore and purchase paths
(`src/features/premium/billing/reactNativeIapBillingProvider.ts`). A
mismatched ID means the purchase will never be recognized, so keep the Console
product ID and this constant in lockstep.

Production AdMob IDs are injected at build time and never committed:

- **Application IDs** (native manifest) — `yarn inject:ads` sets
  `ADMOB_ANDROID_APP_ID` / `ADMOB_IOS_APP_ID` into `app.json`
  (see `scripts/inject-admob-ids.js`).
- **Banner ad unit IDs** (JS) — `ADMOB_BANNER_AD_UNIT_ID_ANDROID` /
  `..._IOS` are inlined as string literals at bundle time by
  `babel-plugin-inline-ads-flag`. Without them the app falls back to Google's
  public **test** IDs (see `src/features/ads/config/adsConfig.ts`); shipping
  test ads in a released build violates AdMob policy, so the store build must
  always provide the production IDs.

## Gradle build setup

### Detox is gated behind `-PenableDetox`

The Detox E2E driver ships a prebuilt `.aar` inside `node_modules`, which
F-Droid's scanner flags. It is therefore **only** wired into the build when you
opt in with the `enableDetox` Gradle property:

- `android/build.gradle` — the local Maven repo (`node_modules/detox/Detox-android`).
- `android/app/build.gradle` — the `proguardFile` and `androidTestImplementation('com.wix:detox:+')`.

So:

```sh
# Regular / F-Droid-style release build (no Detox, unsigned APK)
cd android && ./gradlew assembleRelease

# E2E build (pulls the Detox driver + its ProGuard rules)
cd android && ./gradlew :app:assembleDebug :app:assembleAndroidTest -DtestBuildType=debug -PenableDetox
```

### The `:wear` module is opt-in

The Wear OS companion app is **excluded from the Gradle project by default**
(see `android/settings.gradle`), so plain aggregate builds (`assembleDebug` /
`assembleRelease`, `yarn android`, store CI) never configure, build, or
sign-validate `:wear`. Opt in only when building the watch app:

```sh
# Debug / release builds of the Wear OS companion app
yarn android:wear            # == ./gradlew -PincludeWear=true :wear:assembleDebug
yarn android:wear:release    # == ./gradlew -PincludeWear=true :wear:assembleRelease
```

(The `INCLUDE_WEAR=true` environment variable is equivalent to `-PincludeWear=true`.
Invocations that explicitly target a `:wear` task — e.g. `./gradlew :wear:assembleRelease` —
also include the module automatically, so CI doesn't need to pass the flag.)

> **Pitfall:** keep `package.json` **free of JSON comments** —
> react-native-reanimated's Gradle build parses it with Groovy's
> `JsonSlurper`, which rejects them (npm/yarn tolerate them, so this breaks
> only during Gradle configuration).

The `detox` scripts already pass `-PenableDetox` (see `.detoxrc.js`), so
`yarn test:e2e` / `yarn build:e2e` continue to work unchanged.

### Release signing

F-Droid signs every APK with its own key, so **no** release keystore is
required in the repo. The `release` build type is left unsigned by default.
To self-sign (e.g. for a custom store), drop a `signing.properties` file next to
`android/app/build.gradle`:

```properties
storeFile=/absolute/path/release.keystore
storePassword=...
keyAlias=...
keyPassword=...
```

`signing.properties` is git-ignored — never commit keystore secrets.

### Versioning

`versionCode` and `versionName` live in `android/app/build.gradle` and must stay
in sync with `version` in `package.json`. F-Droid uses
`UpdateCheckMode: Tags` + `AutoUpdateMode: Version`, so it parses these two
values from each tagged release. Bump both when cutting a release.

## Fastlane / F-Droid metadata

- `fastlane/metadata/android/en-US/` — title, short/full description, changelog,
  and `images/icon.png` (reused from the launcher icon). **Add phone
  screenshots** under `images/phoneScreenshots/` before submitting.
- `fdroid/metadata/com.github.f462.klockin.yml` — a **draft** F-Droid metadata
  file. Validate it before submitting.

## Build environment

- Node `>= 22.11.0`, Yarn `4.x` (Berry).
- Gradle `9.4.1` (`android/gradle/wrapper/gradle-wrapper.properties`).
- `compileSdkVersion 37`, `buildToolsVersion 37.0.0`, `ndkVersion 27.1.12297006`.
- The custom Yarn plugin `.yarn/plugins/@yarnpkg/plugin-licenses.cjs` referenced
  by `.yarnrc.yml` is committed, so `yarn install --immutable` works in
  F-Droid's offline phase.

## Submitting a release (checklist)

1. **Bump the version.** Update `package.json` (`version`),
   `android/app/build.gradle` (`versionCode` + `versionName`), and the F-Droid
   metadata (`VersionCode` + `VersionName`) so all three match.
2. **Add a changelog** at `fastlane/metadata/android/en-US/changelogs/<versionCode>.txt`.
3. **Validate locally** with `fdroidserver`:
   ```sh
   fdroid build --draft fdroid/metadata/com.github.f462.klockin.yml   # or your draft copy
   fdroid scanner <path-to-apk>
   ```
   Fix any binary blobs, non-free repositories, or offline-build failures.
4. **Tag the release** in git (F-Droid's `UpdateCheckMode: Tags` relies on this):
   ```sh
   git tag -a v0.0.1 -m "Release 0.0.1"
   git push origin v0.0.1
   ```
5. **Submit** a merge request to <https://gitlab.com/fdroid/fdroiddata> adding
   `metadata/com.github.f462.klockin.yml` (derived from the draft in this repo),
   or open a **Request for Packaging** issue with the same file.

## Git tags

F-Droid discovers new versions via git tags. Currently the repository has no
release tags yet. From now on, tag every release as `v<versionName>`
(e.g. `v1.0.0`) and push the tag after the F-Droid metadata and changelog are
in place.
