import {api} from 'src/features/account/utils/ApiClient';
import type {AppDispatch, RootState} from 'src/features/data/context/store';
import {createAppAsyncThunk} from 'src/features/data/middleware/createAppAsyncThunk';
import {
	selectIsTimesheetKnownToServer,
	selectRemoteTimesheetId,
} from 'src/features/timesheets/context/timesheetsSelectors';
import {timesheetDeleted} from 'src/features/timesheets/context/timesheetsSlice';
import {fetchTimesheets} from 'src/features/timesheets/middleware/timesheetsThunks';
import {Timesheet, TimesheetFromApi} from 'src/features/timesheets/types';
import {
	selectIsTimesheetDeletionRunning,
	selectIsTimesheetSyncRunning,
	selectPendingDeletedRemoteTimesheetIds,
} from '../context/synchronizationSelectors';
import {
	timesheetDeletionFailed,
	timesheetDeletionQueued,
	timesheetDeletionStarted,
	timesheetDeletionSynced,
	timesheetSynced,
	timesheetSyncFailed,
	timesheetSynchronizationStarted,
} from '../context/synchronizationSlice';

const resyncTimesheetRequests: {[timesheetId: string]: Timesheet} = {};
const activeSyncPromises: {[timesheetId: string]: Promise<void>} = {};

/**
 * Waits for any currently in-flight synchronization of `timesheetId` to settle
 * (or until `timeoutMs` elapses) so short-lived background tasks can persist
 * the resulting remote ID mapping before exiting.
 */
export const waitForTimesheetSync = async (
	timesheetId: string,
	timeoutMs = 15_000,
): Promise<void> => {
	const syncPromise = activeSyncPromises[timesheetId];
	if (syncPromise === undefined) {
		return;
	}

	let timeoutId: ReturnType<typeof setTimeout> | undefined;
	try {
		await Promise.race([
			syncPromise,
			new Promise<void>((resolve) => {
				timeoutId = setTimeout(resolve, timeoutMs);
			}),
		]);
	} finally {
		if (timeoutId !== undefined) {
			clearTimeout(timeoutId);
		}
	}
};

const syncRemoteTimesheetDeletion = async (
	remoteId: number,
	dispatch: AppDispatch,
	getState: () => RootState,
) => {
	if (selectIsTimesheetDeletionRunning(remoteId)(getState())) {
		return;
	}

	dispatch(timesheetDeletionStarted(remoteId));
	try {
		console.info(`Delete timesheet from server with remote ID ${remoteId}`);
		try {
			await api.delete(`api/timesheets/${remoteId.toString()}`);
		} catch (deleteError: any) {
			// A 404 means the remote record is already gone (e.g. it
			// shared a remote id with another local timesheet that was
			// deleted first, or was removed server-side). Treat that as
			// success so the pending deletion can be cleared;
			// rethrow any other failure.
			if (deleteError?.status !== 404) {
				throw deleteError;
			}
			console.info(`Remote timesheet ${remoteId} already deleted`);
		}
		dispatch(timesheetDeletionSynced(remoteId));
	} catch (error: any) {
		console.error(`Error while deleting sheet: ${error.toString()}`);
		dispatch(timesheetDeletionFailed(remoteId));
	}
};

export const synchronizePendingTimesheetDeletions = createAppAsyncThunk(
	'synchronization/synchronizePendingTimesheetDeletions',
	async (_, {dispatch, getState}) => {
		if (getState().network?.isInternetReachable === false) {
			return;
		}

		const pendingRemoteIds = selectPendingDeletedRemoteTimesheetIds(getState());
		for (const remoteId of pendingRemoteIds) {
			await syncRemoteTimesheetDeletion(remoteId, dispatch, getState);
		}
	},
);

export const deleteTimesheet = createAppAsyncThunk<
	void,
	{
		timesheet: Timesheet;
	}
>(
	'synchronization/deleteTimesheet',
	async ({timesheet}, {dispatch, getState}) => {
		const isKnownToServer = selectIsTimesheetKnownToServer(timesheet.id)(
			getState(),
		);
		const remoteId = isKnownToServer
			? selectRemoteTimesheetId(timesheet.id)(getState())
			: undefined;

		if (remoteId !== undefined) {
			dispatch(timesheetDeletionQueued(remoteId));
		}

		// Always delete the local timesheet immediately so deletion works
		// offline and in the presence of network/DNS errors.
		dispatch(timesheetDeleted(timesheet.id));

		if (
			remoteId !== undefined &&
			getState().network?.isInternetReachable !== false
		) {
			await syncRemoteTimesheetDeletion(remoteId, dispatch, getState);
		}
	},
);

export const synchronizeTimesheet = createAppAsyncThunk<
	void,
	{
		timesheet: Timesheet;
	}
>(
	'synchronization/synchronizeTimesheet',
	async ({timesheet}, {dispatch, getState}) => {
		if (timesheet === undefined || timesheet.id === undefined) {
			return;
		}

		if (selectIsTimesheetSyncRunning(timesheet.id)(getState())) {
			resyncTimesheetRequests[timesheet.id] = timesheet;
			return;
		}

		dispatch(timesheetSynchronizationStarted(timesheet.id));
		let syncPromise: Promise<void> | undefined;
		syncPromise = (async () => {
			let response: TimesheetFromApi;
			try {
				if (selectIsTimesheetKnownToServer(timesheet.id)(getState())) {
					const remoteId = selectRemoteTimesheetId(timesheet.id)(getState());
					console.info(
						`Timesheet ${timesheet.id} is already known to server with remote ID ${remoteId}`,
					);
					response = await api.patch<TimesheetFromApi>(
						`api/timesheets/${remoteId.toString()}`,
						{
							begin: timesheet.begin,
							end: timesheet.end,
							project: timesheet.project,
							activity: timesheet.activity,
							tags: timesheet.tags?.join(','),
						},
					);
				} else {
					console.info(
						`Timesheet ${timesheet.id} is not yet known to server, so POST a new one`,
					);
					response = await api.post<TimesheetFromApi>('api/timesheets', {
						begin: timesheet.begin,
						end: timesheet.end,
						project: timesheet.project,
						activity: timesheet.activity,
						tags: timesheet.tags?.join(','),
					});
				}

				dispatch(
					timesheetSynced({
						localId: timesheet.id,
						remoteId: response.id,
					}),
				);

				await dispatch(fetchTimesheets());
			} catch (error: any) {
				console.error(`Error while syncing sheet: ${error.toString()}`);
				dispatch(
					timesheetSyncFailed({
						id: timesheet.id,
						errorMessage:
							(error?.message as string | undefined) ??
							(error != null ? String(error) : 'Synchronization failed'),
					}),
				);
			} finally {
				if (activeSyncPromises[timesheet.id] === syncPromise) {
					delete activeSyncPromises[timesheet.id];
				}
				const queuedTimesheet = resyncTimesheetRequests[timesheet.id];
				if (queuedTimesheet !== undefined) {
					delete resyncTimesheetRequests[timesheet.id];
					dispatch(synchronizeTimesheet({timesheet: queuedTimesheet})).catch(
						console.error,
					);
				}
			}
		})();

		activeSyncPromises[timesheet.id] = syncPromise;
		await syncPromise;
	},
);
