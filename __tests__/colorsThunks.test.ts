import {configureStore} from '@reduxjs/toolkit';

import {api} from 'src/features/account/utils/ApiClient';
import {
	colorCreated,
	colorsReceived,
	colorsReducer,
} from 'src/features/colors/context/colorsSlice';
import {
	createColor,
	deleteColor,
	fetchColors,
} from 'src/features/colors/middleware/colorsThunks';
import type {AppDispatch} from 'src/features/data/context/store';

jest.mock('src/features/account/utils/ApiClient', () => ({
	api: {
		get: jest.fn(),
		isConfigured: jest.fn(),
	},
	ApiClient: {getInstance: jest.fn()},
}));

const configureTestStore = () =>
	configureStore({reducer: {colors: colorsReducer}});

type TestStore = Omit<ReturnType<typeof configureTestStore>, 'dispatch'> & {
	dispatch: AppDispatch;
};

describe('colors thunks', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	it('loads the server palette into the store', async () => {
		(api.get as jest.Mock).mockResolvedValue({Red: '#ff0000'});
		const store = configureTestStore() as TestStore;

		await store.dispatch(fetchColors());

		expect(api.get).toHaveBeenCalledWith('api/config/colors');
		expect(store.getState().colors.colors).toEqual({
			Red: {id: 'Red', name: 'Red', color: '#ff0000'},
		});
	});

	it('does not reject when the request fails offline', async () => {
		(api.get as jest.Mock).mockRejectedValue(
			new TypeError('Network request failed'),
		);
		const store = configureTestStore() as TestStore;
		store.dispatch(colorCreated({name: 'local', color: '#111111'}));

		const result = await store.dispatch(fetchColors());

		expect(fetchColors.fulfilled.match(result)).toBe(true);
		expect(store.getState().colors.colors.local).toEqual({
			id: 'local',
			name: 'local',
			color: '#111111',
		});
	});

	it('creates a color entry locally', async () => {
		const store = configureTestStore() as TestStore;

		await store.dispatch(createColor({name: 'Teal', color: '#008080'}));

		expect(store.getState().colors.colors.Teal).toEqual({
			id: 'Teal',
			name: 'Teal',
			color: '#008080',
		});
	});

	it('removes a color entry', async () => {
		const store = configureTestStore() as TestStore;
		store.dispatch(colorsReceived({Red: '#ff0000'}));

		await store.dispatch(deleteColor('Red'));

		expect(store.getState().colors.colors).toEqual({});
	});
});
