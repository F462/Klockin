import React from 'react';

/**
 * No-op stand-in for `react-native-google-mobile-ads`.
 *
 * Ad-free builds (e.g. the F-Droid build, `ADS_ENABLED=false`) and Jest tests
 * resolve the real package to this module instead (see `metro.config.js` and
 * `jest.config.js`), so no ad code is bundled or executed at all. It only has
 * to satisfy the API surface used by `src/features/ads`.
 */
export enum BannerAdSize {
	BANNER = 'BANNER',
}

export class BannerAd extends React.Component {
	render() {
		return null;
	}
}

export const MobileAds = () => ({
	initialize: () => Promise.resolve(),
});

export default MobileAds;
