import React, {useState} from 'react';
import {useTranslation} from 'react-i18next';
import {StyleSheet} from 'react-native';
import {List, Modal, Portal, useTheme} from 'react-native-paper';
import {Style} from 'react-native-paper/lib/typescript/components/List/utils';

import {useAppDispatch} from 'src/features/data/context/store';
import {
	deleteTimesheet,
	synchronizeTimesheet,
} from 'src/features/synchronization/middleware/synchronizationThunks';
import {useStyle} from 'src/features/theming/utils/useStyle';
import {Timesheet} from '../types';
import {EditTimesheetModal} from './EditTimesheetModal';

const styles = StyleSheet.create({
	modal: {
		padding: 20,
		margin: 20,
	},
});

const useSynchronizeTimesheet = (timesheet: Timesheet) => {
	const dispatch = useAppDispatch();

	return () => {
		dispatch(synchronizeTimesheet({timesheet})).catch(console.error);
	};
};

const useDeleteTimesheet = (timesheet: Timesheet) => {
	const dispatch = useAppDispatch();

	return () => {
		dispatch(deleteTimesheet({timesheet})).catch(console.error);
	};
};

type TimesheetItemContextMenuProps = {
	timesheet: Timesheet;
	visible: boolean;
	onHideMenu: () => void;
};

export const TimesheetItemContextMenu = ({
	timesheet,
	visible,
	onHideMenu,
}: TimesheetItemContextMenuProps) => {
	const theme = useTheme();
	const {t} = useTranslation();

	const [editTimesheetModalVisible, setEditTimesheetModalVisible] =
		useState(false);

	const onSyncItemPressed = useSynchronizeTimesheet(timesheet);
	const onEditItemPressed = () => {
		setEditTimesheetModalVisible(true);
	};
	const onDeleteItemPressed = useDeleteTimesheet(timesheet);

	const dynamicStyles = useStyle(
		() => ({
			modal: {
				backgroundColor: theme.colors.background,
			},
		}),
		[theme.colors.background],
	);

	const modalEntries = [
		{
			text: t('synchronize'),
			icon: 'cloud-sync-outline',
			onPress: onSyncItemPressed,
		},
		{
			text: t('edit'),
			icon: 'pencil-outline',
			onPress: onEditItemPressed,
		},
		{
			text: t('delete'),
			icon: 'delete-outline',
			onPress: onDeleteItemPressed,
		},
	];

	const createListIcon = (
		props: {color: string; style: Style},
		iconName: string,
	) => <List.Icon {...props} icon={iconName} />;

	return (
		<>
			<Portal>
				<EditTimesheetModal
					timesheet={timesheet}
					visible={editTimesheetModalVisible}
					onHideModal={() => setEditTimesheetModalVisible(false)}
				/>
				<Modal
					visible={visible}
					onDismiss={onHideMenu}
					contentContainerStyle={[styles.modal, dynamicStyles.modal]}>
					<>
						{modalEntries.map((modalEntry) => {
							return (
								<List.Item
									key={modalEntry.text}
									title={modalEntry.text}
									onPress={() => {
										modalEntry.onPress();
										onHideMenu();
									}}
									left={(props) => createListIcon(props, modalEntry.icon)}
								/>
							);
						})}
					</>
				</Modal>
			</Portal>
		</>
	);
};
