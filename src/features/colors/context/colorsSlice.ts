import {createSlice, PayloadAction} from '@reduxjs/toolkit';

import {backupDataImported} from 'src/features/backup/context/backupActions';
import {ColorEntry, ColorsState} from '../types';

const initialState: ColorsState = {
	colors: {},
};

const colorsSlice = createSlice({
	name: 'colors',
	initialState,
	reducers: {
		colorsReceived: (
			state,
			{payload}: PayloadAction<Record<string, string>>,
		) => {
			// Preserve entries that were created locally and are not part of
			// the server palette (matched case-insensitively), so a re-fetch
			// does not discard them.
			const serverNames = new Set(
				Object.keys(payload).map((name) => name.toLocaleLowerCase()),
			);
			const localColors = Object.values(state.colors).filter(
				(entry) =>
					!Object.hasOwn(payload, entry.id) &&
					!serverNames.has(entry.name.toLocaleLowerCase()),
			);
			state.colors = Object.fromEntries([
				...localColors.map((entry) => [entry.id, entry] as const),
				...Object.entries(payload).map(
					([name, color]) =>
						[name, {name, color, id: name} satisfies ColorEntry] as const,
				),
			]);
		},
		colorCreated: (
			state,
			{payload}: PayloadAction<{name: string; color: string}>,
		) => {
			const name = payload.name.trim();
			const isDuplicate = Object.values(state.colors).some(
				(entry) => entry.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
			);
			if (!name || isDuplicate) {
				return;
			}
			state.colors[name] = {id: name, name, color: payload.color};
		},
		colorRemoved: (state, {payload: id}: PayloadAction<string>) => {
			delete state.colors[id];
		},
	},
	extraReducers: (builder) => {
		builder.addCase(backupDataImported, (state, {payload}) => {
			state.colors = payload.colors?.colors ?? {};
		});
	},
});

export const {colorsReceived, colorCreated, colorRemoved} = colorsSlice.actions;
export const colorsReducer = colorsSlice.reducer;
