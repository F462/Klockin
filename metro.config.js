const path = require('path');

const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');

const defaultConfig = getDefaultConfig(__dirname);
const {assetExts, sourceExts} = defaultConfig.resolver;

/**
 * Ads (Google Mobile Ads / AdMob) are enabled by default. Ad-free builds
 * (e.g. the F-Droid build) export `ADS_ENABLED=false` when bundling; in that
 * case the proprietary AdMob package is resolved to a local no-op stub, so no
 * ad code ends up in the JS bundle at all (the app code is additionally gated
 * by the `ADS_ENABLED` constant inlined via `babel-plugin-inline-ads-flag`).
 */
// Ads are disabled only when `ADS_ENABLED` is explicitly set to a falsy value
// (`false`/`0`/empty). Unset (undefined) means *enabled*. This matches
// `babel-plugin-inline-ads-flag.js` and `android/settings.gradle`.
const adsEnv = process.env.ADS_ENABLED;
const adsEnabled = !(adsEnv === 'false' || adsEnv === '0' || adsEnv === '');
// Proprietary Google packages are swapped for local no-op stubs in ad-free
// builds, so no ad or billing code ends up in the bundle at all (keeping
// F-Droid builds free of Google Play dependencies).
const adFreeStubs = {
	'react-native-google-mobile-ads': path.join(
		__dirname,
		'src/features/ads/stubs/googleMobileAdsNoop.ts',
	),
	'react-native-iap': path.join(
		__dirname,
		'src/features/premium/billing/stubs/reactNativeIapNoop.ts',
	),
};

const {
	wrapWithReanimatedMetroConfig,
} = require('react-native-reanimated/metro-config');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
	transformer: {
		// Local wrapper (see `metro-transformer.js`): delegates to
		// `react-native-svg-transformer/react-native` and extends Metro's
		// transform cache key with the `ADS_ENABLED` flag, so toggling the
		// flag between Play Store and F-Droid builds never serves a stale
		// cached transform.
		babelTransformerPath: require.resolve('./metro-transformer'),
	},
	resolver: {
		assetExts: [...assetExts.filter((ext) => ext !== 'svg'), 'txt'],
		sourceExts: [...sourceExts, 'svg'],
		// Redirect proprietary Google packages (AdMob, Play Billing) to local
		// no-op stubs when ads are disabled. `extraNodeModules` cannot override
		// a package that already exists in `node_modules` (it only adds missing
		// modules), so the `resolveRequest` hook is used to take precedence over
		// the default resolver and swap in the stub.
		resolveRequest: (context, moduleName, platform) => {
			if (!adsEnabled && adFreeStubs[moduleName]) {
				// Metro's resolver expects `type: 'sourceFile'` (see
				// `ModuleResolver._getFileResolvedModule`), not `'source'`.
				return {type: 'sourceFile', filePath: adFreeStubs[moduleName]};
			}
			return context.resolveRequest(context, moduleName, platform);
		},
	},
};

module.exports = wrapWithReanimatedMetroConfig(
	mergeConfig(defaultConfig, config),
);
