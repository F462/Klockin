import {useEffect, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {ScrollView, StyleSheet, View} from 'react-native';
import {
	Button,
	Modal,
	Portal,
	Text,
	TextInput,
	useTheme,
} from 'react-native-paper';

import {useAppSelector} from 'src/features/data/context/store';
import {useStyle} from 'src/features/theming/utils/useStyle';
import {selectMergedColorPalette} from '../context/colorsSelectors';
import {ColorEntry} from '../types';

const styles = StyleSheet.create({
	modal: {
		padding: 20,
		margin: 16,
		maxHeight: '85%',
	},
	header: {
		marginBottom: 8,
	},
	field: {
		marginVertical: 6,
	},
	message: {
		marginTop: 10,
	},
	hint: {
		marginTop: 10,
	},
	actions: {
		flexDirection: 'row',
		flexWrap: 'wrap',
		justifyContent: 'flex-end',
		marginTop: 16,
		gap: 12,
	},
	preview: {
		width: 32,
		height: 32,
		borderRadius: 16,
		borderWidth: 1,
	},
});

const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const NAMED_COLOR = /^[a-zA-Z]+$/;

export const ColorModal = ({
	visible,
	onHideModal,
	onSave,
}: {
	visible: boolean;
	onHideModal: () => void;
	/** Called with the created entry when the user saves a new color. */
	onSave: (entry: ColorEntry) => void;
}) => {
	const {t} = useTranslation();
	const theme = useTheme();
	const palette = useAppSelector(selectMergedColorPalette);

	const dynamicStyles = useStyle(
		() => ({
			modal: {
				backgroundColor: theme.colors.background,
			},
			errorText: {
				color: theme.colors.error,
			},
			hintText: {
				color: theme.colors.onSurfaceVariant,
			},
			preview: {
				borderColor: theme.colors.outline,
			},
		}),
		[
			theme.colors.background,
			theme.colors.error,
			theme.colors.onSurfaceVariant,
			theme.colors.outline,
		],
	);

	const [name, setName] = useState('');
	const [color, setColor] = useState('#ff0000');
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!visible) {
			// Clear the form while hidden, so stale input from a previous open
			// cannot pre-fill the next open.
			setName('');
			setColor('#ff0000');
			setError(null);
			return;
		}

		setName('');
		setColor('#ff0000');
		setError(null);
	}, [visible]);

	const trimmedName = name.trim();
	const isTooShort = trimmedName.length > 0 && trimmedName.length < 2;
	const isInvalidColor =
		color.length > 0 &&
		!HEX_COLOR.test(color) &&
		!NAMED_COLOR.test(color) &&
		!palette.some((entry) => entry.name === color);
	const hasDuplicate = palette.some(
		(entry) =>
			entry.name.toLocaleLowerCase() === trimmedName.toLocaleLowerCase(),
	);
	const canSave =
		trimmedName.length >= 2 &&
		color.length > 0 &&
		!isInvalidColor &&
		!hasDuplicate;

	const save = () => {
		if (!canSave) {
			return;
		}
		onSave({id: trimmedName, name: trimmedName, color});
		onHideModal();
	};

	return (
		<Portal>
			<Modal
				visible={visible}
				onDismiss={onHideModal}
				contentContainerStyle={[styles.modal, dynamicStyles.modal]}>
				<Text variant="titleLarge" style={styles.header}>
					{t('addColor')}
				</Text>
				<ScrollView>
					<TextInput
						accessibilityLabel={t('colorName')}
						label={`${t('name')} *`}
						mode="outlined"
						maxLength={100}
						style={styles.field}
						value={name}
						onChangeText={setName}
					/>
					<TextInput
						accessibilityLabel={t('colorValue')}
						label={`${t('color')} *`}
						mode="outlined"
						maxLength={32}
						style={styles.field}
						value={color}
						onChangeText={setColor}
					/>
					<View
						style={[
							styles.preview,
							{backgroundColor: color || theme.colors.surface},
							dynamicStyles.preview,
						]}
					/>
					{!canSave && (isTooShort || isInvalidColor || hasDuplicate) && (
						<Text style={[styles.message, dynamicStyles.errorText]}>
							{error ??
								(isTooShort || isInvalidColor
									? t('colorInvalidName')
									: t('colorAlreadyExists'))}
						</Text>
					)}
					<Text
						variant="bodySmall"
						style={[styles.hint, dynamicStyles.hintText]}>
						{t('colorsHint')}
					</Text>
				</ScrollView>
				<View style={styles.actions}>
					<Button onPress={onHideModal}>{t('cancel')}</Button>
					<Button mode="contained" disabled={!canSave} onPress={save}>
						{t('save')}
					</Button>
				</View>
			</Modal>
		</Portal>
	);
};
