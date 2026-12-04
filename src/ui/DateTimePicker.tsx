import RNDateTimePicker, {
	AndroidNativeProps,
	DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import dayjs from 'dayjs';
import {useEffect, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {TextInput} from 'react-native-paper';

import {isValidDate} from 'src/features/timesheets/utils/functions';

const styles = StyleSheet.create({
	datetimePickerContainer: {
		flexDirection: 'row',
		marginVertical: 10,
		gap: 10,
	},
	datePicker: {
		flex: 2,
	},
	timePicker: {
		flex: 1,
		minWidth: 20,
	},
});

type DateTimePickerProps = {
	initialValue?: number;
	onDateTimePick: (pickedDate: dayjs.Dayjs) => void;
};
export const DateTimePicker = ({
	initialValue,
	onDateTimePick,
}: DateTimePickerProps) => {
	// Lazy initializer: `Date.now()` is impure and must not run during every
	// render (it would violate React Compiler purity rules and could shift the
	// default value on re-renders). The function form defers it to mount only.
	const [date, setDate] = useState<Date | undefined>(() =>
		dayjs.unix(initialValue ?? Date.now() / 1000).toDate(),
	);

	const dayjsDate = date !== undefined ? dayjs(date) : undefined;

	const [mode, setMode] = useState<AndroidNativeProps['mode']>('date');
	const [show, setShow] = useState(false);

	const onChange = (
		_event: DateTimePickerEvent,
		selectedDate: Date | undefined,
	) => {
		const currentDate = selectedDate;
		setShow(false);
		setDate(currentDate);
		onDateTimePick(dayjs(currentDate));
	};

	const showMode = (currentMode: AndroidNativeProps['mode']) => {
		setShow(true);
		setMode(currentMode);
	};

	const showDatepicker = () => {
		showMode('date');
	};

	const showTimepicker = () => {
		showMode('time');
	};

	const [dateTextInputValue, setDateTextInputValue] = useState<string>();
	const updateDateTextInput = () =>
		setDateTextInputValue(dayjsDate?.format('YYYY-MM-DD'));
	useEffect(() => {
		setDateTextInputValue(dayjsDate?.format('YYYY-MM-DD'));
	}, [dayjsDate]);

	const [timeTextInputValue, setTimeTextInputValue] = useState<string>();
	useEffect(() => {
		setTimeTextInputValue(dayjsDate?.format('HH:mm'));
	}, [dayjsDate]);

	const handleDateChangeText = (text: string) => setDateTextInputValue(text);

	const handleDateEndEditing = (event: {nativeEvent: {text: string}}) => {
		let newDate = dayjs(event.nativeEvent.text);
		newDate =
			dayjsDate === undefined
				? newDate
				: newDate.hour(dayjsDate.hour()).minute(dayjsDate.minute());

		if (isValidDate(newDate.toDate())) {
			onDateTimePick(newDate);
		} else {
			updateDateTextInput();
		}
	};

	const handleTimeChangeText = (text: string) => setTimeTextInputValue(text);

	const handleTimeEndEditing = (event: {nativeEvent: {text: string}}) => {
		let newDate = dayjs(event.nativeEvent.text, 'HH:mm');
		newDate =
			dayjsDate === undefined
				? newDate
				: newDate
						.year(dayjsDate.year())
						.month(dayjsDate.month())
						.day(dayjsDate.day());

		if (isValidDate(newDate.toDate())) {
			onDateTimePick(newDate);
		} else {
			updateDateTextInput();
		}
	};

	const dateIcon = <TextInput.Icon icon="calendar" onPress={showDatepicker} />;

	const timeIcon = <TextInput.Icon icon="clock" onPress={showTimepicker} />;

	return (
		<>
			<View style={styles.datetimePickerContainer}>
				<TextInput
					style={styles.datePicker}
					value={dateTextInputValue}
					onChangeText={handleDateChangeText}
					onEndEditing={handleDateEndEditing}
					label={'YYYY-MM-DD'}
					right={dateIcon}
				/>
				<TextInput
					style={styles.timePicker}
					value={timeTextInputValue}
					onChangeText={handleTimeChangeText}
					onEndEditing={handleTimeEndEditing}
					label={'HH:MM'}
					right={timeIcon}
				/>
			</View>
			{show && (
				<RNDateTimePicker
					value={date ?? new Date()}
					mode={mode}
					is24Hour={true}
					onChange={onChange}
				/>
			)}
		</>
	);
};
