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
 * Banner ad unit ID for the in-app banner slots.
 *
 * ⚠️ These are Google's official **test** ad unit IDs. Before enabling ads for
 * real users, replace them with production ad unit IDs from the AdMob console
 * (publishing test ads in a released app violates Google's AdMob policy).
 */
export const BANNER_AD_UNIT_ID: string =
	Platform.select<string>({
		android: 'ca-app-pub-3940256099942544/6300978111',
		ios: 'ca-app-pub-3940256099942544/2934735716',
	}) ?? '';
