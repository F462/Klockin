import {useAppSelector} from 'src/features/data/context/store';
import {selectPremiumUnlocked} from 'src/features/premium/context/premiumSelectors';
import {ADS_ENABLED} from '../config/adsConfig';

/**
 * Whether in-app banner ads should be rendered right now.
 *
 * Ads are hidden when **either** of the following is true:
 *  - the build is **ad-free** (`ADS_ENABLED === false`, e.g. the F-Droid
 *    build) — a compile-time constant inlined by
 *    `babel-plugin-inline-ads-flag`, or
 *  - the user has **unlocked premium** (a one-time in-app purchase) — a
 *    runtime entitlement read from the `premium` slice.
 *
 * In the ads Play build (`ADS_ENABLED === true`) this therefore reduces to
 * `!premiumUnlocked`.
 */
export const useAdsVisible = (): boolean => {
	const premiumUnlocked = useAppSelector(selectPremiumUnlocked);
	return ADS_ENABLED && !premiumUnlocked;
};
