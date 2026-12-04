import React from 'react';

import {useAppDispatch} from 'src/features/data/context/store';
import {DividedList} from 'src/ui/DividedList';
import {fetchTimesheets} from '../middleware/timesheetsThunks';
import {Timesheet} from '../types';
import {TimesheetItem} from './TimesheetItem';

export const TimesheetList = ({
	data,
	scrollEnabled = true,
}: {
	data: Array<Timesheet>;
	scrollEnabled?: boolean;
}) => {
	const dispatch = useAppDispatch();
	const onRefresh = () => dispatch(fetchTimesheets());

	return (
		<DividedList
			data={data}
			onRefresh={onRefresh}
			showDividers={false}
			scrollEnabled={scrollEnabled}
			renderItem={({item}) => <TimesheetItem timesheet={item} />}
		/>
	);
};
