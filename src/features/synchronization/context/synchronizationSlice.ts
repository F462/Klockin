import {createSlice, isAnyOf, PayloadAction} from '@reduxjs/toolkit';

import {
	newTimesheetStarted,
	timesheetStopped,
} from 'src/features/activeTimesheet/context/activeTimesheetSlice';
import {
	timesheetDeleted,
	timesheetEdited,
} from 'src/features/timesheets/context/timesheetActions';
import {SynchronizationState, SyncState} from '../types';

const initialState: SynchronizationState = {
	timesheets: {},
	errors: {},
	timesheetDeletions: {},
};

const synchronizationSlice = createSlice({
	name: 'synchronization',
	initialState,
	reducers: {
		timesheetSynchronizationStarted(state, {payload: id}) {
			state.timesheets[id] = SyncState.RUNNING;
			delete state.errors[id];
		},
		timesheetSynced: (
			state,
			{
				payload: {localId},
			}: PayloadAction<{
				localId: string;
				remoteId: number;
			}>,
		) => {
			state.timesheets[localId] = SyncState.DONE;
			delete state.errors[localId];
		},
		timesheetSyncFailed(
			state,
			{
				payload: {id, errorMessage},
			}: PayloadAction<{
				id: string;
				errorMessage?: string;
			}>,
		) {
			state.timesheets[id] = SyncState.FAILED;
			if (errorMessage !== undefined) {
				state.errors[id] = errorMessage;
			}
		},
		timesheetDeletionQueued(state, {payload: remoteId}: PayloadAction<number>) {
			state.timesheetDeletions ??= {};
			if (state.timesheetDeletions[remoteId] !== SyncState.RUNNING) {
				state.timesheetDeletions[remoteId] = SyncState.NOT_STARTED;
			}
		},
		timesheetDeletionStarted(
			state,
			{payload: remoteId}: PayloadAction<number>,
		) {
			state.timesheetDeletions ??= {};
			state.timesheetDeletions[remoteId] = SyncState.RUNNING;
		},
		timesheetDeletionSynced(state, {payload: remoteId}: PayloadAction<number>) {
			if (state.timesheetDeletions !== undefined) {
				delete state.timesheetDeletions[remoteId];
			}
		},
		timesheetDeletionFailed(state, {payload: remoteId}: PayloadAction<number>) {
			state.timesheetDeletions ??= {};
			state.timesheetDeletions[remoteId] = SyncState.FAILED;
		},
	},
	extraReducers: (builder) => {
		builder
			.addCase(timesheetDeleted, (state, {payload: timesheetId}) => {
				delete state.timesheets[timesheetId];
				delete state.errors[timesheetId];
			})
			.addCase(timesheetStopped, (state, {payload: timesheetId}) => {
				if (state.timesheets[timesheetId] !== SyncState.RUNNING) {
					state.timesheets[timesheetId] = SyncState.NOT_STARTED;
					delete state.errors[timesheetId];
				}
			})
			.addMatcher(
				isAnyOf(newTimesheetStarted, timesheetEdited),
				(state, {payload: timesheet}) => {
					if (state.timesheets[timesheet.id] !== SyncState.RUNNING) {
						state.timesheets[timesheet.id] = SyncState.NOT_STARTED;
						delete state.errors[timesheet.id];
					}
				},
			);
	},
});

export const {
	timesheetSynchronizationStarted,
	timesheetSynced,
	timesheetSyncFailed,
	timesheetDeletionQueued,
	timesheetDeletionStarted,
	timesheetDeletionSynced,
	timesheetDeletionFailed,
} = synchronizationSlice.actions;
export const synchronizationReducer = synchronizationSlice.reducer;
