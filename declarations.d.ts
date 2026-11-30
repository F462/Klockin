declare module '*.svg' {
	import React from 'react';
	import {SvgProps} from 'react-native-svg';
	const content: React.FC<SvgProps>;
	export default content;
}

declare module 'path';

declare module '*.txt' {
	const content: string;
	export default content;
}

declare namespace NodeJS {
	interface ProcessEnv {
		/**
		 * Ads build flag, inlined as a boolean literal at bundle time by
		 * `babel-plugin-inline-ads-flag` (see `src/features/ads/config/adsConfig.ts`).
		 */
		ADS_ENABLED: boolean;

		/**
		 * AdMob banner ad unit ID (Android). Inlined as a string literal at
		 * bundle time by `babel-plugin-inline-ads-flag`; provided by the store
		 * build (Jenkins). Unset → falls back to Google's public test ID.
		 */
		ADMOB_BANNER_AD_UNIT_ID_ANDROID?: string;

		/**
		 * AdMob banner ad unit ID (iOS). Inlined as a string literal at bundle
		 * time by `babel-plugin-inline-ads-flag`; provided by the store build
		 * (Jenkins). Unset → falls back to Google's public test ID.
		 */
		ADMOB_BANNER_AD_UNIT_ID_IOS?: string;
	}
}
