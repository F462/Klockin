import dayjs from 'dayjs';
import React, {useState} from 'react';
import {useTranslation} from 'react-i18next';
import {
	ActivityIndicator,
	RefreshControl,
	ScrollView,
	StyleProp,
	StyleSheet,
	View,
	ViewStyle,
} from 'react-native';
import {Text, useTheme} from 'react-native-paper';

import {AdBanner} from 'src/features/ads/components/AdBanner';
import {useAppDispatch} from 'src/features/data/context/store';
import {useAppNavigation} from 'src/features/navigation/context/hooks';
import {useStyle} from 'src/features/theming/utils/useStyle';
import {fetchTimesheets} from 'src/features/timesheets/middleware/timesheetsThunks';
import {OptionSelector} from 'src/ui/Selectors/OptionSelector';
import {useMonthlyOverview} from '../context/overviewHooks';
import {formatSignedDurationInSeconds} from '../utils/overviewUtils';
import {MonthDetailCard} from './MonthDetailCard';

const styles = StyleSheet.create({
	screenContainer: {
		flex: 1,
		paddingBottom: 20,
	},
	container: {
		gap: 16,
		marginHorizontal: 16,
	},
	refreshView: {
		flex: 1,
	},
	loadingContainer: {
		flex: 1,
		alignItems: 'center',
		justifyContent: 'center',
	},
	card: {
		borderRadius: 16,
		padding: 16,
		gap: 12,
	},
	row: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		alignItems: 'center',
		gap: 16,
	},
	footerText: {
		textAlign: 'center',
	},
});

type RefreshViewProps = React.PropsWithChildren<{
	style?: StyleProp<ViewStyle>;
}>;

const RefreshView = ({children, style}: RefreshViewProps) => {
	const dispatch = useAppDispatch();

	const [refreshing, setRefreshing] = useState(false);
	const onRefresh = () => {
		setRefreshing(true);
		dispatch(fetchTimesheets())
			.then(() => setRefreshing(false))
			.catch(console.warn);
	};

	return (
		<ScrollView
			style={style}
			refreshControl={
				<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
			}>
			{children}
		</ScrollView>
	);
};

export const OverviewScreen = () => {
	const {t} = useTranslation();
	const theme = useTheme();
	const navigation = useAppNavigation();

	const monthlyOverview = useMonthlyOverview();

	const [selectedMonth, setSelectedMonth] = useState(() => dayjs().month());

	const dynamicStyles = useStyle(
		() => ({
			footerText: {
				color: theme.colors.onSurfaceVariant,
			},
			yearTotal: {
				backgroundColor: theme.colors.surfaceVariant,
			},
			yearTotalDeltaPositive: {
				color: theme.colors.primary,
			},
			yearTotalDeltaNegative: {
				color: theme.colors.error,
			},
		}),
		[
			theme.colors.onSurfaceVariant,
			theme.colors.surfaceVariant,
			theme.colors.primary,
			theme.colors.error,
		],
	);

	// The overview is computed in the background (see the overview listeners and
	// thunk) from the timesheets in the store. Until that first calculation has
	// run the screen has nothing to display yet.
	if (monthlyOverview === null) {
		return (
			<View style={styles.screenContainer} testID="overviewScreen">
				<View style={styles.loadingContainer}>
					<ActivityIndicator />
				</View>
				<AdBanner />
			</View>
		);
	}

	const yearIsPositive = monthlyOverview.yearDeltaInSeconds >= 0;
	const selectedMonthDetail =
		monthlyOverview.months.find((month) => month.month === selectedMonth) ??
		null;

	return (
		<View style={styles.screenContainer}>
			<RefreshView style={styles.refreshView}>
				<View style={styles.container} testID="overviewScreen">
					<View style={[styles.card, dynamicStyles.yearTotal]}>
						<View style={styles.row}>
							<Text variant="titleMedium">{t('total')}</Text>
							<Text
								variant="titleMedium"
								style={{
									color: yearIsPositive
										? dynamicStyles.yearTotalDeltaPositive.color
										: dynamicStyles.yearTotalDeltaNegative.color,
								}}>
								{formatSignedDurationInSeconds(
									monthlyOverview.yearDeltaInSeconds,
								)}
							</Text>
						</View>
					</View>

					<Text
						variant="bodySmall"
						style={[styles.footerText, dynamicStyles.footerText]}>
						{t('overtimeBasedOnWorkingHours')}
					</Text>

					<OptionSelector
						options={monthlyOverview.months.map((month) => ({
							value: String(month.month),
							label: month.label,
						}))}
						selectedValue={String(selectedMonth)}
						label={t('monthlyBreakdown')}
						onSelection={(value) => setSelectedMonth(Number(value))}
					/>

					{selectedMonthDetail && (
						<MonthDetailCard
							detail={selectedMonthDetail}
							onDayPress={(date) => navigation.navigate('Timesheets', {date})}
						/>
					)}
				</View>
			</RefreshView>
			<AdBanner />
		</View>
	);
};
