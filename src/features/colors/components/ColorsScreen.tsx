import React, {useEffect, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {StyleSheet, View} from 'react-native';
import {FAB, Text, useTheme} from 'react-native-paper';

import {useCan} from 'src/features/account/utils/useCan';
import {useAppDispatch, useAppSelector} from 'src/features/data/context/store';
import {useStyle} from 'src/features/theming/utils/useStyle';
import {BaseScreen} from 'src/ui/BaseScreen';
import {DividedList} from 'src/ui/DividedList';
import {EntityListItem} from 'src/ui/EntityListItem';
import {selectMergedColorPalette} from '../context/colorsSelectors';
import {createColor, fetchColors} from '../middleware/colorsThunks';
import {ColorEntry} from '../types';
import {ColorItemContextMenu} from './ColorItemContextMenu';
import {ColorModal} from './ColorModal';

const styles = StyleSheet.create({
	fab: {
		position: 'absolute',
		right: 20,
		bottom: 20,
	},
	emptyState: {
		alignItems: 'center',
		flex: 1,
		justifyContent: 'center',
		padding: 24,
	},
});

const EmptyState = () => {
	const {t} = useTranslation();
	const theme = useTheme();
	const dynamicStyles = useStyle(
		() => ({
			title: {color: theme.colors.onSurface},
			hint: {color: theme.colors.onSurfaceVariant},
		}),
		[theme.colors.onSurface, theme.colors.onSurfaceVariant],
	);

	return (
		<View style={styles.emptyState}>
			<Text variant="titleMedium" style={dynamicStyles.title}>
				{t('noColors')}
			</Text>
			<Text variant="bodySmall" style={dynamicStyles.hint}>
				{t('colorsHint')}
			</Text>
		</View>
	);
};

const ColorItem = ({entry}: {entry: ColorEntry}) => {
	const [contextMenuVisible, setContextMenuVisible] = useState(false);

	return (
		<>
			<ColorItemContextMenu
				entry={entry}
				visible={contextMenuVisible}
				onHideMenu={() => setContextMenuVisible(false)}
			/>
			<EntityListItem
				name={entry.name}
				color={entry.color}
				onLongPress={() => setContextMenuVisible(true)}
			/>
		</>
	);
};

export const ColorsScreen = () => {
	const {t} = useTranslation();
	const dispatch = useAppDispatch();
	const can = useCan();
	const palette = useAppSelector(selectMergedColorPalette);
	const [addModalVisible, setAddModalVisible] = useState(false);

	const onRefresh = () => dispatch(fetchColors());

	useEffect(() => {
		dispatch(fetchColors()).catch(console.error);
	}, [dispatch]);

	return (
		<BaseScreen>
			<DividedList
				data={palette}
				onRefresh={onRefresh}
				showDividers={false}
				renderItem={({item}) => <ColorItem entry={item} />}
				emptyComponent={<EmptyState />}
			/>
			{can('createActivity') && (
				<FAB
					icon="plus"
					label={t('addColor')}
					onPress={() => setAddModalVisible(true)}
					style={styles.fab}
				/>
			)}
			<ColorModal
				visible={addModalVisible}
				onHideModal={() => setAddModalVisible(false)}
				onSave={(entry) => {
					// Locally created entries live in the redux store; there is
					// no writable server endpoint for the palette, so the entry
					// becomes part of the server palette as soon as an entity
					// uses the color and the palette is refreshed.
					dispatch(createColor({name: entry.name, color: entry.color})).catch(
						console.error,
					);
				}}
			/>
		</BaseScreen>
	);
};
