import {appBecameActive} from 'src/features/appState/context/appStateSlice';
import {AppStartListening} from 'src/features/data/context/store';
import {verifyPremium} from './premiumThunks';

/**
 * Re-verifies the premium entitlement whenever the app becomes active, so a
 * purchase made on another device — or a restored one — is reflected without a
 * full app restart. The thunk is a no-op in ad-free builds (billing
 * unavailable), so this is safe everywhere.
 */
export const startPremiumListeners = (startListening: AppStartListening) => {
	startListening({
		actionCreator: appBecameActive,
		effect: async (_action, listenerApi) => {
			await listenerApi
				.dispatch(verifyPremium())
				.unwrap()
				.catch((error) => {
					console.warn('Premium verification failed:', error);
				});
		},
	});
};
