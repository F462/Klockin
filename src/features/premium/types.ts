/**
 * State of the "premium" (ad-free) entitlement.
 *
 * The premium entitlement is a one-time in-app purchase that removes the
 * in-app banner ads in the **ads** Play build. It is irrelevant in ad-free
 * builds (`ADS_ENABLED=false`, e.g. F-Droid), where ads are already removed at
 * build time and `available` stays `false`.
 */
export type PremiumState = {
	/**
	 * Whether in-app purchases (the premium unlock) are available in this
	 * build. `false` in ad-free builds (`ADS_ENABLED=false`) and in test
	 * environments, where the entitlement is moot and the premium UI is
	 * hidden.
	 */
	available: boolean;
	/** Whether the premium (ad-free) entitlement is currently active. */
	unlocked: boolean;
	/** An entitlement check / restore is in flight. */
	checking: boolean;
	/** A purchase is in flight. */
	purchasing: boolean;
	/** The last error from a purchase or restore, if any. */
	error: string | null;
};

/**
 * The in-app purchase product id for the one-time "remove ads" premium
 * entitlement.
 *
 * This must match the non-consumable product id created in
 * **Google Play Console** (and, for the App Store, App Store Connect). Create
 * a single *in-app product* (not a subscription) with exactly this id before
 * shipping the ads Play build.
 *
 * @see https://play.google.com/console/develop/distribution/products
 */
export const PREMIUM_PRODUCT_ID = 'klockin_premium';
