import {configureStore} from '@reduxjs/toolkit';
import {act, render} from '@testing-library/react-native';
import React from 'react';
import {PaperProvider} from 'react-native-paper';
import {Provider} from 'react-redux';

import {userLoggedIn} from 'src/features/account/context/accountActions';
import {accountReducer} from 'src/features/account/context/accountSlice';
import {appStateReducer} from 'src/features/appState/context/appStateSlice';
import {customersReducer} from 'src/features/customers/context/customersSlice';
import {
	internetReachabilityChanged,
	networkReducer,
} from 'src/features/network/context/networkSlice';
import {projectsReducer} from 'src/features/projects/context/projectsSlice';
import {settingsReducer} from 'src/features/settings/context/settingsSlice';
import {SynchronizationIndicator} from 'src/features/synchronization/components/SynchronizationIndicator';
import {
	synchronizationReducer,
	timesheetDeletionFailed,
	timesheetDeletionQueued,
	timesheetDeletionStarted,
	timesheetDeletionSynced,
} from 'src/features/synchronization/context/synchronizationSlice';
import {tagsReducer} from 'src/features/tags/context/tagsSlice';
import {usersReducer} from 'src/features/users/context/usersSlice';

jest.mock('src/features/navigation/context/hooks', () => ({
	useAppNavigation: () => ({navigate: jest.fn()}),
}));

jest.mock('src/features/synchronization/components/SynchronizeModal', () => ({
	SynchronizeModal: () => null,
}));

const createTestStore = () =>
	configureStore({
		reducer: {
			account: accountReducer,
			appState: appStateReducer,
			customers: customersReducer,
			network: networkReducer,
			projects: projectsReducer,
			settings: settingsReducer,
			synchronization: synchronizationReducer,
			tags: tagsReducer,
			users: usersReducer,
		},
	});

describe('SynchronizationIndicator', () => {
	it('shows deletion sync progress, pending/failed state, and synced state', () => {
		const store = createTestStore();
		store.dispatch(userLoggedIn('https://example.com'));
		store.dispatch(internetReachabilityChanged(true));

		const {getByText} = render(
			<Provider store={store}>
				<PaperProvider>
					<SynchronizationIndicator />
				</PaperProvider>
			</Provider>,
		);

		expect(
			getByText('cloud-check-outline', {includeHiddenElements: true}),
		).toBeTruthy();

		act(() => {
			store.dispatch(timesheetDeletionQueued(42));
		});
		expect(
			getByText('cloud-upload-outline', {includeHiddenElements: true}),
		).toBeTruthy();

		act(() => {
			store.dispatch(timesheetDeletionStarted(42));
		});
		expect(getByText('cloud-sync', {includeHiddenElements: true})).toBeTruthy();

		act(() => {
			store.dispatch(timesheetDeletionFailed(42));
		});
		expect(
			getByText('cloud-upload-outline', {includeHiddenElements: true}),
		).toBeTruthy();

		act(() => {
			store.dispatch(timesheetDeletionSynced(42));
		});
		expect(
			getByText('cloud-check-outline', {includeHiddenElements: true}),
		).toBeTruthy();
	});
});
