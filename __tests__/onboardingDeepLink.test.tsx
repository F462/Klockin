import {configureStore} from '@reduxjs/toolkit';
import {render, waitFor} from '@testing-library/react-native';
import React from 'react';
import {Linking} from 'react-native';
import {Provider} from 'react-redux';

import {rootReducer} from 'src/features/data/context/store';
import {RootNavigation} from 'src/features/navigation/components/RootNavigation';
import {navigationRef} from 'src/features/navigation/context/navigationRef';
import {OnboardingState} from 'src/features/onboarding/types';

// The real drawer navigator (needed so the navigation state, and therefore the
// initial/deep-linked route, can be observed) depends on reanimated, which does
// not work in the Jest environment as configured by jest.setup.js. Stub it
// with pass-through implementations for the APIs the drawer uses.
jest.mock('react-native-reanimated', () => {
	const AnimatedComponent = () => null;
	const Animated: any = new Proxy(AnimatedComponent, {
		get: () => AnimatedComponent,
	});
	return {
		__esModule: true,
		default: Animated,
		Animated,
		useSharedValue: (initial: unknown) => ({value: initial}),
		useDerivedValue: (fn: () => unknown) => ({value: fn()}),
		useAnimatedStyle: () => ({}),
		useAnimatedProps: () => ({}),
		useAnimatedRef: () => ({current: null}),
		useEvent: () => null,
		useAnimatedHandler: () => null,
		useReanimatedConfig: () => ({}),
		interpolate: () => 0,
		interpolateColor: () => '',
		withSpring: (value: unknown) => value,
		withTiming: (value: unknown) => value,
		withDelay: (value: unknown) => value,
		withSequence: (...values: unknown[]) => values[values.length - 1],
		runOnJS: (fn: (...args: unknown[]) => unknown) => fn,
		runOnUI: (fn: (...args: unknown[]) => unknown) => fn,
		makeShareable: (value: unknown) => value,
		ReduceMotion: {},
		Easing: {easeOut: (t: number) => t, linear: (t: number) => t},
		clocking: {},
		createAnimatedStyle: (fn: unknown) => fn,
		fadableNode: undefined,
	};
});

// The global jest setup replaces the drawer navigator with a stub that does not
// render any screens or maintain navigation state. These tests need the real
// navigator so the initial route (and deep-link driven routes) can be observed.
jest.mock('@react-navigation/drawer', () =>
	jest.requireActual('@react-navigation/drawer'),
);

const WIDGET_DEEP_LINK = 'klockin://active-timesheet';

const renderApp = (onboarding: OnboardingState) => {
	// The app reducers need their full initial state; only the onboarding
	// slice is overridden per test.
	const defaults = configureStore({reducer: rootReducer}).getState();
	const store = configureStore({
		reducer: rootReducer,
		preloadedState: {...defaults, onboarding},
	});
	const view = render(
		<Provider store={store}>
			<RootNavigation />
		</Provider>,
	);
	return view;
};

const currentRouteName = async () => {
	await waitFor(() => expect(navigationRef.current).toBeTruthy());
	await waitFor(() => expect(navigationRef.isReady()).toBe(true));
	return navigationRef.getCurrentRoute()?.name;
};

describe('opening the app via the widget deep link', () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	it('shows the online/offline setup wizard on a fresh install', async () => {
		jest.spyOn(Linking, 'getInitialURL').mockResolvedValue(WIDGET_DEEP_LINK);

		renderApp({});

		// The deep link must not bypass the onboarding wizard.
		expect(await currentRouteName()).toBe('Welcome');
	});

	it('opens the active timesheet once onboarding has been completed', async () => {
		jest.spyOn(Linking, 'getInitialURL').mockResolvedValue(WIDGET_DEEP_LINK);

		renderApp({hasCompletedOnboarding: true});

		expect(await currentRouteName()).toBe('ActiveTimesheet');
	});
});
