'use strict';

/**
 * No-op stand-in for `react-native-iap`, bundled *instead of* the real
 * package in **ad-free builds** (`ADS_ENABLED=false`).
 *
 * Metro redirects the `react-native-iap` module to this stub (see
 * `metro.config.js`) and Gradle strips it from native autolinking (see
 * `android/settings.gradle`), so no Google Play Billing code ends up in the
 * ad-free APK — keeping F-Droid builds free of Google Play dependencies.
 *
 * In-app purchases do not apply in ad-free builds (ads are already removed at
 * build time), so the premium feature is disabled and none of these functions
 * is ever called. They exist only so the module graph resolves and bundles
 * cleanly with no billing code. The real (typed) `react-native-iap` is always
 * used for TypeScript; this stub is a Metro/runtime concern only.
 */

type Listener = (value: unknown) => void;
type Subscription = {remove: () => void};

const noopListener = (_listener?: Listener): Subscription => ({
	remove: () => undefined,
});

export const initConnection = async (): Promise<boolean> => false;
export const endConnection = async (): Promise<boolean> => false;
export const requestPurchase = async (): Promise<unknown> => undefined;
export const getAvailablePurchases = async (): Promise<unknown[]> => [];
export const finishTransaction = async (): Promise<unknown> => undefined;
export const restorePurchases = async (): Promise<void> => undefined;
export const purchaseUpdatedListener = noopListener;
export const purchaseErrorListener = noopListener;
