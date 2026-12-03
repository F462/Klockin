import React, {useCallback} from 'react';
import {useTranslation} from 'react-i18next';
import {ActivityIndicator, StyleSheet, View} from 'react-native';
import {Button, Text, useTheme} from 'react-native-paper';

import {useAppDispatch, useAppSelector} from 'src/features/data/context/store';
import {
	selectPremiumAvailable,
	selectPremiumChecking,
	selectPremiumError,
	selectPremiumPurchasing,
	selectPremiumUnlocked,
} from '../context/premiumSelectors';
import {errorCleared} from '../context/premiumSlice';
import {purchasePremium, verifyPremium} from '../middleware/premiumThunks';

const styles = StyleSheet.create({
	container: {
		marginHorizontal: 20,
		marginVertical: 10,
		padding: 16,
		gap: 12,
	},
	title: {
		marginBottom: 0,
	},
	description: {
		marginBottom: 4,
	},
	row: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'center',
		gap: 8,
	},
	buttons: {
		gap: 8,
	},
});

/**
 * "Klockin Premium" section shown on the About screen in the **ads** Play
 * build. Allows the user to remove all ads with a one-time in-app purchase or
 * restore a previous one.
 *
 * Hidden entirely in ad-free builds (`ADS_ENABLED=false`), where ads are
 * already removed at build time and `available` is `false`.
 */
export const PremiumCard = () => {
	const {t} = useTranslation();
	const theme = useTheme();
	const dispatch = useAppDispatch();

	const available = useAppSelector(selectPremiumAvailable);
	const unlocked = useAppSelector(selectPremiumUnlocked);
	const checking = useAppSelector(selectPremiumChecking);
	const purchasing = useAppSelector(selectPremiumPurchasing);
	const error = useAppSelector(selectPremiumError);

	const onRemoveAds = useCallback(() => {
		dispatch(errorCleared());
		dispatch(purchasePremium()).catch((err) => {
			console.warn('[premium] purchase thunk rejected:', err);
		});
	}, [dispatch]);

	const onRestore = useCallback(() => {
		dispatch(errorCleared());
		dispatch(verifyPremium()).catch((err) => {
			console.warn('[premium] restore thunk rejected:', err);
		});
	}, [dispatch]);

	if (!available) {
		return null;
	}

	// Success state: premium is active.
	if (unlocked) {
		return (
			<View style={styles.container} testID="premiumCard">
				<Text variant="titleMedium">{t('premium.title')}</Text>
				<Text>{t('premium.removeAdsSuccess')}</Text>
			</View>
		);
	}

	const busy = checking || purchasing;

	return (
		<View style={styles.container} testID="premiumCard">
			<Text variant="titleMedium" style={styles.title}>
				{t('premium.title')}
			</Text>
			<Text variant="bodyMedium" style={styles.description}>
				{t('premium.description')}
			</Text>

			{error !== null && (
				<Text variant="bodySmall" style={{color: theme.colors.error}}>
					{error}
				</Text>
			)}

			{busy && (
				<View style={styles.row}>
					<ActivityIndicator size="small" />
					<Text variant="bodySmall">
						{purchasing ? t('premium.purchasing') : t('premium.checking')}
					</Text>
				</View>
			)}

			<View style={styles.buttons}>
				<Button
					mode="contained"
					onPress={onRemoveAds}
					disabled={busy}
					testID="premiumRemoveAdsButton">
					{t('premium.removeAds')}
				</Button>
				<Button
					mode="text"
					onPress={onRestore}
					disabled={busy}
					testID="premiumRestoreButton">
					{t('premium.restore')}
				</Button>
			</View>
		</View>
	);
};
