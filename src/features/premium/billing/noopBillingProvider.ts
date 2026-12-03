import type {BillingProvider} from './BillingProvider';

/**
 * Billing provider for **ad-free builds** (`ADS_ENABLED=false`, e.g. F-Droid)
 * and test environments. In-app purchases do not apply here: ads are already
 * removed at build time, so there is nothing to unlock. The premium UI is
 * hidden when `available` is `false`, so `restore`/`purchase` are never
 * called — they exist only to satisfy the {@link BillingProvider} contract.
 */
export const noopBillingProvider: BillingProvider = {
	available: false,
	restore: async () => false,
	purchase: async () => {
		throw new Error('In-app purchases are unavailable in this build.');
	},
};
