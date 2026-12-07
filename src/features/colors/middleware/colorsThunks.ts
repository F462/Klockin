import {api} from 'src/features/account/utils/ApiClient';
import {createAppAsyncThunk} from 'src/features/data/middleware/createAppAsyncThunk';
import {
	colorCreated,
	colorRemoved,
	colorsReceived,
} from '../context/colorsSlice';

/**
 * Loads the server-configured color palette (`api/config/colors`) and merges
 * it into the colors slice. Locally created entries that are not part of the
 * server palette are preserved by the slice, so they survive the refresh.
 *
 * If the request fails (offline, no server configured), the error is not
 * re-thrown: the locally known palette stays usable.
 */
export const fetchColors = createAppAsyncThunk(
	'colors/fetchColors',
	async (_, {dispatch}) => {
		try {
			const response =
				await api.get<Record<string, string>>('api/config/colors');
			dispatch(colorsReceived(response));
		} catch (error: unknown) {
			// Offline (or any other transport error): keep the locally known
			// colors and do not surface an error to the caller.
			console.warn(`Could not load colors: ${String(error)}`);
		}
	},
);

/**
 * Registers a color locally so that it becomes available in the app's color
 * pickers.
 *
 * The Kimai palette (`api/config/colors`) is derived from the colors used on
 * entities and cannot be written directly, so new colors are tracked in the
 * app. Once an entity on the server uses the color, the palette endpoint
 * reports it and the local entry merges with the server one (same key).
 */
export const createColor = createAppAsyncThunk<
	void,
	{name: string; color: string}
>('colors/createColor', async (payload, {dispatch}) => {
	dispatch(colorCreated(payload));
});

/**
 * Removes a color entry from the palette.
 *
 * The Kimai palette has no delete endpoint of its own, so this drops the
 * local entry; the server entry disappears on the next palette refresh once
 * no entity uses the color anymore.
 */
export const deleteColor = createAppAsyncThunk<void, string>(
	'colors/deleteColor',
	async (id, {dispatch}) => {
		dispatch(colorRemoved(id));
	},
);
