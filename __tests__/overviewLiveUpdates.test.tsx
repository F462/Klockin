import {configureStore, createListenerMiddleware} from '@reduxjs/toolkit';
import {act, renderHook} from '@testing-library/react-native';
import dayjs from 'dayjs';
import React from 'react';
import {Provider} from 'react-redux';

import {
	activeTimesheetReducer,
	newTimesheetStarted,
	timesheetStopped,
} from 'src/features/activeTimesheet/context/activeTimesheetSlice';
import type {
	AppDispatch,
	AppStartListening,
} from 'src/features/data/context/store';
import {useMonthlyOverview} from 'src/features/overview/context/overviewHooks';
import {overviewReducer} from 'src/features/overview/context/overviewSlice';
import {startOverviewListeners} from 'src/features/overview/middleware/overviewListener';
import {settingsReducer} from 'src/features/settings/context/settingsSlice';
import {timesheetEdited} from 'src/features/timesheets/context/timesheetActions';
import {
	timesheetDeleted,
	timesheetsReducer,
} from 'src/features/timesheets/context/timesheetsSlice';

const configureTestStore = (
	listenerMiddleware: ReturnType<typeof createListenerMiddleware>,
) =>
	configureStore({
		reducer: {
			activeTimesheet: activeTimesheetReducer,
			overview: overviewReducer,
			settings: settingsReducer,
			timesheets: timesheetsReducer,
		},
		middleware: (getDefaultMiddleware) =>
			getDefaultMiddleware().prepend(listenerMiddleware.middleware),
	});

type TestStore = Omit<ReturnType<typeof configureTestStore>, 'dispatch'> & {
	dispatch: AppDispatch;
};

describe('overview live updates for running timesheets', () => {
	beforeEach(() => {
		jest.useFakeTimers();
		jest.setSystemTime(new Date('2026-06-15T10:00:00.000Z'));
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it('recomputes overview on start, edit, stop, and delete actions', async () => {
		const listenerMiddleware = createListenerMiddleware();
		startOverviewListeners(
			listenerMiddleware.startListening as AppStartListening,
		);
		const store = configureTestStore(listenerMiddleware) as TestStore;

		const begin = dayjs().subtract(1, 'hour').toISOString();
		store.dispatch(
			newTimesheetStarted({
				id: 'ts-1',
				begin,
				end: null,
				duration: 0,
			}),
		);
		await act(async () => {
			await Promise.resolve();
		});

		expect(store.getState().overview?.yearWorkedInSeconds).toBeCloseTo(3600, 0);

		// Edit begin to 2 hours ago while still running
		store.dispatch(
			timesheetEdited({
				id: 'ts-1',
				begin: dayjs().subtract(2, 'hours').toISOString(),
				end: null,
				duration: 0,
			}),
		);
		await act(async () => {
			await Promise.resolve();
		});

		expect(store.getState().overview?.yearWorkedInSeconds).toBeCloseTo(7200, 0);

		// Advance 30 minutes and stop the timesheet
		jest.advanceTimersByTime(30 * 60 * 1000);
		store.dispatch(timesheetStopped('ts-1'));
		await act(async () => {
			await Promise.resolve();
		});

		expect(store.getState().overview?.yearWorkedInSeconds).toBeCloseTo(9000, 0);

		// Delete the timesheet
		store.dispatch(timesheetDeleted('ts-1'));
		await act(async () => {
			await Promise.resolve();
		});

		expect(store.getState().overview?.yearWorkedInSeconds).toBe(0);

		listenerMiddleware.clearListeners();
	});

	it('refreshes stale overview on mount and periodically while a timesheet is running', async () => {
		const listenerMiddleware = createListenerMiddleware();
		startOverviewListeners(
			listenerMiddleware.startListening as AppStartListening,
		);
		const store = configureTestStore(listenerMiddleware) as TestStore;

		// Start a timesheet at 10:00 (0s elapsed so far)
		store.dispatch(
			newTimesheetStarted({
				id: 'ts-running',
				begin: dayjs().toISOString(),
				end: null,
				duration: 0,
			}),
		);
		await act(async () => {
			await Promise.resolve();
		});

		expect(store.getState().overview?.yearWorkedInSeconds).toBe(0);

		// 30 minutes pass while OverviewScreen is not mounted
		jest.advanceTimersByTime(30 * 60 * 1000);

		const wrapper = ({children}: {children: React.ReactNode}) => (
			<Provider store={store}>{children}</Provider>
		);

		const {result, unmount} = renderHook(() => useMonthlyOverview(), {wrapper});

		await act(async () => {
			await Promise.resolve();
		});

		// Recomputed immediately on mount to reflect the 30 minutes elapsed
		expect(result.current?.yearWorkedInSeconds).toBeCloseTo(1800, 0);

		// Advance another 20 seconds (one refresh interval)
		await act(async () => {
			jest.advanceTimersByTime(20_000);
			await Promise.resolve();
		});

		expect(result.current?.yearWorkedInSeconds).toBeCloseTo(1820, 0);

		unmount();
		listenerMiddleware.clearListeners();
	});
});
