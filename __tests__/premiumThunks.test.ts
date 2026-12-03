import {configureStore} from '@reduxjs/toolkit';

import type {AppDispatch} from 'src/features/data/context/store';
import {billingProvider} from 'src/features/premium/billing/getBillingProvider';
import {premiumReducer} from 'src/features/premium/context/premiumSlice';
import {
	purchasePremium,
	verifyPremium,
} from 'src/features/premium/middleware/premiumThunks';

// The mock factory must be self-contained (jest hoists it above imports and
// `const` declarations), so the mock functions are created inline and accessed
// through the module export below.
jest.mock('src/features/premium/billing/getBillingProvider', () => ({
	billingProvider: {
		available: false,
		restore: jest.fn(),
		purchase: jest.fn(),
		dispose: jest.fn(),
	},
}));

const mockProvider = billingProvider as jest.Mocked<{
	available: boolean;
	restore: () => Promise<boolean>;
	purchase: () => Promise<boolean>;
	dispose: () => void;
}>;

const configureTestStore = () =>
	configureStore({reducer: {premium: premiumReducer}});

type TestStore = Omit<ReturnType<typeof configureTestStore>, 'dispatch'> & {
	dispatch: AppDispatch;
};

describe('premium thunks', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockProvider.available = false;
	});

	describe('verifyPremium', () => {
		it('is a no-op when billing is unavailable (ad-free build)', async () => {
			const store = configureTestStore() as TestStore;
			const result = await store.dispatch(verifyPremium());

			expect(result.payload).toBe(false);
			expect(store.getState().premium.available).toBe(false);
			expect(store.getState().premium.unlocked).toBe(false);
			expect(mockProvider.restore).not.toHaveBeenCalled();
		});

		it('restores a held entitlement when billing is available', async () => {
			mockProvider.available = true;
			mockProvider.restore.mockResolvedValue(true);
			const store = configureTestStore() as TestStore;

			const result = await store.dispatch(verifyPremium());

			expect(result.payload).toBe(true);
			expect(store.getState().premium.available).toBe(true);
			expect(store.getState().premium.unlocked).toBe(true);
			expect(store.getState().premium.checking).toBe(false);
			expect(mockProvider.restore).toHaveBeenCalledTimes(1);
		});

		it('reports no entitlement when restore finds nothing', async () => {
			mockProvider.available = true;
			mockProvider.restore.mockResolvedValue(false);
			const store = configureTestStore() as TestStore;

			const result = await store.dispatch(verifyPremium());

			expect(result.payload).toBe(false);
			expect(store.getState().premium.unlocked).toBe(false);
		});

		it('rethrows when the restore call fails', async () => {
			mockProvider.available = true;
			mockProvider.restore.mockRejectedValue(new Error('boom'));
			const store = configureTestStore() as TestStore;

			const result = await store.dispatch(verifyPremium());

			expect(result.meta.requestStatus).toBe('rejected');
			expect(store.getState().premium.unlocked).toBe(false);
			expect(store.getState().premium.checking).toBe(false);
		});
	});

	describe('purchasePremium', () => {
		it('rejects when billing is unavailable', async () => {
			const store = configureTestStore() as TestStore;

			const result = await store.dispatch(purchasePremium());

			expect(result.meta.requestStatus).toBe('rejected');
			expect(store.getState().premium.unlocked).toBe(false);
			expect(mockProvider.purchase).not.toHaveBeenCalled();
		});

		it('unlocks on a successful purchase', async () => {
			mockProvider.available = true;
			mockProvider.purchase.mockResolvedValue(true);
			const store = configureTestStore() as TestStore;

			const result = await store.dispatch(purchasePremium());

			expect(result.meta.requestStatus).toBe('fulfilled');
			expect(store.getState().premium.unlocked).toBe(true);
			expect(store.getState().premium.purchasing).toBe(false);
			expect(store.getState().premium.error).toBeNull();
			expect(mockProvider.purchase).toHaveBeenCalledTimes(1);
		});

		it('records a cancellation when the store returns false', async () => {
			mockProvider.available = true;
			mockProvider.purchase.mockResolvedValue(false);
			const store = configureTestStore() as TestStore;

			const result = await store.dispatch(purchasePremium());

			expect(result.meta.requestStatus).toBe('fulfilled');
			expect(store.getState().premium.unlocked).toBe(false);
			expect(store.getState().premium.purchasing).toBe(false);
			expect(store.getState().premium.error).toBe('Purchase cancelled.');
		});

		it('records and rethrows when the store throws', async () => {
			mockProvider.available = true;
			mockProvider.purchase.mockRejectedValue(
				new Error('Store connection failed'),
			);
			const store = configureTestStore() as TestStore;

			const result = await store.dispatch(purchasePremium());

			expect(result.meta.requestStatus).toBe('rejected');
			expect(store.getState().premium.purchasing).toBe(false);
			expect(store.getState().premium.error).toBe('Store connection failed');
		});
	});
});
