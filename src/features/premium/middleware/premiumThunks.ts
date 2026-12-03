import {createAppAsyncThunk} from 'src/features/data/middleware/createAppAsyncThunk';
import {billingProvider} from '../billing/getBillingProvider';
import {
	billingAvailabilitySet,
	checkingFinished,
	checkingStarted,
	purchaseFailed,
	purchaseStarted,
	purchaseSucceeded,
} from '../context/premiumSlice';

const describeError = (error: unknown): string =>
	error instanceof Error && error.message !== ''
		? error.message
		: 'Something went wrong. Please try again.';

/**
 * Verifies (or restores) a previously purchased premium entitlement.
 *
 * Dispatches the availability and checking-state transitions and returns
 * `true` when the user holds the entitlement. Safe to call repeatedly — it is
 * idempotent and cheap when billing is unavailable (ad-free builds).
 */
export const verifyPremium = createAppAsyncThunk<boolean, void>(
	'premium/verifyPremium',
	async (_arg, {dispatch}) => {
		const available = billingProvider.available;
		dispatch(billingAvailabilitySet({available}));
		if (!available) {
			return false;
		}

		dispatch(checkingStarted());
		try {
			const unlocked = await billingProvider.restore();
			dispatch(checkingFinished({unlocked}));
			return unlocked;
		} catch (error) {
			dispatch(checkingFinished({unlocked: false}));
			throw error;
		}
	},
);

/**
 * Starts the one-time "remove ads" purchase flow.
 *
 * Resolves once the platform reports success; on cancellation or failure the
 * `purchaseFailed` action is dispatched (with a user-facing message) and the
 * thunk rejects, so the UI can surface a retry.
 */
export const purchasePremium = createAppAsyncThunk<void, void>(
	'premium/purchasePremium',
	async (_arg, {dispatch}) => {
		if (!billingProvider.available) {
			throw new Error('In-app purchases are unavailable in this build.');
		}

		dispatch(purchaseStarted());
		try {
			const succeeded = await billingProvider.purchase();
			if (succeeded) {
				dispatch(purchaseSucceeded());
			} else {
				dispatch(purchaseFailed({error: 'Purchase cancelled.'}));
			}
		} catch (error) {
			dispatch(purchaseFailed({error: describeError(error)}));
			throw error;
		}
	},
);
