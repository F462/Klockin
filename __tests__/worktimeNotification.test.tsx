import {configureStore} from '@reduxjs/toolkit';
import {act, render, waitFor} from '@testing-library/react-native';
import dayjs from 'dayjs';
import React from 'react';
import notifications from 'react-native-notify-kit';
import {Provider} from 'react-redux';

import {
	activeTimesheetReducer,
	newTimesheetStarted,
} from 'src/features/activeTimesheet/context/activeTimesheetSlice';
import type {AppDispatch} from 'src/features/data/context/store';
import {
	dailyWorkingHoursNotificationDelivered,
	settingsReducer,
} from 'src/features/settings/context/settingsSlice';
import {SettingsState} from 'src/features/settings/types';
import {DailyWorkingHoursNotificationIntegration} from 'src/features/timesheets/components/WorktimeNotificationIntegration';
import {
	timesheetsReducer,
	timesheetsUpdated,
} from 'src/features/timesheets/context/timesheetsSlice';
import {Timesheet} from 'src/features/timesheets/types';

const displayNotification = jest.mocked(notifications.displayNotification);
const createTriggerNotification = jest.mocked(
	notifications.createTriggerNotification,
);
const getDisplayedNotifications = jest.mocked(
	notifications.getDisplayedNotifications,
);

// Computed lazily so that it reflects the fake system time set in beforeEach.
const todayKey = () => dayjs().format('YYYY-MM-DD');

type TestStore = Omit<
	ReturnType<typeof configureStore>,
	'dispatch' | 'getState'
> & {
	dispatch: AppDispatch;
	getState: () => {settings: SettingsState};
};

const makeStore = (): TestStore =>
	configureStore({
		reducer: {
			activeTimesheet: activeTimesheetReducer,
			settings: settingsReducer,
			timesheets: timesheetsReducer,
		},
	}) as TestStore;

const makeTimesheet = (begin: string, end: string | null): Timesheet => ({
	id: 'ts-1',
	begin,
	end,
});

const renderIntegration = (store: ReturnType<typeof makeStore>) =>
	render(
		<Provider store={store}>
			<DailyWorkingHoursNotificationIntegration />
		</Provider>,
	);

beforeEach(() => {
	jest.useFakeTimers();
	jest.setSystemTime(new Date('2026-06-15T12:00:00.000Z'));
	jest.clearAllMocks();
	getDisplayedNotifications.mockResolvedValue([]);
});

afterEach(() => {
	jest.useRealTimers();
});

describe('DailyWorkingHoursNotificationIntegration', () => {
	it('does not dispatch a notification when the app is opened and the daily hours are already exceeded', async () => {
		const store = makeStore();
		// Default work contract is 8h/day; seed 10h of finished work today.
		store.dispatch(
			timesheetsUpdated({
				timesheets: {
					'ts-1': makeTimesheet(
						'2026-06-15T06:00:00.000Z',
						'2026-06-15T16:00:00.000Z',
					),
				},
				newTimesheetsIdTable: {},
			}),
		);

		renderIntegration(store);
		await waitFor(() =>
			expect(notifications.cancelTriggerNotification).toHaveBeenCalled(),
		);

		expect(displayNotification).not.toHaveBeenCalled();
	});

	it('dispatches the notification exactly once when the threshold is crossed while the app is open, and persists the delivery', async () => {
		const store = makeStore();
		// Below the 8h threshold with a running timesheet: the component
		// schedules the OS trigger and marks the threshold as seen.
		store.dispatch(
			newTimesheetStarted(makeTimesheet('2026-06-15T10:00:00.000Z', null)),
		);

		const {unmount} = renderIntegration(store);
		await waitFor(() =>
			expect(createTriggerNotification).toHaveBeenCalledTimes(1),
		);
		expect(displayNotification).not.toHaveBeenCalled();

		// Cross the threshold while the app stays open: the immediate
		// notification is dispatched exactly once and recorded in the store.
		await act(async () => {
			store.dispatch(
				timesheetsUpdated({
					timesheets: {
						'ts-1': makeTimesheet(
							'2026-06-15T06:00:00.000Z',
							'2026-06-15T16:00:00.000Z',
						),
					},
					newTimesheetsIdTable: {},
				}),
			);
		});
		await waitFor(() => expect(displayNotification).toHaveBeenCalledTimes(1));
		expect(store.getState().settings).toMatchObject({
			dailyWorkingHoursNotificationDeliveredOn: todayKey(),
		});

		unmount();
	});

	it('does not dispatch immediately when the persisted flag says today was already delivered', async () => {
		const store = makeStore();
		// Persisted flag from an earlier session: today's notification was
		// already delivered.
		store.dispatch(dailyWorkingHoursNotificationDelivered(todayKey()));
		// A running timesheet below the threshold: normally this schedules the
		// OS trigger, but with the flag set it must be suppressed.
		store.dispatch(
			newTimesheetStarted(makeTimesheet('2026-06-15T10:00:00.000Z', null)),
		);

		renderIntegration(store);
		await waitFor(() =>
			expect(notifications.cancelTriggerNotification).toHaveBeenCalled(),
		);
		expect(createTriggerNotification).not.toHaveBeenCalled();

		// Cross the threshold anyway: the immediate notification must still be
		// suppressed because today's delivery is already recorded.
		await act(async () => {
			store.dispatch(
				timesheetsUpdated({
					timesheets: {
						'ts-1': makeTimesheet(
							'2026-06-15T06:00:00.000Z',
							'2026-06-15T16:00:00.000Z',
						),
					},
					newTimesheetsIdTable: {},
				}),
			);
		});

		expect(displayNotification).not.toHaveBeenCalled();
	});

	it('does not dispatch again on later app opens, even when the delivered notification was dismissed', async () => {
		const store = makeStore();
		// Simulate a persisted flag from an earlier session: the notification
		// for today has already been delivered.
		store.dispatch(dailyWorkingHoursNotificationDelivered(todayKey()));
		store.dispatch(
			timesheetsUpdated({
				timesheets: {
					'ts-1': makeTimesheet(
						'2026-06-15T06:00:00.000Z',
						'2026-06-15T16:00:00.000Z',
					),
				},
				newTimesheetsIdTable: {},
			}),
		);

		// Multiple app opens (fresh mounts) with the hours already exceeded.
		for (let i = 0; i < 3; i += 1) {
			const {unmount} = renderIntegration(store);
			await waitFor(() =>
				expect(notifications.cancelTriggerNotification).toHaveBeenCalled(),
			);
			unmount();
		}

		expect(displayNotification).not.toHaveBeenCalled();
		expect(store.getState().settings).toMatchObject({
			dailyWorkingHoursNotificationDeliveredOn: todayKey(),
		});
	});

	it('does not schedule a trigger for a second delivery on the same day', async () => {
		const store = makeStore();
		store.dispatch(dailyWorkingHoursNotificationDelivered(todayKey()));
		store.dispatch(
			newTimesheetStarted(makeTimesheet('2026-06-15T10:00:00.000Z', null)),
		);

		renderIntegration(store);
		await waitFor(() =>
			expect(notifications.cancelTriggerNotification).toHaveBeenCalled(),
		);

		expect(createTriggerNotification).not.toHaveBeenCalled();
	});
});
