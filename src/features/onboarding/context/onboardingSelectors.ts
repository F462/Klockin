import {createSelector} from '@reduxjs/toolkit';

import {RootState} from 'src/features/data/context/store';

const selectOnboardingState = (state: RootState) => state.onboarding;

export const selectHasDevelopmentWarningBeenShown = createSelector(
	[selectOnboardingState],
	(onboardingState) => onboardingState.hasDevelopmentWarningBeenShown,
);

export const selectHasSkippedNotificationPermission = createSelector(
	[selectOnboardingState],
	(onboardingState) => onboardingState.hasSkippedNotificationPermission,
);

export const selectHasSkippedBluetoothPermission = createSelector(
	[selectOnboardingState],
	(onboardingState) => onboardingState.hasSkippedBluetoothPermission,
);

export const selectSelectedMode = createSelector(
	[selectOnboardingState],
	(onboardingState) => onboardingState.selectedMode,
);

export const selectHasCompletedOnboarding = createSelector(
	[selectOnboardingState],
	(onboardingState) => onboardingState.hasCompletedOnboarding,
);
