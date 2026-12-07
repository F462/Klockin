import AsyncStorage from '@react-native-async-storage/async-storage';
import {
	combineReducers,
	configureStore,
	createListenerMiddleware,
	TypedStartListening,
	UnknownAction,
} from '@reduxjs/toolkit';
// it is needed to be imported here for the actual definition
// eslint-disable-next-line no-restricted-imports
import {TypedUseSelectorHook, useDispatch, useSelector} from 'react-redux';
import {
	FLUSH,
	PAUSE,
	PERSIST,
	persistReducer,
	persistStore,
	PURGE,
	REGISTER,
	REHYDRATE,
} from 'redux-persist';

import {userLoggedOut} from 'src/features/account/context/accountActions';
import {accountReducer} from 'src/features/account/context/accountSlice';
import {activeTimesheetReducer} from 'src/features/activeTimesheet/context/activeTimesheetSlice';
import {activitiesReducer} from 'src/features/activities/context/activitiesSlice';
import {appStateReducer} from 'src/features/appState/context/appStateSlice';
import {backupDataImported} from 'src/features/backup/context/backupActions';
import {colorsReducer} from 'src/features/colors/context/colorsSlice';
import {customersReducer} from 'src/features/customers/context/customersSlice';
import {createLoggingMiddleware} from 'src/features/logging/middleware/middleware';
import {networkReducer} from 'src/features/network/context/networkSlice';
import {nfcReducer} from 'src/features/nfc/context/nfcSlice';
import {onboardingReducer} from 'src/features/onboarding/context/onboardingSlice';
import {overviewReducer} from 'src/features/overview/context/overviewSlice';
import {premiumReducer} from 'src/features/premium/context/premiumSlice';
import {projectsReducer} from 'src/features/projects/context/projectsSlice';
import {rolesReducer} from 'src/features/roles/context/rolesSlice';
import {settingsReducer} from 'src/features/settings/context/settingsSlice';
import {ResetSyncStateTransform} from 'src/features/synchronization/context/ResetSyncStateTransform';
import {synchronizationReducer} from 'src/features/synchronization/context/synchronizationSlice';
import {SyncState} from 'src/features/synchronization/types';
import {tagsReducer} from 'src/features/tags/context/tagsSlice';
import {teamsReducer} from 'src/features/teams/context/teamsSlice';
import {
	timesheetsReducer,
	timesheetsUpdated,
} from 'src/features/timesheets/context/timesheetsSlice';
import {usersReducer} from 'src/features/users/context/usersSlice';
import {startRootListener} from '../middleware/rootListener';
import {migrate, STORE_VERSION} from './migrations';

const persistConfig = {
	key: 'root',
	version: STORE_VERSION,
	// Migrates any persisted state from an older schema version up to
	// STORE_VERSION on rehydration. Currently a no-op; see './migrations'.
	migrate,
	// Disable the rehydration timeout. redux-persist schedules a setTimeout for
	// this timeout when persistStore runs, and that timer is never cleaned up,
	// which keeps the Jest worker process alive (test leak). Rehydration itself
	// is driven by the storage promise chain, so this only removes the redundant
	// timeout safety net.
	timeout: 0,
	storage: AsyncStorage,
	// The overview is derived from the timesheets and the settings, so it is
	// not persisted; it is re-calculated from the persisted timesheets on
	// start-up.
	blacklist: ['appState', 'network', 'overview'],
	transforms: [ResetSyncStateTransform],
};

const appReducer = combineReducers({
	account: accountReducer,
	activeTimesheet: activeTimesheetReducer,
	activities: activitiesReducer,
	appState: appStateReducer,
	colors: colorsReducer,
	customers: customersReducer,
	network: networkReducer,
	nfc: nfcReducer,
	onboarding: onboardingReducer,
	overview: overviewReducer,
	premium: premiumReducer,
	projects: projectsReducer,
	roles: rolesReducer,
	settings: settingsReducer,
	synchronization: synchronizationReducer,
	tags: tagsReducer,
	teams: teamsReducer,
	timesheets: timesheetsReducer,
	users: usersReducer,
});

export const rootReducer = (
	state: ReturnType<typeof appReducer> | undefined,
	action: UnknownAction,
) => {
	if (action.type === userLoggedOut.type) {
		return appReducer(undefined, action);
	}
	if (backupDataImported.match(action)) {
		const defaults = appReducer(undefined, action);
		const importedData = action.payload;
		const synchronization = {
			...importedData.synchronization,
			timesheets: Object.fromEntries(
				Object.entries(importedData.synchronization.timesheets).map(
					([id, syncState]) => [
						id,
						syncState === SyncState.RUNNING ? SyncState.NOT_STARTED : syncState,
					],
				),
			),
		};

		return appReducer(
			{
				...defaults,
				...state,
				...importedData,
				overview: null,
				settings: {
					...defaults.settings,
					...importedData.settings,
					workContractHoursSyncWaiting: false,
					workContractHoursSyncInProgress: false,
				},
				synchronization,
			},
			action,
		);
	}

	return appReducer(state, action);
};

const persistedReducer = persistReducer(persistConfig, rootReducer);

const listenerMiddleware = createListenerMiddleware();
const middlewares = [
	createLoggingMiddleware({
		ignoredPayload: [timesheetsUpdated.type],
	}),
	listenerMiddleware.middleware,
];

export const store = configureStore({
	reducer: persistedReducer,
	middleware: (getDefaultMiddleware) =>
		getDefaultMiddleware({
			serializableCheck: {
				// ignore redux persist actions in serializable check
				ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
			},
		}).concat(middlewares),
});

export const persistor = persistStore(store, null, () => {});

export const waitForStoreRehydration = () =>
	new Promise<void>((resolve) => {
		if (persistor.getState().bootstrapped) {
			resolve();
			return;
		}
		const unsubscribe = persistor.subscribe(() => {
			if (persistor.getState().bootstrapped) {
				unsubscribe();
				resolve();
			}
		});
	});

type AppStore = typeof store;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
export type AppStartListening = TypedStartListening<RootState, AppDispatch>;

const startListening = listenerMiddleware.startListening as AppStartListening;
startRootListener(startListening);
