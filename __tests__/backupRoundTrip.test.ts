import {NativeModules} from 'react-native';

import {backupDataImported} from 'src/features/backup/context/backupActions';
import {buildBackupPayload} from 'src/features/backup/utils/buildBackupPayload';
import {parseBackupPayload} from 'src/features/backup/utils/parseBackupPayload';
import type {RootState} from 'src/features/data/context/store';
import {rootReducer} from 'src/features/data/context/store';
import {SyncState} from 'src/features/synchronization/types';

NativeModules.WidgetBridge = {
	appName: 'Klockin',
	versionName: '1.2.3',
	versionCode: '42',
	deviceModel: 'Test Device',
	systemName: 'Android',
	systemVersion: '14',
};

const exportTimestamp = '2026-11-05T12:00:00.000Z';

/**
 * Builds a realistic application state with meaningful data in every slice
 * that is part of a backup, starting from the store's real initial state so
 * all shapes match what the app actually produces.
 */
const makeState = (): RootState => {
	const base = rootReducer(undefined, {type: 'init'}) as RootState;

	return {
		...base,
		account: {
			serverUrl: 'https://kimai.example.com',
			currentRoles: ['admin', 'manager'],
		},
		activeTimesheet: {activeTimesheetId: 'local-1'},
		activities: {
			activities: {
				7: {
					id: 7,
					name: 'Development',
					number: '7',
					comment: null,
					visible: true,
					billable: true,
					currency: 'EUR',
					metaFields: [],
					teams: [],
					color: null,
				},
			},
			selectedActivityId: 7,
		},
		customers: {
			customers: {
				3: {
					id: 3,
					name: 'Acme Corp',
					number: '3',
					comment: null,
					country: 'DE',
					language: 'en',
					visible: true,
					billable: true,
					currency: 'EUR',
					metaFields: [],
					teams: [],
					color: null,
				},
			},
			selectedCustomerId: 3,
		},
		nfc: {
			tags: {'nfc-1': {id: 'nfc-1', name: 'Desk badge'}},
			isScanning: false,
		},
		onboarding: {hasDevelopmentWarningBeenShown: true},
		projects: {
			projects: {
				5: {
					parentTitle: 'Acme Corp',
					customer: 3,
					id: 5,
					name: 'Klockin',
					start: null,
					end: null,
					lockedUntil: null,
					comment: null,
					visible: true,
					billable: true,
					globalActivities: true,
					number: '5',
					color: null,
					metaFields: [],
					teams: [],
				},
			},
			selectedProjectId: 5,
		},
		settings: {
			...base.settings,
			appTheme: 'dark',
			isDarkOledEnabled: true,
			automaticBackupIntervalDays: 7,
			lastAutomaticBackupAt: 1_700_000_000_000,
		},
		synchronization: {
			timesheets: {'local-1': SyncState.DONE},
			errors: {},
		},
		timesheets: {
			timesheets: {
				'local-1': {
					id: 'local-1',
					begin: '2026-11-05T09:00:00.000Z',
					end: '2026-11-05T10:00:00.000Z',
				},
			},
			timesheetIdTable: {'local-1': 1234},
		},
	} as RootState;
};

describe('offline backup round-trip', () => {
	it('restores exactly the data that was stored', () => {
		const state = makeState();

		// Export: build the payload and serialize it exactly as `exportData`
		// does before handing it to the native storage.
		const payload = buildBackupPayload(state, exportTimestamp);
		const stored = JSON.stringify(payload, null, 2);

		// Import: parse the stored contents exactly as `importData` does.
		const {data} = parseBackupPayload(stored);

		expect(data).toEqual(payload.data);
	});

	it('restores every backed-up slice into a fresh store', () => {
		const state = makeState();

		// Simulate the full offline workflow: save, then load on a fresh
		// installation (initial state) and restore through the real reducer.
		const stored = JSON.stringify(
			buildBackupPayload(state, exportTimestamp),
			null,
			2,
		);
		const {data} = parseBackupPayload(stored);
		const restored = rootReducer(
			rootReducer(undefined, {type: 'init'}),
			backupDataImported(data),
		);

		for (const slice of [
			'account',
			'activeTimesheet',
			'activities',
			'customers',
			'nfc',
			'onboarding',
			'projects',
			'settings',
			'synchronization',
			'timesheets',
		] as const) {
			expect(restored[slice]).toEqual(state[slice]);
		}
	});
});
