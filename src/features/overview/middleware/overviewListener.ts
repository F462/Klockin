import {isAnyOf} from '@reduxjs/toolkit';

import {
	newTimesheetStarted,
	timesheetStopped,
} from 'src/features/activeTimesheet/context/activeTimesheetSlice';
import {AppStartListening} from 'src/features/data/context/store';
import {workContractHoursPerDaySet} from 'src/features/settings/context/settingsSlice';
import {timesheetEdited} from 'src/features/timesheets/context/timesheetActions';
import {
	timesheetDeleted,
	timesheetsUpdated,
} from 'src/features/timesheets/context/timesheetsSlice';
import {computeOverview} from './overviewThunks';

const recomputeOverviewOnTimesheetsChanged = (
	startListening: AppStartListening,
) => {
	startListening({
		matcher: isAnyOf(
			timesheetsUpdated,
			timesheetDeleted,
			timesheetEdited,
			newTimesheetStarted,
			timesheetStopped,
		),
		effect: async (_, listenerApi) => {
			// The heavy overtime calculation is done here, right after the
			// timesheets were updated in the store, so screens only have to
			// display the pre-computed result.
			await listenerApi.dispatch(computeOverview());
		},
	});
};

const recomputeOverviewOnStandardWorkingHoursChanged = (
	startListening: AppStartListening,
) => {
	startListening({
		actionCreator: workContractHoursPerDaySet,
		effect: async (_, listenerApi) => {
			await listenerApi.dispatch(computeOverview());
		},
	});
};

export const startOverviewListeners = (startListening: AppStartListening) => {
	recomputeOverviewOnTimesheetsChanged(startListening);
	recomputeOverviewOnStandardWorkingHoursChanged(startListening);
};
