import {DependencyList, useMemo} from 'react';
import {ImageStyle, TextStyle, ViewStyle} from 'react-native';

type NamedStyles<T> = {
	[P in keyof T]: ViewStyle | TextStyle | ImageStyle;
};

export function useStyle<T extends NamedStyles<T>>(
	styleObjectCreator: () => T,
	dependencies: DependencyList,
): T {
	// Plain style objects are registered lazily by React Native when they are
	// first attached to a view; using `StyleSheet.create` here would force a
	// native registration call on every dependency change for no benefit.
	// eslint-disable-next-line react-hooks/exhaustive-deps
	return useMemo(() => styleObjectCreator(), dependencies);
}
