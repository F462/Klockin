'use strict';

/**
 * Injects production AdMob **application** IDs into `app.json` at build time.
 *
 * The `react-native-google-mobile-ads` block of `app.json` is read at *native*
 * build time (Gradle on Android, the CocoaPods script phase on iOS) to set the
 * required `com.google.android.gms.ads.APPLICATION_ID` /
 * `GADApplicationIdentifier` values. Production IDs are therefore **not**
 * committed to the repository: the store build (Jenkins) exports the values
 * below and runs this script before the native build:
 *
 *   - `ADMOB_ANDROID_APP_ID`  AdMob application ID (Android)
 *   - `ADMOB_IOS_APP_ID`      AdMob application ID (iOS)
 *
 * Unset variables leave the committed value untouched, so local development
 * and the ad-free F-Droid build (which never sets them) keep working with the
 * committed Google test IDs.
 *
 * Note: the banner *ad unit* IDs do **not** need this script — they are read
 * from the environment during JS bundling and inlined by
 * `babel-plugin-inline-ads-flag` (see `src/features/ads/config/adsConfig.ts`).
 *
 * Usage: `node scripts/inject-admob-ids.js` (or `yarn inject:ads`)
 */
const fs = require('fs');
const path = require('path');

const ADS_JSON_KEY = 'react-native-google-mobile-ads';
// The app-ID keys are snake_case (defined by the AdMob library's `app.json`
// schema). Referencing them through identifier-computed properties keeps both
// the `camelcase` and `dot-notation` lint rules happy.
const ANDROID_APP_ID_KEY = 'android_app_id';
const IOS_APP_ID_KEY = 'ios_app_id';

const appJsonPath = path.join(__dirname, '..', 'app.json');
const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
appJson[ADS_JSON_KEY] = appJson[ADS_JSON_KEY] ?? {};

const injected = [];
if (process.env.ADMOB_ANDROID_APP_ID) {
	appJson[ADS_JSON_KEY][ANDROID_APP_ID_KEY] = process.env.ADMOB_ANDROID_APP_ID;
	injected.push(ANDROID_APP_ID_KEY);
}
if (process.env.ADMOB_IOS_APP_ID) {
	appJson[ADS_JSON_KEY][IOS_APP_ID_KEY] = process.env.ADMOB_IOS_APP_ID;
	injected.push(IOS_APP_ID_KEY);
}

fs.writeFileSync(appJsonPath, `${JSON.stringify(appJson, null, 2)}\n`);
console.info(
	injected.length > 0
		? `[inject:ads] injected ${injected.join(', ')} into app.json`
		: '[inject:ads] no ADMOB_*_APP_ID set, app.json left unchanged',
);
