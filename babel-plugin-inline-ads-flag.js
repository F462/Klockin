'use strict';

/**
 * Babel plugin that inlines build-time values into the JS bundle.
 *
 * - `process.env.ADS_ENABLED` is replaced with a `true`/`false` literal based
 *   on the `ADS_ENABLED` environment variable (default: `true`).
 * - The AdMob banner ad unit IDs (`process.env.ADMOB_BANNER_AD_UNIT_ID_ANDROID`
 *   / `..._IOS`) are replaced with the value of the respective environment
 *   variable, or `undefined` when it is unset.
 *
 * This makes these values compile-time constants, so all ad-related code paths
 * become dead code that the minifier can remove. Ad-free builds (e.g. the
 * F-Droid build) export `ADS_ENABLED=false` before bundling:
 *   - this plugin inlines `false` into the app code, and
 *   - `metro.config.js` additionally swaps the proprietary AdMob package for a
 *     no-op stub, so no ad code ends up in the bundle at all, and
 *   - `android/settings.gradle` excludes the AdMob library from native
 *     autolinking, so no closed-source binaries end up in the APK.
 *
 * The ad unit IDs are provided as build-time environment variables (e.g. from
 * Jenkins credentials) instead of being committed to the repository; when they
 * are unset, callers fall back to Google's public test IDs (see
 * `src/features/ads/config/adsConfig.ts`).
 */

// Environment variables inlined as **string** literals (or `undefined` when
// unset). Keep in sync with the usage in
// `src/features/ads/config/adsConfig.ts`.
const STRING_ENV_VARS = new Set([
	'ADMOB_BANNER_AD_UNIT_ID_ANDROID',
	'ADMOB_BANNER_AD_UNIT_ID_IOS',
]);

module.exports = function ({types: t}) {
	// A flag is only "disabled" when it is explicitly set to a falsy value.
	// An unset flag (undefined) means *enabled*: ads ship by default and are
	// only turned off with an explicit `ADS_ENABLED=false`. This keeps the
	// default consistent with `metro.config.js` and `android/settings.gradle`.
	const isDisabled = (value) =>
		value === 'false' || value === '0' || value === '';

	const inlineBoolean = (flagName) => !isDisabled(process.env[flagName]);

	const isProjectFile = (state) => {
		// Only transform application code (never node_modules).
		const filename = state.filename || '';
		return !filename.includes('node_modules');
	};

	return {
		visitor: {
			MemberExpression(path, state) {
				if (!isProjectFile(state)) {
					return;
				}
				const {node} = path;

				// Match `process.env.NAME` (non-computed only).
				if (
					node.computed ||
					!t.isIdentifier(node.property) ||
					!t.isMemberExpression(node.object) ||
					node.object.computed ||
					!t.isIdentifier(node.object.object, {name: 'process'}) ||
					!t.isIdentifier(node.object.property, {name: 'env'})
				) {
					return;
				}

				const flagName = node.property.name;

				if (flagName === 'ADS_ENABLED') {
					path.replaceWith(t.booleanLiteral(inlineBoolean(flagName)));
					return;
				}

				if (STRING_ENV_VARS.has(flagName)) {
					const value = process.env[flagName];
					path.replaceWith(
						value === undefined || value === ''
							? t.identifier('undefined')
							: t.stringLiteral(value),
					);
				}
			},
		},
	};
};
