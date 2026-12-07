import {useTranslation} from 'react-i18next';

import {useAppDispatch} from 'src/features/data/context/store';
import {EntityItemContextMenu} from 'src/ui/EntityItemContextMenu';
import {deleteColor} from '../middleware/colorsThunks';
import {ColorEntry} from '../types';

export const ColorItemContextMenu = ({
	entry,
	visible,
	onHideMenu,
}: {
	entry: ColorEntry;
	visible: boolean;
	onHideMenu: () => void;
}) => {
	const {t} = useTranslation();
	const dispatch = useAppDispatch();
	const onConfirmDelete = () => {
		dispatch(deleteColor(entry.id)).catch(console.error);
	};

	return (
		<EntityItemContextMenu
			visible={visible}
			onHideMenu={onHideMenu}
			title={entry.name}
			deleteTitle={t('deleteColor')}
			deleteWarning={t('deleteColorWarning')}
			onConfirmDelete={onConfirmDelete}
			canEdit={false}
		/>
	);
};
