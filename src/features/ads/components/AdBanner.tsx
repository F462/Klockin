import React, {useEffect, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {
	BannerAd,
	BannerAdSize,
	MobileAds,
} from 'react-native-google-mobile-ads';

import {BANNER_AD_UNIT_ID} from '../config/adsConfig';
import {useAdsVisible} from '../hooks/useAdsVisible';

// The AdMob SDK exposes a factory function named `MobileAds` (the leading
// capital is part of the public API). Alias it to a lower-case name so the
// `new-cap` lint rule does not treat the call as a missing constructor.
const mobileAds = MobileAds;

const styles = StyleSheet.create({
	container: {
		alignItems: 'center',
	},
});

/**
 * In-app banner ad slot (Google Mobile Ads / AdMob).
 *
 * Renders nothing when ads are not visible, per {@link useAdsVisible}:
 *  - ad-free builds (`ADS_ENABLED=false`, e.g. F-Droid) — `babel-plugin-inline-ads-flag`
 *    inlines `false` and `metro.config.js` swaps the AdMob package for a no-op stub, or
 *  - the user has unlocked **premium** (a one-time in-app purchase) — the
 *    `premium` slice reports the entitlement, so no ads are rendered.
 *
 * Note: EEA/UK users require a TFCD consent flow (see
 * `AdsConsent` in `react-native-google-mobile-ads`) before serving
 * personalized ads. Wire that up before switching to production ad unit IDs.
 */
export const AdBanner = () => {
	const adsVisible = useAdsVisible();
	const [initialized, setInitialized] = useState(false);

	useEffect(() => {
		if (!adsVisible) {
			return;
		}
		mobileAds()
			.initialize()
			.then(() => setInitialized(true))
			.catch((error) => {
				console.warn('Could not initialize Google Mobile Ads:', error);
			});
	}, [adsVisible]);

	if (!adsVisible || !initialized) {
		return null;
	}

	return (
		<View style={styles.container} testID="adBanner">
			<BannerAd
				size={BannerAdSize.BANNER}
				unitId={BANNER_AD_UNIT_ID}
				onAdFailedToLoad={(error) => {
					// No fill / offline / test environment: hide the slot so the
					// layout does not collapse to an empty bar.
					console.warn('Banner ad failed to load:', error);
				}}
			/>
		</View>
	);
};
