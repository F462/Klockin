import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import dayjs from 'dayjs';

import {
	newTimesheetStarted,
	timesheetStopped,
} from 'src/features/activeTimesheet/context/activeTimesheetSlice';
import {activitySynced} from 'src/features/activities/context/activitiesSlice';
import {projectSynced} from 'src/features/projects/context/projectsSlice';
import {timesheetSynced} from 'src/features/synchronization/context/synchronizationSlice';
import {Timesheet, TimesheetsState} from '../types';
import {timesheetDeleted, timesheetEdited} from './timesheetActions';

const initialState: TimesheetsState = {
	timesheets: {},
	timesheetIdTable: {},
};

const timesheetsSlice = createSlice({
	name: 'timesheets',
	initialState,
	reducers: {
		timesheetsUpdated: (
			state,
			{
				payload,
			}: PayloadAction<{
				timesheets: {[timesheetId: string]: Timesheet};
				newTimesheetsIdTable: {[localId: string]: number};
			}>,
		) => {
			state.timesheets = payload.timesheets;
			state.timesheetIdTable = {
				...state.timesheetIdTable,
				...payload.newTimesheetsIdTable,
			};
		},
	},
	extraReducers: (builder) => {
		builder
			.addCase(timesheetDeleted, (state, {payload: timesheetId}) => {
				delete state.timesheets[timesheetId];

				// Keep the id table a bijection between local and remote ids.
				// Removing the deleted timesheet's row prevents dangling
				// "known to server" mappings that would otherwise be reused by
				// fetchTimesheets. Any sibling local timesheet that pointed at
				// the same (now-deleted) remote id is also dropped, since it no
				// longer refers to a record that exists on the server.
				const remoteId = state.timesheetIdTable[timesheetId];
				delete state.timesheetIdTable[timesheetId];
				if (remoteId !== undefined) {
					for (const [localId, rid] of Object.entries(state.timesheetIdTable)) {
						if (rid === remoteId) {
							delete state.timesheetIdTable[localId];
						}
					}
				}
			})
			.addCase(timesheetEdited, (state, {payload: timesheet}) => {
				state.timesheets[timesheet.id] = timesheet;
			})
			.addCase(newTimesheetStarted, (state, {payload: timesheet}) => {
				state.timesheets[timesheet.id] = timesheet;
			})
			.addCase(timesheetStopped, (state, {payload: timesheetId}) => {
				const timesheet = state.timesheets[timesheetId];

				if (timesheet === undefined) {
					console.warn(`Could not find timesheet with ID ${timesheetId}`);
					return;
				}

				timesheet.end = dayjs().toISOString();
			})
			.addCase(timesheetSynced, (state, {payload: {localId, remoteId}}) => {
				const timesheet = state.timesheets[localId];

				if (timesheet === undefined) {
					console.warn(`Timesheet with ID ${localId} not found`);
					return;
				}

				state.timesheetIdTable[localId] = remoteId;
			});
		builder.addCase(activitySynced, (state, {payload: {localId, activity}}) => {
			for (const timesheet of Object.values(state.timesheets)) {
				if (timesheet.activity === localId) {
					timesheet.activity = activity.id;
				}
			}
		});
		builder.addCase(projectSynced, (state, {payload: {localId, project}}) => {
			for (const timesheet of Object.values(state.timesheets)) {
				if (timesheet.project === localId) {
					timesheet.project = project.id;
				}
			}
		});
	},
});

export const {timesheetsUpdated} = timesheetsSlice.actions;
export {timesheetDeleted};
export const timesheetsReducer = timesheetsSlice.reducer;
