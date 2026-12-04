import {useEffect} from 'react';
import {AppState} from 'react-native';

import {useAppDispatch, useAppSelector} from 'src/features/data/context/store';
import {computeOverview} from '../middleware/overviewThunks';
import type {MonthlyOverviewData} from '../utils/overviewUtils';
import {
	selectHasRunningTimesheet,
	selectOverviewState,
} from './overviewSelectors';

const RUNNING_TIMESHEET_REFRESH_INTERVAL_MS = 20_000;

/**
 * Returns the monthly overview as pre-computed by `computeOverview` (which is
 * triggered when timesheets or the standard working hours per day change).
 *
 * The heavy overtime calculation is performed outside of the render cycle, so
 * this hook only has to display the result. It refreshes on mount, when the
 * app returns to the foreground, and periodically while a timesheet is still
 * running so running timesheets contribute their full elapsed time.
 */
export const useMonthlyOverview = (): MonthlyOverviewData | null => {
	const dispatch = useAppDispatch();
	const overview = useAppSelector(selectOverviewState);
	const hasRunningTimesheet = useAppSelector(selectHasRunningTimesheet);

	useEffect(() => {
		dispatch(computeOverview()).catch(console.warn);
	}, [dispatch]);

	useEffect(() => {
		if (overview === null) {
			dispatch(computeOverview()).catch(console.warn);
		}
	}, [overview, dispatch]);

	useEffect(() => {
		const subscription = AppState.addEventListener('change', (nextAppState) => {
			if (nextAppState === 'active') {
				dispatch(computeOverview()).catch(console.warn);
			}
		});

		return () => subscription.remove();
	}, [dispatch]);

	useEffect(() => {
		if (!hasRunningTimesheet) {
			return;
		}

		const interval = setInterval(() => {
			dispatch(computeOverview()).catch(console.warn);
		}, RUNNING_TIMESHEET_REFRESH_INTERVAL_MS);

		return () => clearInterval(interval);
	}, [hasRunningTimesheet, dispatch]);

	return overview;
};
