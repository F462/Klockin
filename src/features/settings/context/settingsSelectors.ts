import {createSelector} from '@reduxjs/toolkit';

import {RootState} from 'src/features/data/context/store';

const selectSettingsState = (state: RootState) => state.settings;

export const selectAppTheme = createSelector(
	[selectSettingsState],
	(settings) => settings.appTheme,
);

export const selectIsDarkOledEnabled = createSelector(
	[selectSettingsState],
	(settings) => settings.isDarkOledEnabled === true,
);

export const selectAutomaticBackupIntervalDays = createSelector(
	[selectSettingsState],
	(settings) => settings.automaticBackupIntervalDays ?? 0,
);

export const selectWorkContractHoursPerDay = createSelector(
	[selectSettingsState],
	(settings) => settings.workContractHoursPerDay,
);

export const selectIsWorkContractHoursSyncPending = createSelector(
	[selectSettingsState],
	(settings) => settings.workContractHoursSyncPending === true,
);

export const selectIsWorkContractHoursSyncInProgress = createSelector(
	[selectSettingsState],
	(settings) => settings.workContractHoursSyncInProgress === true,
);

export const selectIsWorkContractHoursSyncWaiting = createSelector(
	[selectSettingsState],
	(settings) => settings.workContractHoursSyncWaiting === true,
);

export const selectDailyWorkingHoursNotificationDeliveredOn = createSelector(
	[selectSettingsState],
	(settings) => settings.dailyWorkingHoursNotificationDeliveredOn ?? null,
);

export const selectHasWorkContractHoursSyncStatus = createSelector(
	[
		selectIsWorkContractHoursSyncPending,
		selectIsWorkContractHoursSyncWaiting,
		selectIsWorkContractHoursSyncInProgress,
	],
	(isPending, isWaiting, isInProgress) =>
		isPending || isWaiting || isInProgress,
);
