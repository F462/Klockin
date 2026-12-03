/**
 * Abstraction over the platform billing (in-app purchase) implementation.
 *
 * Isolating the billing SDK behind this interface keeps the premium feature
 * (slice, thunks, UI) testable with a fake provider, and lets the concrete
 * `react-native-iap` provider be swapped for a no-op in ad-free builds (where
 * the entitlement is moot) without touching the feature code.
 */
export interface BillingProvider {
	/**
	 * Whether in-app purchases are supported in the current build/platform.
	 * `false` in ad-free builds (`ADS_ENABLED=false`) and test environments,
	 * where the premium UI is hidden and no purchase can be made.
	 */
	readonly available: boolean;
	/**
	 * Verify or restore a previously purchased premium entitlement.
	 * @returns `true` when the user holds the premium entitlement.
	 */
	restore(): Promise<boolean>;
	/**
	 * Start the premium purchase flow (a platform payment sheet).
	 * @returns `true` when the purchase completed successfully, `false` when it
	 *   was cancelled.
	 * @throws When the purchase cannot be started (e.g. billing unavailable).
	 */
	purchase(): Promise<boolean>;
	/** Release native billing resources (connection, listeners). */
	dispose?(): void;
}
