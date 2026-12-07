import {selectMergedColorPalette} from 'src/features/colors/context/colorsSelectors';
import {
	colorCreated,
	colorRemoved,
	colorsReceived,
	colorsReducer,
} from 'src/features/colors/context/colorsSlice';
import type {RootState} from 'src/features/data/context/store';

describe('colorsSlice', () => {
	const initialState = () => colorsReducer(undefined, {type: 'init'});

	it('starts with an empty palette', () => {
		expect(initialState().colors).toEqual({});
	});

	it('stores the server palette keyed by name', () => {
		const state = colorsReducer(
			initialState(),
			colorsReceived({Red: '#ff0000', Blue: '#0000ff'}),
		);

		expect(state.colors).toEqual({
			Red: {id: 'Red', name: 'Red', color: '#ff0000'},
			Blue: {id: 'Blue', name: 'Blue', color: '#0000ff'},
		});
	});

	it('preserves locally created colors that are not on the server', () => {
		let state = colorsReducer(
			initialState(),
			colorCreated({name: 'Local', color: '#123456'}),
		);
		state = colorsReducer(state, colorsReceived({Red: '#ff0000'}));

		expect(Object.keys(state.colors).sort()).toEqual(['Local', 'Red']);
		expect(state.colors.Local).toEqual({
			id: 'Local',
			name: 'Local',
			color: '#123456',
		});
	});

	it('lets the server entry win over a local entry with different casing', () => {
		let state = colorsReducer(
			initialState(),
			colorCreated({name: 'local', color: '#111111'}),
		);
		state = colorsReducer(state, colorsReceived({Local: '#ff0000'}));

		expect(Object.keys(state.colors)).toEqual(['Local']);
		expect(state.colors.Local).toEqual({
			id: 'Local',
			name: 'Local',
			color: '#ff0000',
		});
	});

	it('ignores duplicate and empty local color names', () => {
		let state = colorsReducer(
			initialState(),
			colorCreated({name: 'Red', color: '#111111'}),
		);
		state = colorsReducer(state, colorCreated({name: 'red', color: '#222222'}));
		state = colorsReducer(state, colorCreated({name: '  ', color: '#333333'}));

		expect(Object.keys(state.colors)).toEqual(['Red']);
	});

	it('removes a color entry by id', () => {
		let state = colorsReducer(initialState(), colorsReceived({Red: '#ff0000'}));
		state = colorsReducer(state, colorRemoved('Red'));

		expect(state.colors).toEqual({});
	});
});

describe('selectMergedColorPalette', () => {
	it('sorts the entries by name case-insensitively', () => {
		const state = {
			colors: colorsReducer(
				undefined,
				colorsReceived({beta: '#2', Alpha: '#1'}),
			),
		} as RootState;

		const palette = selectMergedColorPalette(state);
		expect(palette.map((entry) => entry.name)).toEqual(['Alpha', 'beta']);
	});
});
