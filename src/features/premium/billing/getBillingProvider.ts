import {ADS_ENABLED} from 'src/features/ads/config/adsConfig';
import type {BillingProvider} from './BillingProvider';
import {noopBillingProvider} from './noopBillingProvider';
import {reactNativeIapBillingProvider} from './reactNativeIapBillingProvider';

/**
 * Returns the billing provider appropriate for the current build.
 *
 * The premium unlock only applies to the **ads** Play build
 * (`ADS_ENABLED === true`). In ad-free builds (`ADS_ENABLED === false`) the
 * entitlement is moot — ads are already removed at build time — so the no-op
 * provider is returned and the premium UI is hidden.
 *
 * `ADS_ENABLED` is a compile-time constant inlined by
 * `babel-plugin-inline-ads-flag`, so the dead branch is eliminated at bundle
 * time.
 */
export const getBillingProvider = (): BillingProvider =>
	ADS_ENABLED ? reactNativeIapBillingProvider : noopBillingProvider;

/**
 * The singleton billing provider for this build, resolved once at module
 * load. Injected into the thunks; swap via `getBillingProvider()` in tests.
 */
export const billingProvider: BillingProvider = getBillingProvider();
