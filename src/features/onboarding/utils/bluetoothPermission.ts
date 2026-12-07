import {NativeModules, Platform} from 'react-native';

interface NativeBluetoothPermission {
	hasPermission: () => Promise<boolean>;
	shouldShowRationale: () => Promise<boolean>;
	request: () => Promise<boolean>;
}

const getNativeBluetoothPermission = (): NativeBluetoothPermission | null =>
	Platform.OS === 'android'
		? ((NativeModules.BluetoothPermission as
				NativeBluetoothPermission | undefined) ?? null)
		: null;

/**
 * Whether the BLUETOOTH_CONNECT permission (used to bridge timesheet state to
 * the Wear OS companion app) is available. Always `true` on non-Android, so
 * callers don't need platform checks.
 */
export const hasBluetoothPermission = async (): Promise<boolean> =>
	(getNativeBluetoothPermission()?.hasPermission() ??
		Promise.resolve(true)) as Promise<boolean>;

/**
 * Whether the system should show an additional explanation before the
 * permission prompt (i.e. the user denied once but didn't permanently deny).
 * Always `false` on non-Android.
 */
export const shouldShowBluetoothRationale = async (): Promise<boolean> =>
	(getNativeBluetoothPermission()?.shouldShowRationale() ??
		Promise.resolve(false)) as Promise<boolean>;

/**
 * Shows the system prompt and resolves with the granted state. No-ops on
 * non-Android.
 */
export const requestBluetoothPermission = async (): Promise<boolean> =>
	(getNativeBluetoothPermission()?.request() ??
		Promise.resolve(true)) as Promise<boolean>;
