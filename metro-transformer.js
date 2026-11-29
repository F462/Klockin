'use strict';

/**
 * Local Babel transformer wrapper.
 *
 * Wraps `react-native-svg-transformer/react-native` (which delegates to the
 * standard React Native Babel transformer) and extends its transform cache
 * key with the `ADS_ENABLED` build flag.
 *
 * Why this is needed:
 * Metro's transform cache key (see
 * `metro/src/DeltaBundler/getTransformCacheKey.js`) is derived from the
 * transformer's own `getCacheKey()` — it does NOT include arbitrary
 * environment variables. Our `babel-plugin-inline-ads-flag` reads
 * `process.env.ADS_ENABLED` at transform time and inlines `true`/`false`
 * into `src/features/ads/config/adsConfig.ts`. Without the flag in the cache
 * key, toggling `ADS_ENABLED` between builds (Play Store ↔ F-Droid) serves
 * the *stale* cached transform: an ad-enabled build would ship with ads
 * compiled in, or an F-Droid build would be missing the flag inlining.
 *
 * Baking the flag into the cache key forces exactly the affected transforms
 * to re-run when the flag changes, while still sharing the cache between the
 * two build variants for everything else.
 */
const baseTransformer = require('react-native-svg-transformer/react-native');

// Same "disabled" semantics as `babel-plugin-inline-ads-flag.js` and
// `metro.config.js`: only `false`/`0`/empty disable ads; unset means enabled.
const adsEnv = process.env.ADS_ENABLED;
const adsDisabled = adsEnv === 'false' || adsEnv === '0' || adsEnv === '';

// Reuse the RN transformer's own cache key (preset cache key + its file
// content) so preset updates also invalidate the transform cache. This is an
// enhancement only; it is safe to fall back to an empty string.
let rnTransformerCacheKey = '';
try {
	const rnTransformer = require('@react-native/metro-babel-transformer');
	if (typeof rnTransformer.getCacheKey === 'function') {
		rnTransformerCacheKey = rnTransformer.getCacheKey();
	}
} catch {
	// Ignore — optional enhancement.
}

module.exports = {
	...baseTransformer,
	getCacheKey: (...args) => {
		const baseKey =
			typeof baseTransformer.getCacheKey === 'function'
				? baseTransformer.getCacheKey(...args)
				: '';
		return (
			`${rnTransformerCacheKey}$ads:${adsDisabled ? 'off' : 'on'}` +
			(baseKey ? `$base:${baseKey}` : '')
		);
	},
};
