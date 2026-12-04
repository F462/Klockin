import React, {useState} from 'react';
import {FlatList} from 'react-native';
import {Divider} from 'react-native-paper';

export function DividedList<T>({
	data,
	renderItem,
	onRefresh,
	showDividers = false,
	scrollEnabled = true,
	emptyComponent,
}: {
	data: Array<T>;
	renderItem: React.ComponentProps<typeof FlatList<T>>['renderItem'];
	onRefresh?: () => Promise<unknown>;
	showDividers?: boolean;
	scrollEnabled?: boolean;
	emptyComponent?: React.ReactElement;
}) {
	const [refreshing, setRefreshing] = useState(false);
	const dividerCallback = () => <Divider />;
	const refreshCallback = () => {
		if (!onRefresh) {
			return;
		}

		setRefreshing(true);
		Promise.resolve()
			.then(onRefresh)
			.catch(console.warn)
			.finally(() => setRefreshing(false));
	};

	return (
		<FlatList
			data={data}
			renderItem={renderItem}
			ItemSeparatorComponent={showDividers ? dividerCallback : undefined}
			ListEmptyComponent={emptyComponent}
			refreshing={refreshing}
			onRefresh={onRefresh ? refreshCallback : undefined}
			scrollEnabled={scrollEnabled}
		/>
	);
}
