module.exports = {
	preset: '@react-native/jest-preset',
	setupFiles: [
		'./node_modules/react-native-gesture-handler/jestSetup.js',
		'./jest.setup.js'
	],
	transform: {
		'^.+\\.ts?$': 'ts-jest',
		'^.+\\.(js|jsx)$': 'babel-jest'
	},
	// Tests run ad-free: resolve the AdMob package to the no-op stub (see
	// metro.config.js for the equivalent in ad-free app builds).
	moduleNameMapper: {
		'^react-native-google-mobile-ads$':
			'<rootDir>/src/features/ads/stubs/googleMobileAdsNoop.ts'
	},
	transformIgnorePatterns: [],
	testPathIgnorePatterns: ['<rootDir>/node_modules/', '<rootDir>/e2e/']
};
