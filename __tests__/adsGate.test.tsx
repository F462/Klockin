import {configureStore} from '@reduxjs/toolkit';
import {renderHook} from '@testing-library/react-native';
import React from 'react';
import {Provider} from 'react-redux';

import {useAdsVisible} from 'src/features/ads/hooks/useAdsVisible';
import {
	premiumReducer,
	purchaseSucceeded,
} from 'src/features/premium/context/premiumSlice';

// Mock adsConfig: force ADS_ENABLED to true (the ads Play build) so the
// gate reduces to `!premiumUnlocked`. In the real test environment
// `process.env.ADS_ENABLED` is unset, which makes `ADS_ENABLED` falsy and
// the hook always return false — this mock lets us exercise the premium
// branch of the gate.
jest.mock('src/features/ads/config/adsConfig', () => ({
	ADS_ENABLED: true,
	BANNER_AD_UNIT_ID: 'test-ad-unit',
}));

const configureTestStore = () =>
	configureStore({reducer: {premium: premiumReducer}});

const createWrapper = (store: ReturnType<typeof configureTestStore>) =>
	function Wrapper({children}: {children: React.ReactNode}) {
		return <Provider store={store}>{children}</Provider>;
	};

describe('useAdsVisible (ads gate)', () => {
	it('shows ads when the user has not unlocked premium', () => {
		const store = configureTestStore();
		const {result} = renderHook(() => useAdsVisible(), {
			wrapper: createWrapper(store),
		});
		expect(result.current).toBe(true);
	});

	it('hides ads once premium is unlocked', () => {
		const store = configureTestStore();
		store.dispatch(purchaseSucceeded());
		expect(store.getState().premium.unlocked).toBe(true);

		const {result} = renderHook(() => useAdsVisible(), {
			wrapper: createWrapper(store),
		});
		expect(result.current).toBe(false);
	});
});
