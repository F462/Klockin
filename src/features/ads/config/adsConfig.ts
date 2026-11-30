/// <reference types="node" />
import {Platform} from 'react-native';

/**
 * Whether Google Mobile Ads (AdMob) are enabled in this build.
 *
 * `process.env.ADS_ENABLED` is replaced with a `true`/`false` literal at
 * bundle time by `babel-plugin-inline-ads-flag` (see `babel.config.js`), so
 * this is a compile-time constant: ad-free builds export `ADS_ENABLED=false`
 * when bundling (see `fdroid/metadata/com.github.f462.klockin.yml`), which
 * removes all ad code from the JS bundle. In tests (no bundling) the value
 * resolves to `undefined` and ads are therefore disabled there as well.
 *
 * @default true
 */
export const ADS_ENABLED: boolean = process.env.ADS_ENABLED;

/**
 * Google's official public **test** banner ad unit IDs. These are safe to
 * commit and are used whenever no production IDs are injected (local
 * development, and the ad-free F-Droid build where ads are disabled entirely).
 */
const TEST_BANNER_AD_UNIT_ID: string | undefined = Platform.select<string>({
	android: 'ca-app-pub-3940256099942544/6300978111',
	ios: 'ca-app-pub-3940256099942544/2934735716',
});

/**
 * Banner ad unit ID for the in-app banner slots.
 *
 * Production IDs are **not** committed to this repository. The store build
 * (Jenkins) exports `ADMOB_BANNER_AD_UNIT_ID_ANDROID` /
 * `ADMOB_BANNER_AD_UNIT_ID_IOS`, which `babel-plugin-inline-ads-flag` inlines
 * as string literals at bundle time. When they are unset, this falls back to
 * the public test IDs above — note that shipping test ads in a released app
 * violates Google's AdMob policy, so the store build must always provide the
 * production IDs.
 */
export const BANNER_AD_UNIT_ID: string =
	Platform.select<string>({
		android: process.env.ADMOB_BANNER_AD_UNIT_ID_ANDROID,
		ios: process.env.ADMOB_BANNER_AD_UNIT_ID_IOS,
	}) ??
	TEST_BANNER_AD_UNIT_ID ??
	'';
