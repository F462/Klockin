import React from 'react';
import {StyleProp, StyleSheet, ViewStyle} from 'react-native';
import {RadioButton, useTheme} from 'react-native-paper';

import {PressableOpacity} from './PressableOpacity';

const styles = StyleSheet.create({
	container: {
		flex: 1,
		flexDirection: 'row',
		marginHorizontal: 10,
		marginVertical: 5,
	},
});

export const ListItem = ({
	isSelected,
	style,
	onPress,
	onLongPress,
	children,
}: React.PropsWithChildren<{
	isSelected?: boolean;
	style?: StyleProp<ViewStyle>;
	onPress?: () => void;
	onLongPress?: () => void;
}>) => {
	const theme = useTheme();
	const combinedStyle = [styles.container, style];
	return (
		<PressableOpacity
			style={combinedStyle}
			onPress={onPress}
			onLongPress={onLongPress}
			disabled={onPress === undefined && onLongPress === undefined}>
			{isSelected === undefined ? null : (
				<RadioButton
					status={isSelected ? 'checked' : 'unchecked'}
					value={String(isSelected)}
					color={theme.colors.primary}
				/>
			)}
			{children}
		</PressableOpacity>
	);
};
