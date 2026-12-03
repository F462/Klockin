import {configureStore} from '@reduxjs/toolkit';

import {
	billingAvailabilitySet,
	checkingFinished,
	checkingStarted,
	errorCleared,
	premiumReducer,
	purchaseFailed,
	purchaseStarted,
	purchaseSucceeded,
} from 'src/features/premium/context/premiumSlice';

const configureTestStore = () =>
	configureStore({reducer: {premium: premiumReducer}});

describe('premiumSlice', () => {
	describe('billingAvailabilitySet', () => {
		it('marks billing as available', () => {
			const store = configureTestStore();
			store.dispatch(billingAvailabilitySet({available: true}));
			expect(store.getState().premium.available).toBe(true);
		});

		it('forces unlocked and purchasing off when billing is unavailable', () => {
			const store = configureTestStore();
			// Simulate a previously purchased (unlocked) state.
			store.dispatch(purchaseSucceeded());
			expect(store.getState().premium.unlocked).toBe(true);

			// Toggling availability off (e.g. ad-free build) must reset
			// the entitlement so ads are never shown as removed.
			store.dispatch(billingAvailabilitySet({available: false}));
			expect(store.getState().premium.available).toBe(false);
			expect(store.getState().premium.unlocked).toBe(false);
			expect(store.getState().premium.purchasing).toBe(false);
		});
	});

	describe('checkingStarted / checkingFinished', () => {
		it('tracks the in-flight check and clears the previous error', () => {
			const store = configureTestStore();
			store.dispatch(purchaseFailed({error: 'Something broke'}));
			expect(store.getState().premium.error).toBe('Something broke');

			store.dispatch(checkingStarted());
			expect(store.getState().premium.checking).toBe(true);
			expect(store.getState().premium.error).toBeNull();
		});

		it('records the restore result', () => {
			const store = configureTestStore();
			store.dispatch(checkingStarted());
			store.dispatch(checkingFinished({unlocked: true}));
			expect(store.getState().premium.checking).toBe(false);
			expect(store.getState().premium.unlocked).toBe(true);
		});
	});

	describe('purchaseStarted / purchaseSucceeded / purchaseFailed', () => {
		it('tracks the in-flight purchase', () => {
			const store = configureTestStore();
			store.dispatch(purchaseStarted());
			expect(store.getState().premium.purchasing).toBe(true);
			expect(store.getState().premium.error).toBeNull();
		});

		it('unlocks on success', () => {
			const store = configureTestStore();
			store.dispatch(purchaseStarted());
			store.dispatch(purchaseSucceeded());
			expect(store.getState().premium.purchasing).toBe(false);
			expect(store.getState().premium.unlocked).toBe(true);
			expect(store.getState().premium.error).toBeNull();
		});

		it('records the error on failure', () => {
			const store = configureTestStore();
			store.dispatch(purchaseStarted());
			store.dispatch(purchaseFailed({error: 'Purchase cancelled.'}));
			expect(store.getState().premium.purchasing).toBe(false);
			expect(store.getState().premium.unlocked).toBe(false);
			expect(store.getState().premium.error).toBe('Purchase cancelled.');
		});
	});

	describe('errorCleared', () => {
		it('clears the stored error', () => {
			const store = configureTestStore();
			store.dispatch(purchaseFailed({error: 'Something broke'}));
			store.dispatch(errorCleared());
			expect(store.getState().premium.error).toBeNull();
		});
	});
});
