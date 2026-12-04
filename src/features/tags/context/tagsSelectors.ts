import {createSelector} from '@reduxjs/toolkit';

import {RootState} from 'src/features/data/context/store';
import {Tag} from '../types';

const selectTagsState = (state: RootState) => state.tags;

export const selectTags = createSelector(
	[selectTagsState],
	(tagsState) => tagsState.tags,
);

export const selectTagList = createSelector([selectTags], (tags) =>
	Object.values(tags).sort((first, second) =>
		first.name.localeCompare(second.name),
	),
);

/**
 * Tags indexed by lower-cased name for O(1) lookups. Prefer this over
 * `selectTagList` + `.find(...)` when you only need to resolve individual
 * tags by name (e.g. inside list rows), as it avoids a linear scan per tag.
 */
export const selectTagNameToTagMap = createSelector([selectTags], (tags) => {
	const map = new Map<string, Tag>();
	for (const tag of Object.values(tags)) {
		map.set(tag.name.toLocaleLowerCase(), tag);
	}
	return map;
});

export const selectHasUnsynchronizedTags = createSelector(
	[selectTags],
	(tags) => Object.values(tags).some((tag) => tag.id < 0),
);
