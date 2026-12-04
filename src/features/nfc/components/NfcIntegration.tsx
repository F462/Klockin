import {useEffect, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {Platform} from 'react-native';
import NfcManager, {
	NfcEvents,
	NfcTech,
	TagEvent,
} from 'react-native-nfc-manager';

import {selectIsSessionUnlocked} from 'src/features/appState/context/appStateSelectors';
import {
	useAppDispatch,
	useAppSelector,
	waitForStoreRehydration,
} from 'src/features/data/context/store';
import {navigateToScreen} from 'src/features/navigation/context/navigationRef';
import {useAppAlert} from 'src/ui/AppAlertModal';
import {
	selectIsNfcScanning,
	selectNfcReprogrammingTagId,
} from '../context/nfcSelectors';
import {nfcReprogrammingStopped, nfcScanningStopped} from '../context/nfcSlice';
import {nfcTagDetected} from '../middleware/nfcThunks';

/**
 * `NfcManager.start()` re-parses the activity's launch intent on every call,
 * so without this guard a remount (e.g. a dev reload) would re-process the
 * tag that cold-started the app. Event-driven tags are always fresh and are
 * therefore unaffected.
 */
let consumedBackgroundTagId: string | undefined;

const isAndroid = Platform.OS === 'android';

const delay = (ms: number) =>
	new Promise<void>((resolve) => {
		setTimeout(resolve, ms);
	});

/**
 * Headless integration component that reacts to NFC tag scans.
 *
 * Depending on the current app state it either:
 * - Registers the tag as a new known NFC tag (when scanning mode is active),
 * - Or, if the tag is already known, toggles the active timesheet using the
 *   tag's configured project and activity, falling back to the globally
 *   selected ones. Unknown tags cannot start or stop a timesheet.
 *
 * It works independently of any UI button:
 * - Android foreground: foreground dispatch fires `DiscoverTag`.
 * - Android background: the NFC intent re-activates the app and delivers the
 *   tag via `onNewIntent` (emitted as `DiscoverTag`).
 * - Android cold start: `start()` caches the launching tag; it is picked up
 *   via `getBackgroundTag()` (no event is emitted on cold start).
 * - iOS: background tags arrive through the user-activity bridge as
 *   `DiscoverBackgroundTag`.
 *
 * When a tag cannot start a timesheet (unknown tag, or no project or
 * activity resolved), the thunk rejects with an i18n key, which is surfaced
 * through an alert that guides the user to the NFC tags screen.
 */
export const NfcIntegration = () => {
	const {t} = useTranslation();
	const showAlert = useAppAlert();
	const dispatch = useAppDispatch();
	const isSessionUnlocked = useAppSelector(selectIsSessionUnlocked);
	const isScanning = useAppSelector(selectIsNfcScanning);
	const reprogrammingTagId = useAppSelector(selectNfcReprogrammingTagId);
	const isWaitingForTag = isScanning || reprogrammingTagId !== undefined;
	const waitingForTagRef = useRef(isWaitingForTag);
	waitingForTagRef.current = isWaitingForTag;
	const [isNfcReady, setIsNfcReady] = useState(false);
	const [pendingRegistrationAlert, setPendingRegistrationAlert] =
		useState(false);

	useEffect(() => {
		if (isSessionUnlocked && pendingRegistrationAlert) {
			showAlert(t('nfc.registeredTitle'), t('nfc.registered'));
			setPendingRegistrationAlert(false);
		}
	}, [isSessionUnlocked, pendingRegistrationAlert, showAlert, t]);

	const handleTag = async (
		tagId: string | undefined,
		technologyAlreadyRequested = false,
	): Promise<boolean> => {
		if (!tagId) {
			return false;
		}

		// An NFC scan can cold-start (or re-activate) the app before
		// redux-persist has rehydrated the persisted state. Wait for
		// rehydration so the tag is recognized and the active/paused
		// timesheet state is correct when the thunk decides whether to
		// stop the running timesheet or start a new one (e.g. starting a
		// new timesheet with the tag's config after the notification was
		// paused).
		await waitForStoreRehydration();

		const request = technologyAlreadyRequested
			? {id: tagId, technologyAlreadyRequested: true as const}
			: tagId;
		const result = await dispatch(nfcTagDetected(request));
		if (nfcTagDetected.fulfilled.match(result)) {
			const payload = result.payload;
			if (payload && payload.kind === 'registered') {
				// The tag was added, but the NFC record could not be written
				// to it; it will not open the app from the background.
				if (!payload.programmed) {
					showAlert(t('warning'), t('nfc.programFailed'), [
						{
							text: t('nfc.goToScreen'),
							onPress: () => navigateToScreen('NfcTags'),
						},
					]);
				} else {
					setPendingRegistrationAlert(true);
				}
				return true;
			} else if (payload && payload.kind === 'reprogrammed') {
				showAlert(
					payload.programmed ? t('nfc.programmedTitle') : t('warning'),
					payload.programmed ? t('nfc.programmed') : t('nfc.programFailed'),
				);
				return true;
			}
			return false;
		}
		if (nfcTagDetected.rejected.match(result)) {
			if (typeof result.payload === 'string') {
				showAlert(t('warning'), t(result.payload), [
					{
						text: t('nfc.goToScreen'),
						onPress: () => navigateToScreen('NfcTags'),
					},
				]);
			} else {
				// A dependent thunk threw instead of rejecting with an i18n
				// key; surface it in the logs rather than showing raw text.
				console.warn('nfcTagDetected rejected unexpectedly', result.payload);
			}
		}
		return false;
	};

	// Always call the latest `handleTag` without making the effects below
	// depend on its (unstable) render-scoped identity.
	const handleTagRef = useRef(handleTag);
	handleTagRef.current = handleTag;

	useEffect(() => {
		let disposed = false;

		// `setEventListener` expects a synchronous callback, so wrap the async
		// handler to keep the promise from floating.
		const onTag = (evt: TagEvent) => {
			if (evt.id) {
				// Tags delivered via `DiscoverBackgroundTag` are also cached
				// as the background tag; mark them consumed so a later `start()`
				// re-read of the launch intent does not process them twice.
				consumedBackgroundTagId = evt.id;
			}
			if (!waitingForTagRef.current) {
				handleTagRef.current(evt.id).catch(console.warn);
			}
		};

		const initialize = async () => {
			try {
				// `start()` can transiently fail while the activity is not yet
				// attached during a cold start; retry briefly before giving up.
				let started = false;
				for (let attempt = 1; attempt <= 3 && !started; attempt++) {
					if (disposed) {
						return;
					}
					try {
						await NfcManager.start();
						started = true;
					} catch (error) {
						if (attempt === 3) {
							// eslint-disable-next-line react-hooks/todo -- React Compiler: no throw in try/catch
							throw error;
						}
						await delay(250);
					}
				}

				// Foreground dispatch registration is best-effort: even when it
				// fails, the cold-start tag below must still be processed.
				try {
					await NfcManager.registerTagEvent();
					if (!disposed) {
						setIsNfcReady(true);
					}
				} catch (error) {
					console.warn('NFC tag event registration failed', error);
				}

				// On Android `start()` caches the tag that launched the app
				// (cold start); it is not emitted as an event, so it has to be
				// read back explicitly. `getBackgroundTag` is not implemented
				// on iOS, where such tags arrive as `DiscoverBackgroundTag`.
				if (isAndroid) {
					const backgroundTag = await NfcManager.getBackgroundTag();
					const backgroundTagId = backgroundTag?.id;
					if (
						!disposed &&
						backgroundTagId &&
						backgroundTagId !== consumedBackgroundTagId
					) {
						onTag(backgroundTag);
					}
					await NfcManager.clearBackgroundTag();
				}
			} catch (error) {
				// The user can simply tap the tag again once NFC is available;
				// nothing to surface here.
				console.warn('NFC initialization failed', error);
			}
		};

		// Subscribe before initializing so that tags arriving while the native
		// side is still starting up are not lost.
		NfcManager.setEventListener(NfcEvents.DiscoverTag, onTag);
		NfcManager.setEventListener(NfcEvents.DiscoverBackgroundTag, onTag);

		initialize().catch(console.warn);

		return () => {
			disposed = true;
			setIsNfcReady(false);
			NfcManager.setEventListener(NfcEvents.DiscoverTag, null);
			NfcManager.setEventListener(NfcEvents.DiscoverBackgroundTag, null);
			NfcManager.unregisterTagEvent().catch(console.warn);
		};
	}, []);

	useEffect(() => {
		if (!isNfcReady || !isWaitingForTag) {
			return;
		}

		let cancelled = false;
		let requestPending = false;
		let cancellationStarted = false;

		const cancelRequest = () => {
			if (!requestPending || cancellationStarted) {
				return Promise.resolve();
			}
			cancellationStarted = true;
			return NfcManager.cancelTechnologyRequest().catch((error) => {
				console.warn('Failed to close NFC technology request', error);
			});
		};

		const readTags = async () => {
			while (!cancelled) {
				requestPending = true;
				cancellationStarted = false;
				// eslint-disable-next-line react-hooks/todo -- React Compiler: no try/catch/finally support yet
				try {
					await NfcManager.requestTechnology(NfcTech.Ndef);
					if (cancelled) {
						return;
					}
					const tag = await NfcManager.getTag({readNdef: false});
					if (tag?.id && (await handleTagRef.current(tag.id, true))) {
						return;
					}
				} catch (error) {
					if (!cancelled) {
						console.warn('NFC tag request failed', error);
						if (isScanning) {
							dispatch(nfcScanningStopped());
						} else {
							dispatch(nfcReprogrammingStopped());
						}
					}
					return;
				} finally {
					await cancelRequest();
					requestPending = false;
				}
			}
		};

		readTags().catch(console.warn);

		return () => {
			cancelled = true;
			cancelRequest().catch(console.warn);
		};
	}, [dispatch, isNfcReady, isScanning, isWaitingForTag]);

	return null;
};
