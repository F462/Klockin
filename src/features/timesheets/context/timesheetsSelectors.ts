import {createSelector} from '@reduxjs/toolkit';
import dayjs from 'dayjs';
import _ from 'lodash';

import {selectActiveTimesheetId} from 'src/features/activeTimesheet/context/activeTimesheetSelectors';
import {RootState} from 'src/features/data/context/store';
import {
	selectTimesheetIdsToSynchronize,
	selectTimesheetSynchronizationState,
} from 'src/features/synchronization/context/synchronizationSelectors';
import {SyncState} from 'src/features/synchronization/types';
import {Timesheet} from '../types';

const selectTimesheetsState = (state: RootState) => state.timesheets;

const selectTimesheets = createSelector(
	[selectTimesheetsState],
	(timesheetState) => timesheetState.timesheets,
);

export const selectTimesheet = (timesheetId: string) =>
	createSelector([selectTimesheets], (timesheets) => timesheets[timesheetId]);

const selectTimesheetIdTable = createSelector(
	[selectTimesheetsState],
	(timesheetState) => timesheetState.timesheetIdTable,
);

/**
 * Parses an ISO timestamp to milliseconds since the epoch. Returns NaN for
 * missing/invalid values, which preserves the comparison semantics of the
 * previous `dayjs(timestamp).unix()` usage without allocating a dayjs object.
 */
const parseTimestamp = (timestamp: string | null | undefined): number =>
	timestamp != null ? Date.parse(timestamp) : NaN;

export const selectTimesheetList = createSelector(
	[selectTimesheets],
	(timesheets) =>
		Object.values(timesheets).sort(
			(a, b) => parseTimestamp(b.begin) - parseTimestamp(a.begin),
		),
);

export const selectTimesheetListForDate = createSelector(
	[selectTimesheetList, (_state: RootState, date: string) => date],
	(timesheets, date) =>
		timesheets.filter(
			(timesheet) =>
				timesheet.begin !== undefined &&
				dayjs(timesheet.begin).format('YYYY-MM-DD') === date,
		),
);

export const filterTimesheetList = (
	timesheets: Array<Timesheet>,
	projectId: number | undefined,
	activityId: number | undefined,
	fromDate: string | null,
	toDate: string | null,
) =>
	timesheets.filter((timesheet) => {
		if (
			(projectId !== undefined && timesheet.project !== projectId) ||
			(activityId !== undefined && timesheet.activity !== activityId)
		) {
			return false;
		}

		if (fromDate === null && toDate === null) {
			return true;
		}

		if (!timesheet.begin || !dayjs(timesheet.begin).isValid()) {
			return false;
		}

		const beginDate = dayjs(timesheet.begin).format('YYYY-MM-DD');
		return (
			(fromDate === null || beginDate >= fromDate) &&
			(toDate === null || beginDate <= toDate)
		);
	});

export const selectErroneousTimesheetList = createSelector(
	[selectTimesheetList, selectTimesheetSynchronizationState],
	(timesheets, timesheetSynchronizationState) =>
		timesheets.filter((timesheet) =>
			[SyncState.NOT_STARTED, SyncState.RUNNING, SyncState.FAILED].includes(
				timesheetSynchronizationState[timesheet.id],
			),
		),
);

export const selectOnlyLocalTimesheets = createSelector(
	[selectTimesheets, selectTimesheetIdTable],
	(timesheets, timesheetIdTable) =>
		_.omitBy(timesheets, (timesheet) => timesheet.id in timesheetIdTable),
);

export const selectTimesheetListOfCurrentDay = createSelector(
	[selectTimesheetList],
	(timesheets) => {
		const startOfToday = dayjs().startOf('day').valueOf();
		const endOfToday = dayjs().endOf('day').valueOf();

		return timesheets.filter((timesheet) => {
			const timestamp = parseTimestamp(timesheet.begin);
			return timestamp - startOfToday > 0 && timestamp - endOfToday < 0;
		});
	},
);

export const selectActiveTimesheet = createSelector(
	[selectTimesheets, selectActiveTimesheetId],
	(timesheets, activeTimesheetId) =>
		activeTimesheetId !== undefined ? timesheets[activeTimesheetId] : undefined,
);

export const selectKnownRemoteTimesheetIds = createSelector(
	[selectTimesheetIdTable],
	(timesheetIdTable) => _.invert(timesheetIdTable),
);

export const selectIsTimesheetKnownToServer = (timesheetId: string) =>
	createSelector(
		[selectTimesheetIdTable],
		(timesheetIdTable) => timesheetId in timesheetIdTable,
	);

export const selectRemoteTimesheetId = (timesheetId: string) =>
	createSelector([selectTimesheetIdTable], (timesheetIdTable) => {
		const remoteId = timesheetIdTable[timesheetId];
		return remoteId;
	});

export const selectTimesheetsToSynchronize = createSelector(
	[selectTimesheets, selectTimesheetIdsToSynchronize],
	(timesheets, timesheetIdsToSynchronize) =>
		_.pick(timesheets, timesheetIdsToSynchronize),
);
