import dayjs from 'dayjs';
import uuid from 'react-native-uuid';

import {api} from 'src/features/account/utils/ApiClient';
import {createAppAsyncThunk} from 'src/features/data/middleware/createAppAsyncThunk';
import {selectTimesheetDeletionsState} from 'src/features/synchronization/context/synchronizationSelectors';
import {
	selectKnownRemoteTimesheetIds,
	selectOnlyLocalTimesheets,
} from '../context/timesheetsSelectors';
import {timesheetsUpdated} from '../context/timesheetsSlice';
import {Timesheet, TimesheetFromApi} from '../types';

/**
 * The Kimai API paginates its list responses and caps the page size at 500
 * entries, so a single request can return at most 500 timesheets.
 */
export const TIMESHEET_PAGE_SIZE = 500;

/**
 * Builds the query string for one page of timesheets started within the given
 * range. Ordering by start time keeps the pagination stable across requests.
 */
export const buildTimesheetPageQuery = (
	begin: dayjs.Dayjs,
	end: dayjs.Dayjs,
	page: number,
): string =>
	new URLSearchParams({
		begin: begin.format('YYYY-MM-DDTHH:mm:ss'),
		end: end.format('YYYY-MM-DDTHH:mm:ss'),
		orderBy: 'begin',
		order: 'ASC',
		size: String(TIMESHEET_PAGE_SIZE),
		page: String(page),
	}).toString();

/**
 * Fetches all timesheets of the current year from the server.
 *
 * The API only returns a single page of at most 500 entries per request, so
 * this follows the pagination until every timesheet of the year has been
 * loaded. The results are mapped to local ids (keeping already known mappings
 * and unsynced local timesheets) and written to the store.
 */
export const fetchTimesheets = createAppAsyncThunk(
	'timesheets/fetchTimesheets',
	async (_, {dispatch, getState}) => {
		try {
			const begin = dayjs().startOf('year');
			const end = dayjs().endOf('year');

			const fetchedElements: Array<TimesheetFromApi> = [];

			let page = 1;
			for (;;) {
				let response: Array<TimesheetFromApi>;
				try {
					response = await api.get<Array<TimesheetFromApi>>(
						`api/timesheets?${buildTimesheetPageQuery(begin, end, page)}`,
					);
				} catch (error: any) {
					// A 404 means the requested page does not exist, i.e. the
					// last available page has already been fetched.
					if (error?.status === 404) {
						break;
					}
					throw error;
				}

				fetchedElements.push(...response);

				// A short page is the last page, so we have all the data.
				if (response.length < TIMESHEET_PAGE_SIZE) {
					break;
				}

				page += 1;
			}

			// Snapshot local state after the network requests finish so that
			// timesheets started, edited, synced, or deleted while the fetch
			// was in flight are not overwritten or resurrected.
			const currentState = getState();
			const knownRemoteTimesheetIds =
				selectKnownRemoteTimesheetIds(currentState);
			const onlyLocalTimesheets = selectOnlyLocalTimesheets(currentState);
			const pendingDeletedRemoteIds =
				selectTimesheetDeletionsState(currentState);

			const newTimesheetsIdTable: {[id: string]: number} = {};

			const allTimesheets: {[id: string]: Timesheet} = {
				...onlyLocalTimesheets,
			};

			for (const element of fetchedElements) {
				if (pendingDeletedRemoteIds[element.id] !== undefined) {
					continue;
				}

				const idInKnownRemoteTimesheetTable =
					knownRemoteTimesheetIds[element.id];

				const id = (() => {
					if (idInKnownRemoteTimesheetTable) {
						return idInKnownRemoteTimesheetTable;
					}

					const newId = uuid.v4();

					newTimesheetsIdTable[newId] = element.id;

					return newId;
				})();

				allTimesheets[id] = {...element, id};
			}

			// Preserve local timesheets that are already synced (registered in
			// the id table) but missing from the server response. This can
			// happen right after a timesheet has been created or updated when
			// the server's list query does not yet include it (e.g. read
			// replication lag or API caching). Dropping it here would leave a
			// dangling active timesheet id, so a just-started timesheet would
			// no longer be considered running.
			const {timesheets: localTimesheets, timesheetIdTable} =
				currentState.timesheets;
			for (const localId of Object.keys(localTimesheets)) {
				if (
					timesheetIdTable[localId] !== undefined &&
					allTimesheets[localId] === undefined
				) {
					allTimesheets[localId] = localTimesheets[localId];
				}
			}

			dispatch(
				timesheetsUpdated({timesheets: allTimesheets, newTimesheetsIdTable}),
			);
		} catch (error: any) {
			console.warn(`Got error on fetch request: ${error.toString()}`);
		}
	},
);
