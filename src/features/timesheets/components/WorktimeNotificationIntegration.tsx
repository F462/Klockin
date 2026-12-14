import dayjs from 'dayjs';
import {useEffect, useRef} from 'react';
import {useTranslation} from 'react-i18next';
import {Platform} from 'react-native';
import notifications, {
	AndroidImportance,
	TriggerType,
} from 'react-native-notify-kit';

import {useAppDispatch, useAppSelector} from 'src/features/data/context/store';
import {
	getWorkContractHoursForDate,
	getWorkingHoursInSeconds,
} from 'src/features/overview/utils/overviewUtils';
import {
	selectDailyWorkingHoursNotificationDeliveredOn,
	selectWorkContractHoursPerDay,
} from 'src/features/settings/context/settingsSelectors';
import {dailyWorkingHoursNotificationDelivered} from 'src/features/settings/context/settingsSlice';
import {
	selectActiveTimesheet,
	selectTimesheetListOfCurrentDay,
} from 'src/features/timesheets/context/timesheetsSelectors';

const NOTIFICATION_CHANNEL_ID = 'daily-working-hours';

export const DailyWorkingHoursNotificationIntegration = () => {
	const {t} = useTranslation();
	const dispatch = useAppDispatch();
	const timesheets = useAppSelector(selectTimesheetListOfCurrentDay);
	const activeTimesheet = useAppSelector(selectActiveTimesheet);
	const workContractHoursPerDay = useAppSelector(selectWorkContractHoursPerDay);
	const deliveredOn = useAppSelector(
		selectDailyWorkingHoursNotificationDeliveredOn,
	);
	const standardWorkingHoursToday = getWorkContractHoursForDate(
		workContractHoursPerDay,
		dayjs(),
	);
	const dailyWorkingHoursSeconds = standardWorkingHoursToday * 60 * 60;
	const workedSeconds = getWorkingHoursInSeconds(timesheets, dayjs());

	// True once this session has observed the working hours below the daily
	// threshold. The "work hours reached" notification must only be delivered
	// once, at the moment the threshold is crossed. If the app is opened and
	// the hours have already been reached (e.g. by an earlier session or an OS
	// trigger that fired while the app was closed), we must NOT re-show the
	// notification simply because the app was opened.
	const hasSeenUnderThresholdRef = useRef(false);

	useEffect(() => {
		let isCurrent = true;
		const todayKey = dayjs().format('YYYY-MM-DD');
		const notificationId = `${NOTIFICATION_CHANNEL_ID}-${todayKey}`;

		// Persisted across app restarts: true once the notification for the
		// current day has already been delivered in any session. This is the
		// durable guarantee that the notification is dispatched only once per
		// day; the in-memory ref above alone cannot provide it, because the
		// JS context (and thus the ref) may survive repeated app opens while
		// the delivered notification has meanwhile been dismissed.
		const deliveredToday = deliveredOn === todayKey;

		const updateNotification = async () => {
			if (dailyWorkingHoursSeconds <= 0) {
				await notifications.cancelTriggerNotification(notificationId);
				return;
			}

			if (activeTimesheet && workedSeconds < dailyWorkingHoursSeconds) {
				hasSeenUnderThresholdRef.current = true;
				const triggerTimestamp =
					Date.now() + (dailyWorkingHoursSeconds - workedSeconds) * 1000;
				if (dayjs(triggerTimestamp).isAfter(dayjs().endOf('day'))) {
					await notifications.cancelTriggerNotification(notificationId);
					return;
				}

				if (deliveredToday) {
					// The notification for today has already been delivered; a
					// scheduled trigger would deliver a second one for the same
					// day, so cancel it instead.
					await notifications.cancelTriggerNotification(notificationId);
					return;
				}

				if (Platform.OS === 'ios') {
					await notifications.requestPermission();
				}
				if (!isCurrent) {
					return;
				}
				await notifications.createChannel({
					id: NOTIFICATION_CHANNEL_ID,
					name: t('dailyWorkingHoursChannel'),
					importance: AndroidImportance.DEFAULT,
				});
				if (!isCurrent) {
					return;
				}

				await notifications.cancelTriggerNotification(notificationId);
				if (!isCurrent) {
					return;
				}
				await notifications.createTriggerNotification(
					{
						id: notificationId,
						title: t('dailyWorkingHoursReachedTitle', {
							hours: standardWorkingHoursToday,
						}),
						body: t('dailyWorkingHoursReachedBody', {
							hours: standardWorkingHoursToday,
						}),
						android: {
							channelId: NOTIFICATION_CHANNEL_ID,
							// Must be an alpha-only monochrome icon: Android derives
							// the notification icon from the alpha channel and would
							// render the adaptive app icon as a solid circle.
							smallIcon: 'ic_notification',
						},
					},
					{
						type: TriggerType.TIMESTAMP,
						timestamp: triggerTimestamp,
					},
				);
				return;
			}

			await notifications.cancelTriggerNotification(notificationId);
			if (!isCurrent || workedSeconds < dailyWorkingHoursSeconds) {
				return;
			}

			// Only deliver the notification when the threshold was actually crossed
			// during this session (i.e. we were under the daily hours earlier). If
			// the app was opened and the hours were already reached, this is false
			// and we skip the re-display.
			if (!hasSeenUnderThresholdRef.current) {
				return;
			}

			// The notification for the current day was already delivered in this
			// or a previous session. Never deliver it again.
			if (deliveredToday) {
				return;
			}

			const displayedNotifications =
				await notifications.getDisplayedNotifications();
			const alreadyDisplayedToday = displayedNotifications.some(
				({notification}) => notification.id === notificationId,
			);
			if (alreadyDisplayedToday) {
				// A notification for today (e.g. the OS-triggered one that
				// fired while the app was closed) is already displayed. Record
				// the delivery durably so that it can never be dispatched
				// again, even if the user dismisses it.
				dispatch(dailyWorkingHoursNotificationDelivered(todayKey));
				return;
			}
			if (!isCurrent) {
				return;
			}

			if (Platform.OS === 'ios') {
				await notifications.requestPermission();
			}
			if (!isCurrent) {
				return;
			}
			await notifications.createChannel({
				id: NOTIFICATION_CHANNEL_ID,
				name: t('dailyWorkingHoursChannel'),
				importance: AndroidImportance.DEFAULT,
			});
			if (!isCurrent) {
				return;
			}
			await notifications.displayNotification({
				id: notificationId,
				title: t('dailyWorkingHoursReachedTitle', {
					hours: standardWorkingHoursToday,
				}),
				body: t('dailyWorkingHoursReachedBody', {
					hours: standardWorkingHoursToday,
				}),
				android: {
					channelId: NOTIFICATION_CHANNEL_ID,
					// Must be an alpha-only monochrome icon: Android derives
					// the notification icon from the alpha channel and would
					// render the adaptive app icon as a solid circle.
					smallIcon: 'ic_notification',
				},
			});

			// Persist the delivery so that no later app open (even after a
			// restart) can dispatch the notification for the same day again.
			// Dispatching is safe even if the component has unmounted, as the
			// store is global.
			dispatch(dailyWorkingHoursNotificationDelivered(todayKey));
		};

		updateNotification().catch(console.warn);
		return () => {
			isCurrent = false;
		};
	}, [
		activeTimesheet,
		dailyWorkingHoursSeconds,
		deliveredOn,
		dispatch,
		standardWorkingHoursToday,
		t,
		workedSeconds,
	]);

	return null;
};
