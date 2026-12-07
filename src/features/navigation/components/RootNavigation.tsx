import {
	createDrawerNavigator,
	DrawerHeaderProps,
} from '@react-navigation/drawer';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import {StyleSheet} from 'react-native';
import BootSplash from 'react-native-bootsplash';
import {useTheme} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useSelector} from 'react-redux';

import {
	selectHasCompletedOnboarding,
	selectSelectedMode,
} from 'src/features/onboarding/context/onboardingSelectors';
import {navigationRef} from '../context/navigationRef';
import {ScreenParameters} from '../ScreenParameters';
import {screens} from '../screens';
import {DefaultHeader} from './DefaultHeader';
import {DefaultDrawerContent} from './DrawerContent';

const styles = StyleSheet.create({
	container: {
		flex: 1,
	},
});

const RootDrawer = createDrawerNavigator();

const linking = {
	prefixes: ['klockin://'],
	config: {
		screens: {
			ActiveTimesheet: 'active-timesheet',
		},
	},
};

/**
 * Deep links (e.g. the `klockin://active-timesheet` link that the home-screen
 * widget uses to open the app) would otherwise land the user directly on the
 * linked screen, bypassing the online/offline setup wizard on a fresh install.
 * Until onboarding has been completed, linking must stay disabled so the
 * onboarding-derived initial route is used instead.
 */
const onboardingLinking = {
	...linking,
	enabled: false,
};

const useInitialRouteName = () => {
	const selectedMode = useSelector(selectSelectedMode);
	const hasCompletedOnboarding = useSelector(selectHasCompletedOnboarding);

	if (hasCompletedOnboarding) {
		return 'ActiveTimesheet';
	}
	if (selectedMode === 'online') {
		return 'Account';
	}
	if (selectedMode === 'offline') {
		return 'OfflineSetup';
	}
	return 'Welcome';
};

export const RootNavigation = () => {
	const initialRouteName: keyof ScreenParameters = useInitialRouteName();
	const hasCompletedOnboarding = useSelector(selectHasCompletedOnboarding);
	const theme = useTheme<any>();

	const header = (props: DrawerHeaderProps) => <DefaultHeader {...props} />;

	return (
		<SafeAreaView style={styles.container}>
			<NavigationContainer
				ref={navigationRef}
				theme={theme}
				linking={hasCompletedOnboarding ? linking : onboardingLinking}
				onReady={() => {
					BootSplash.hide().catch(console.error);
				}}>
				<RootDrawer.Navigator
					initialRouteName={initialRouteName}
					backBehavior="history"
					screenOptions={{header}}
					drawerContent={DefaultDrawerContent}>
					{screens.map((screen) => (
						<RootDrawer.Screen
							key={screen.name}
							name={screen.name}
							component={screen.component}
							options={screen.options}
						/>
					))}
				</RootDrawer.Navigator>
			</NavigationContainer>
		</SafeAreaView>
	);
};
