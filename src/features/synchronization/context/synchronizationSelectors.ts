import {createSelector} from '@reduxjs/toolkit';
import _ from 'lodash';

import {RootState} from 'src/features/data/context/store';
import {SyncState} from '../types';
import {isTimesheetSyncNeeded} from '../utils/isTimesheetSyncNeeded';

const EMPTY_TIMESHEET_DELETIONS: {[remoteId: number]: SyncState} = {};

const selectSynchronizationState = (state: RootState) => state.synchronization;

export const selectTimesheetSynchronizationState = createSelector(
	[selectSynchronizationState],
	(synchronizationState) => synchronizationState.timesheets,
);

export const selectTimesheetDeletionsState = createSelector(
	[selectSynchronizationState],
	(synchronizationState) =>
		synchronizationState.timesheetDeletions ?? EMPTY_TIMESHEET_DELETIONS,
);

export const selectTimesheetIdsToSynchronize = createSelector(
	[selectTimesheetSynchronizationState],
	(timesheetSyncStates) =>
		Object.keys(
			_.pickBy(timesheetSyncStates, (timesheetSyncState) =>
				[SyncState.NOT_STARTED, SyncState.FAILED].includes(timesheetSyncState),
			),
		),
);

export const selectAreAllTimesheetsInSync = createSelector(
	[selectTimesheetSynchronizationState, selectTimesheetDeletionsState],
	(timesheetSyncStates, timesheetDeletions) =>
		_.some(
			timesheetSyncStates,
			(timesheetSyncState) => timesheetSyncState !== SyncState.DONE,
		) === false && Object.keys(timesheetDeletions).length === 0,
);

export const selectHasPendingTimesheetDeletions = createSelector(
	[selectTimesheetDeletionsState],
	(timesheetDeletions) => Object.keys(timesheetDeletions).length > 0,
);

export const selectPendingDeletedRemoteTimesheetIds = createSelector(
	[selectTimesheetDeletionsState],
	(timesheetDeletions) =>
		Object.entries(timesheetDeletions)
			.filter(([, syncState]) => isTimesheetSyncNeeded(syncState))
			.map(([remoteId]) => Number(remoteId)),
);

export const selectIsTimesheetDeletionRunning = (remoteId: number) =>
	createSelector(
		[selectTimesheetDeletionsState],
		(timesheetDeletions) => timesheetDeletions[remoteId] === SyncState.RUNNING,
	);

export const selectIsTimesheetDeletionInProgress = createSelector(
	[selectTimesheetDeletionsState],
	(timesheetDeletions) =>
		Object.values(timesheetDeletions).some(
			(syncState) => syncState === SyncState.RUNNING,
		),
);

export const selectIsTimesheetSyncInProgress = createSelector(
	[selectTimesheetSynchronizationState, selectIsTimesheetDeletionInProgress],
	(timesheetSyncStates, isDeletionInProgress) =>
		isDeletionInProgress ||
		Object.values(timesheetSyncStates).some(
			(syncState) => syncState === SyncState.RUNNING,
		),
);

export const selectSyncState = (timesheetIdToCheck: string) =>
	createSelector(
		[selectTimesheetSynchronizationState],
		(timesheetSyncStates) => timesheetSyncStates[timesheetIdToCheck],
	);

export const selectSyncError = (timesheetIdToCheck: string) =>
	createSelector(
		[selectSynchronizationState],
		(synchronizationState) => synchronizationState.errors[timesheetIdToCheck],
	);

export const selectIsTimesheetSyncNeeded = (timesheetIdToCheck: string) =>
	createSelector([selectSyncState(timesheetIdToCheck)], isTimesheetSyncNeeded);

export const selectIsTimesheetSyncRunning = (timesheetIdToCheck: string) =>
	createSelector(
		[selectSyncState(timesheetIdToCheck)],
		(syncState) => syncState === SyncState.RUNNING,
	);
