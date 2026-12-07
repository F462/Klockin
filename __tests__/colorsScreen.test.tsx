import {configureStore} from '@reduxjs/toolkit';
import {fireEvent, render, waitFor} from '@testing-library/react-native';
import React from 'react';
import {Provider as PaperProvider} from 'react-native-paper';
import {Provider} from 'react-redux';

import {accountReducer} from 'src/features/account/context/accountSlice';
import {api} from 'src/features/account/utils/ApiClient';
import {ColorsScreen} from 'src/features/colors/components/ColorsScreen';
import {colorsReducer} from 'src/features/colors/context/colorsSlice';

jest.mock('src/features/account/utils/ApiClient', () => ({
	api: {
		get: jest.fn(),
		isConfigured: jest.fn(),
	},
	ApiClient: {getInstance: jest.fn()},
}));

const makeStore = () =>
	configureStore({reducer: {account: accountReducer, colors: colorsReducer}});

const renderScreen = () => {
	const store = makeStore();
	const view = render(
		<Provider store={store}>
			<PaperProvider>
				<ColorsScreen />
			</PaperProvider>
		</Provider>,
	);
	return {store, view};
};

describe('ColorsScreen', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		(api.get as jest.Mock).mockResolvedValue({Red: '#ff0000'});
	});

	it('loads and shows the server palette', async () => {
		const {view} = renderScreen();

		await waitFor(() => expect(view.getByText('Red')).toBeTruthy());
		expect(api.get).toHaveBeenCalledWith('api/config/colors');
	});

	it('shows the empty state when the server has no colors', async () => {
		(api.get as jest.Mock).mockResolvedValue({});
		const {view} = renderScreen();

		await waitFor(() => expect(view.getByText('noColors')).toBeTruthy());
	});

	it('adds a locally created color to the list', async () => {
		const {view} = renderScreen();

		await waitFor(() => expect(view.getByText('Red')).toBeTruthy());

		fireEvent.press(view.getByText('addColor'));
		fireEvent.changeText(view.getByLabelText('colorName'), 'Teal');
		fireEvent.changeText(view.getByLabelText('colorValue'), '#008080');
		fireEvent.press(view.getByText('save'));

		await waitFor(() => expect(view.getByText('Teal')).toBeTruthy());
	});
});
