import React, {useEffect, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {Platform, StyleSheet, View} from 'react-native';
import BootSplash from 'react-native-bootsplash';
import notifications, {AuthorizationStatus} from 'react-native-notify-kit';
import {Button, Icon, Text, useTheme} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';

import {useAppDispatch, useAppSelector} from 'src/features/data/context/store';
import {
	selectHasSkippedBluetoothPermission,
	selectHasSkippedNotificationPermission,
} from 'src/features/onboarding/context/onboardingSelectors';
import {permissionsCompleted} from 'src/features/onboarding/context/onboardingSlice';
import {
	hasBluetoothPermission,
	requestBluetoothPermission,
} from 'src/features/onboarding/utils/bluetoothPermission';

const styles = StyleSheet.create({
	container: {
		flex: 1,
		justifyContent: 'center',
		padding: 24,
	},
	content: {
		alignSelf: 'center',
		maxWidth: 440,
		width: '100%',
	},
	icon: {
		alignSelf: 'center',
		marginBottom: 24,
	},
	title: {
		marginBottom: 16,
		textAlign: 'center',
	},
	section: {
		marginBottom: 24,
	},
	sectionTitle: {
		marginBottom: 8,
		textAlign: 'center',
	},
	sectionMessage: {
		textAlign: 'center',
	},
	button: {
		marginTop: 12,
	},
});

type Props = React.PropsWithChildren;

type NotificationStatus = 'granted' | 'undetermined' | 'denied' | 'unknown';
type BluetoothStatus = NotificationStatus;

const toNotificationStatus = (
	authorizationStatus: AuthorizationStatus,
): NotificationStatus => {
	if (authorizationStatus === AuthorizationStatus.AUTHORIZED) {
		return 'granted';
	}
	if (authorizationStatus === AuthorizationStatus.DENIED) {
		return 'denied';
	}
	return 'undetermined';
};

/**
 * Explains and requests the runtime permissions the app needs on Android
 * (notifications and the Bluetooth permission for the Wear OS companion app)
 * on a single screen before the app content is shown.
 */
export const NotificationPermissionGate = ({children}: Props) => {
	const {t} = useTranslation();
	const theme = useTheme();
	const dispatch = useAppDispatch();
	const hasSkippedNotificationPermission = useAppSelector(
		selectHasSkippedNotificationPermission,
	);
	const hasSkippedBluetoothPermission = useAppSelector(
		selectHasSkippedBluetoothPermission,
	);
	const [notificationStatus, setNotificationStatus] = useState<
		NotificationStatus | 'unknown'
	>('unknown');
	const [bluetoothStatus, setBluetoothStatus] =
		useState<BluetoothStatus>('undetermined');
	const [isRequesting, setIsRequesting] = useState(false);

	useEffect(() => {
		if (Platform.OS !== 'android') {
			return;
		}

		let isCurrent = true;
		notifications
			.getNotificationSettings()
			.then(({authorizationStatus}) => {
				if (!isCurrent) {
					return;
				}
				setNotificationStatus(toNotificationStatus(authorizationStatus));
			})
			.catch((error) => {
				console.warn('Unable to check notification permission:', error);
				if (isCurrent) {
					setNotificationStatus('denied');
				}
			});

		hasBluetoothPermission()
			.then((granted) => {
				if (isCurrent) {
					setBluetoothStatus(granted ? 'granted' : 'undetermined');
				}
			})
			.catch((error) => {
				console.warn('Unable to check Bluetooth permission:', error);
				if (isCurrent) {
					setBluetoothStatus('undetermined');
				}
			});

		return () => {
			isCurrent = false;
		};
	}, [hasSkippedNotificationPermission, hasSkippedBluetoothPermission]);

	const isNotificationHandled =
		notificationStatus === 'granted' || hasSkippedNotificationPermission;
	const isBluetoothHandled =
		bluetoothStatus === 'granted' || hasSkippedBluetoothPermission;
	const showGate =
		Platform.OS === 'android' &&
		(!isNotificationHandled || !isBluetoothHandled);

	// The bootsplash is only hidden once the navigation is ready (see
	// RootNavigation). While the gate screen is shown it renders nothing but
	// its own content, so hide the splash here to avoid a stuck screen.
	useEffect(() => {
		if (showGate) {
			BootSplash.hide().catch(console.error);
		}
	}, [showGate]);

	const requestNotificationPermission = async () => {
		setIsRequesting(true);
		// eslint-disable-next-line react-hooks/todo -- React Compiler: no try/catch/finally support yet
		try {
			const {authorizationStatus} = await notifications.requestPermission();
			setNotificationStatus(
				authorizationStatus === AuthorizationStatus.AUTHORIZED
					? 'granted'
					: 'denied',
			);
		} catch (error) {
			console.warn('Unable to request notification permission:', error);
			setNotificationStatus('denied');
		} finally {
			setIsRequesting(false);
		}
	};

	const requestBluetooth = async () => {
		setIsRequesting(true);
		// eslint-disable-next-line react-hooks/todo -- React Compiler: no try/catch/finally support yet
		try {
			const granted = await requestBluetoothPermission();
			setBluetoothStatus(granted ? 'granted' : 'denied');
		} catch (error) {
			console.warn('Unable to request Bluetooth permission:', error);
			setBluetoothStatus('denied');
		} finally {
			setIsRequesting(false);
		}
	};

	if (!showGate) {
		if (
			Platform.OS === 'android' &&
			(!hasSkippedNotificationPermission || !hasSkippedBluetoothPermission) &&
			isNotificationHandled &&
			isBluetoothHandled
		) {
			// All permissions are granted or skipped; remember this so the
			// screen doesn't show again on subsequent launches.
			dispatch(permissionsCompleted());
		}
		return <>{children}</>;
	}

	if (notificationStatus === 'unknown') {
		// Still resolving the initial permission states.
		return null;
	}

	return (
		<SafeAreaView
			style={[styles.container, {backgroundColor: theme.colors.background}]}>
			<View style={styles.content}>
				<View style={styles.icon}>
					<Icon
						source="bell-ring-outline"
						color={theme.colors.primary}
						size={56}
					/>
				</View>
				<Text variant="headlineSmall" style={styles.title}>
					{t('onboarding.permissionsTitle')}
				</Text>

				{!isNotificationHandled && (
					<View style={styles.section}>
						<Text variant="titleMedium" style={styles.sectionTitle}>
							{t('onboarding.notificationsTitle')}
						</Text>
						<Text variant="bodyLarge" style={styles.sectionMessage}>
							{t('onboarding.notificationsMessage')}
						</Text>
						{notificationStatus === 'denied' && (
							<Text
								variant="bodyMedium"
								style={[styles.sectionMessage, {color: theme.colors.error}]}>
								{t('onboarding.notificationsDenied')}
							</Text>
						)}
						<Button
							mode="contained"
							icon="bell-outline"
							loading={isRequesting}
							disabled={isRequesting}
							style={styles.button}
							onPress={() => {
								requestNotificationPermission().catch(console.warn);
							}}>
							{t(
								notificationStatus === 'denied'
									? 'onboarding.checkNotifications'
									: 'onboarding.allowNotifications',
							)}
						</Button>
						{notificationStatus === 'denied' && (
							<Button
								mode="outlined"
								icon="cog-outline"
								disabled={isRequesting}
								style={styles.button}
								onPress={() => {
									notifications.openNotificationSettings().catch(console.warn);
								}}>
								{t('onboarding.openNotificationSettings')}
							</Button>
						)}
					</View>
				)}

				{!isBluetoothHandled && (
					<View style={styles.section}>
						<Text variant="titleMedium" style={styles.sectionTitle}>
							{t('onboarding.bluetoothTitle')}
						</Text>
						<Text variant="bodyLarge" style={styles.sectionMessage}>
							{t('onboarding.bluetoothMessage')}
						</Text>
						{bluetoothStatus === 'denied' && (
							<Text
								variant="bodyMedium"
								style={[styles.sectionMessage, {color: theme.colors.error}]}>
								{t('onboarding.bluetoothDenied')}
							</Text>
						)}
						<Button
							mode="contained"
							icon="bluetooth"
							loading={isRequesting}
							disabled={isRequesting}
							style={styles.button}
							onPress={() => {
								requestBluetooth().catch(console.warn);
							}}>
							{t('onboarding.allowBluetooth')}
						</Button>
					</View>
				)}

				<Button
					mode="text"
					testID="skipNotificationPermission"
					disabled={isRequesting}
					style={styles.button}
					onPress={() => dispatch(permissionsCompleted())}>
					{t('onboarding.continueWithoutPermissions')}
				</Button>
			</View>
		</SafeAreaView>
	);
};
