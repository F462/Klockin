import dayjs from 'dayjs';
import {useEffect} from 'react';
import {NativeModules} from 'react-native';
import {useTheme} from 'react-native-paper';

import {useAppSelector} from 'src/features/data/context/store';
import {getWorkingHoursInSeconds} from 'src/features/overview/utils/overviewUtils';
import {
	selectActiveTimesheet,
	selectTimesheetListOfCurrentDay,
} from 'src/features/timesheets/context/timesheetsSelectors';
import {selectIsNotificationPaused} from '../context/activeTimesheetSelectors';

export type TimesheetWidgetState = {
	workedSeconds: number;
	active: boolean;
	paused: boolean;
	activeBeginAt: number;
	snapshotAt: number;
	primaryContainer?: string;
};

type WidgetBridge = {
	publishState: (state: TimesheetWidgetState) => void;
};

const widgetBridge = NativeModules.WidgetBridge as WidgetBridge | undefined;

export const publishTimesheetWidgetState = (state: TimesheetWidgetState) => {
	widgetBridge?.publishState(state);
};

const toHexColor = (color: string) => {
	const rgb = color.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/);
	if (!rgb) {
		return color;
	}
	return `#${rgb
		.slice(1)
		.map((value) => Number(value).toString(16).padStart(2, '0'))
		.join('')}`;
};

export const TimesheetWidgetIntegration = () => {
	const theme = useTheme();
	const timesheets = useAppSelector(selectTimesheetListOfCurrentDay);
	const activeTimesheet = useAppSelector(selectActiveTimesheet);
	const isPaused = useAppSelector(selectIsNotificationPaused);
	const workedSeconds = getWorkingHoursInSeconds(timesheets, dayjs());

	useEffect(() => {
		publishTimesheetWidgetState({
			workedSeconds: Math.max(0, Math.floor(workedSeconds)),
			active: activeTimesheet !== undefined,
			paused: isPaused,
			activeBeginAt: activeTimesheet?.begin
				? dayjs(activeTimesheet.begin).valueOf()
				: 0,
			snapshotAt: Date.now(),
			primaryContainer: toHexColor(theme.colors.primaryContainer),
		});
	}, [workedSeconds, activeTimesheet, isPaused, theme.colors.primaryContainer]);

	return null;
};
