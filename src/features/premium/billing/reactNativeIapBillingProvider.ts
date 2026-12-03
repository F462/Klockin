import type {EventSubscription, Purchase} from 'react-native-iap';
import {
	endConnection,
	finishTransaction,
	getAvailablePurchases,
	initConnection,
	purchaseErrorListener,
	purchaseUpdatedListener,
	requestPurchase,
} from 'react-native-iap';

import {PREMIUM_PRODUCT_ID} from '../types';
import type {BillingProvider} from './BillingProvider';

let connected = false;
let updatedSubscription: EventSubscription | null = null;
let errorSubscription: EventSubscription | null = null;

const ensureConnected = async (): Promise<boolean> => {
	if (connected) {
		return true;
	}
	connected = await initConnection();
	return connected;
};

const findPremium = (purchases: Purchase[]): Purchase | undefined =>
	purchases.find((purchase) => purchase.productId === PREMIUM_PRODUCT_ID);

/**
 * Finalize a completed purchase so Android does not auto-refund within 3 days
 * and iOS does not replay it on the next launch (see the `react-native-iap`
 * `finishTransaction` docs). Failure to finalize is non-fatal: the entitlement
 * is still verifiable on the next `getAvailablePurchases` call.
 */
const finish = (purchase: Purchase): Promise<unknown> =>
	finishTransaction({purchase, isConsumable: false}).catch((error) => {
		console.warn('[premium] failed to finalize the transaction', error);
	});

const clearSubscriptions = () => {
	updatedSubscription?.remove();
	errorSubscription?.remove();
	updatedSubscription = null;
	errorSubscription = null;
};

/**
 * `react-native-iap`-backed billing provider for the **ads** Play build.
 *
 * Handles the one-time "remove ads" premium entitlement:
 *  - `restore()` verifies a held entitlement via `getAvailablePurchases`.
 *  - `purchase()` starts the Play billing sheet via `requestPurchase` and
 *    resolves when the `purchaseUpdatedListener` / `purchaseErrorListener`
 *    events report the outcome — the library is *event-based*, so the result
 *    is **not** the return value of `requestPurchase`.
 *
 * Only used when `ADS_ENABLED === true` (see {@link getBillingProvider}); in
 * ad-free builds Metro bundles the no-op stub for `react-native-iap` instead
 * (see `metro.config.js` / `android/settings.gradle`), so this module never
 * runs.
 */
export const reactNativeIapBillingProvider: BillingProvider = {
	available: true,

	async restore() {
		if (!(await ensureConnected())) {
			return false;
		}
		const premium = findPremium(await getAvailablePurchases());
		if (premium) {
			void finish(premium);
			return true;
		}
		return false;
	},

	async purchase() {
		if (!(await ensureConnected())) {
			throw new Error('Could not connect to the store.');
		}
		return await new Promise<boolean>((resolve) => {
			let settled = false;
			const settle = (value: boolean) => {
				if (settled) {
					return;
				}
				settled = true;
				clearSubscriptions();
				resolve(value);
			};

			updatedSubscription = purchaseUpdatedListener((purchase) => {
				if (purchase.productId !== PREMIUM_PRODUCT_ID) {
					return;
				}
				void finish(purchase);
				settle(true);
			});

			errorSubscription = purchaseErrorListener((error) => {
				console.warn('[premium] purchase failed', error);
				settle(false);
			});

			void requestPurchase({
				request: {
					google: {skus: [PREMIUM_PRODUCT_ID]},
					apple: {sku: PREMIUM_PRODUCT_ID},
				},
				type: 'in-app',
			}).catch((error) => {
				console.warn('[premium] could not start the purchase', error);
				settle(false);
			});
		});
	},

	dispose: () => {
		clearSubscriptions();
		void endConnection().catch(() => undefined);
		connected = false;
	},
};
