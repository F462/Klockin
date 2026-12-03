import {createSlice, PayloadAction} from '@reduxjs/toolkit';

import type {PremiumState} from '../types';

const initialState: PremiumState = {
	available: false,
	unlocked: false,
	checking: false,
	purchasing: false,
	error: null,
};

const premiumSlice = createSlice({
	name: 'premium',
	initialState,
	reducers: {
		/**
		 * Records whether billing (in-app purchases) is available in this
		 * build. When it is *not* available (ad-free build, `ADS_ENABLED`
		 * `false`), the entitlement is forced off: ads are already removed at
		 * build time, so the premium must never appear unlocked.
		 */
		billingAvailabilitySet: (
			state,
			{payload: {available}}: PayloadAction<{available: boolean}>,
		) => {
			state.available = available;
			if (!available) {
				state.unlocked = false;
				state.purchasing = false;
			}
		},
		checkingStarted: (state) => {
			state.checking = true;
			state.error = null;
		},
		checkingFinished: (
			state,
			{payload: {unlocked}}: PayloadAction<{unlocked: boolean}>,
		) => {
			state.checking = false;
			state.unlocked = unlocked;
		},
		purchaseStarted: (state) => {
			state.purchasing = true;
			state.error = null;
		},
		purchaseSucceeded: (state) => {
			state.purchasing = false;
			state.unlocked = true;
			state.error = null;
		},
		purchaseFailed: (
			state,
			{payload: {error}}: PayloadAction<{error: string}>,
		) => {
			state.purchasing = false;
			state.error = error;
		},
		errorCleared: (state) => {
			state.error = null;
		},
	},
});

export const {
	billingAvailabilitySet,
	checkingStarted,
	checkingFinished,
	purchaseStarted,
	purchaseSucceeded,
	purchaseFailed,
	errorCleared,
} = premiumSlice.actions;

export const premiumReducer = premiumSlice.reducer;
