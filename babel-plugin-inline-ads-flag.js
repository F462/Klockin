'use strict';

/**
 * Babel plugin that inlines build-time flags into the JS bundle.
 *
 * `process.env.ADS_ENABLED` is replaced with a `true`/`false` literal based on
 * the `ADS_ENABLED` environment variable at bundle time (default: `true`).
 *
 * This makes the flag a compile-time constant, so all ad-related code paths
 * become dead code that the minifier can remove. Ad-free builds (e.g. the
 * F-Droid build) export `ADS_ENABLED=false` before bundling:
 *   - this plugin inlines `false` into the app code, and
 *   - `metro.config.js` additionally swaps the proprietary AdMob package for a
 *     no-op stub, so no ad code ends up in the bundle at all, and
 *   - `android/settings.gradle` excludes the AdMob library from native
 *     autolinking, so no closed-source binaries end up in the APK.
 */
module.exports = function ({types: t}) {
	// A flag is only "disabled" when it is explicitly set to a falsy value.
	// An unset flag (undefined) means *enabled*: ads ship by default and are
	// only turned off with an explicit `ADS_ENABLED=false`. This keeps the
	// default consistent with `metro.config.js` and `android/settings.gradle`.
	const isDisabled = (value) =>
		value === 'false' || value === '0' || value === '';

	const inlineValue = (flagName) => !isDisabled(process.env[flagName]);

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

				// Match `process.env.ADS_ENABLED` (non-computed only).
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
				if (flagName !== 'ADS_ENABLED') {
					return;
				}

				path.replaceWith(t.booleanLiteral(inlineValue(flagName)));
			},
		},
	};
};
