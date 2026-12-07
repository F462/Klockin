import {createSelector} from '@reduxjs/toolkit';

import {RootState} from 'src/features/data/context/store';
import {ColorEntry} from '../types';

const selectColorsState = (state: RootState) => state.colors;

export const selectColors = createSelector(
	[selectColorsState],
	(colorsState) => colorsState.colors,
);

/**
 * The merged color palette: the entries configured on the server (received via
 * the `api/config/colors` endpoint) plus the entries that were created locally
 * and are not (yet) part of the server palette. Sorted case-insensitively by
 * name.
 */
export const selectMergedColorPalette = createSelector(
	[selectColors],
	(colors) =>
		Object.values<ColorEntry>(colors).sort((first, second) =>
			first.name.localeCompare(second.name),
		),
);

/** The color palette as a name → color map for lookups. */
export const selectColorPaletteMap = createSelector([selectColors], (colors) =>
	Object.fromEntries(
		Object.values(colors).map((entry) => [entry.name, entry.color]),
	),
);
