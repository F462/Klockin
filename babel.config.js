module.exports = {
	presets: ['module:@react-native/babel-preset'],
	plugins: [
		// React Compiler: auto-memoizes components & hooks so only the minimal
		// parts re-render on state changes. Per the React docs it MUST run first
		// in the Babel plugin pipeline — it needs the original source for proper
		// analysis before any other transformation.
		'babel-plugin-react-compiler',
		'react-native-paper/babel',
		'react-native-worklets/plugin',
		'./babel-plugin-inline-text',
		'./babel-plugin-inline-ads-flag',
	],
};
