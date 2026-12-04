/**
 * @file EsLint configuration for this project based on the underlying TS project.
 */

import cspell from '@cspell/eslint-plugin';
import {fixupConfigRules, fixupPluginRules} from '@eslint/compat';
import {FlatCompat} from '@eslint/eslintrc';
import js from '@eslint/js';
import typescriptEslint from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import {defineConfig, globalIgnores} from 'eslint/config';
import jest from 'eslint-plugin-jest';
import react from 'eslint-plugin-react';
import reactNative from 'eslint-plugin-react-native';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const compat = new FlatCompat({
	baseDirectory: __dirname,
	recommendedConfig: js.configs.recommended,
	allConfig: js.configs.all,
});

export default defineConfig([
	globalIgnores([
		'**/.eslintrc.js',
		'**/.detoxrc.js',
		'**/detox.config.js',
		'**/jest.config.js',
		'**/jest.setup.js',
		'.yarn/',
	]),
	{
		extends: fixupConfigRules(
			compat.extends('@react-native', 'plugin:prettier/recommended'),
		),

		plugins: {
			'@typescript-eslint': fixupPluginRules(typescriptEslint),
			react: fixupPluginRules(react),
			'react-native': fixupPluginRules(reactNative),
			'@cspell': fixupPluginRules(cspell),
			'simple-import-sort': fixupPluginRules(simpleImportSort),
		},

		languageOptions: {
			globals: {
				...jest.environments.globals.globals,
				AsyncIterableIterator: true,
				Detox: true,
				JSX: true,
			},

			parser: tsParser,
			ecmaVersion: 5,
			sourceType: 'script',

			parserOptions: {
				project: './tsconfig.json',

				ecmaFeatures: {
					jsx: true,
				},
			},
		},

		rules: {
			'react/no-unstable-nested-components': ['error'],
			'@cspell/spellchecker': ['error'],
			'react-native/no-unused-styles': ['error'],
			'react-native/split-platform-components': ['error'],
			'react-native/no-inline-styles': ['error'],
			'react-native/no-color-literals': ['error'],
			'react-native/no-single-element-style-arrays': ['error'],
			'@typescript-eslint/no-base-to-string': ['error'],
			'@typescript-eslint/no-floating-promises': ['error'],
			'@typescript-eslint/no-misused-promises': ['error'],
			'@typescript-eslint/no-non-null-assertion': ['warn'],
			'no-shadow': 'off',
			'no-var': ['error'],
			// `void` is the idiomatic way to satisfy the mandatory
			// `@typescript-eslint/no-floating-promises` rule, so `no-void`
			// conflicts with it and is intentionally disabled.
			'no-void': 'off',
			'@typescript-eslint/no-shadow': ['error'],
			'no-use-before-define': 'off',
			'@typescript-eslint/no-use-before-define': ['error'],

			// Ignore variables that start with `_`, see also https://typescript-eslint.io/rules/no-unused-vars/#faqs
			'@typescript-eslint/no-unused-vars': [
				'error',
				{
					args: 'all',
					argsIgnorePattern: '^_',
					caughtErrors: 'all',
					caughtErrorsIgnorePattern: '^_',
					destructuredArrayIgnorePattern: '^_',
					varsIgnorePattern: '^_',
					ignoreRestSiblings: true,
				},
			],

			'no-console': [
				'error',
				{
					allow: ['trace', 'debug', 'info', 'warn', 'error'],
				},
			],

			camelcase: ['error'],
			curly: ['error', 'all'],

			eqeqeq: [
				'error',
				'always',
				{
					null: 'ignore',
				},
			],

			'func-name-matching': ['error', 'always'],
			'no-duplicate-case': ['error'],
			'no-eval': ['error'],
			'no-labels': ['error'],
			'no-with': ['error'],
			'new-cap': ['error'],
			'no-array-constructor': ['error'],
			'no-multi-str': ['error'],
			'no-nested-ternary': ['error'],
			'no-new-object': ['error'],

			'react-hooks/exhaustive-deps': [
				'error',
				{
					additionalHooks: '(useStyle)',
				},
			],

			// React Compiler — "Rules of React" (from eslint-plugin-react-hooks
			// `recommended-latest`). These flag components/hooks the compiler
			// must skip, so the team can see where memoization isn't applied.
			// Set to `warn` so they inform without breaking the lint gate;
			// promote to `error` once the codebase is clean.
			'react-hooks/purity': 'warn',
			'react-hooks/set-state-in-render': 'warn',
			'react-hooks/static-components': 'warn',
			'react-hooks/incompatible-library': 'warn',
			'react-hooks/unsupported-syntax': 'warn',
			'react-hooks/gating': 'warn',
			'react-hooks/invariant': 'warn',
			'react-hooks/todo': 'warn',

			'no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							group: ['*.e2e'],
							message:
								'Do not import test files to mock functionality in production code.',
						},
					],

					paths: [
						{
							name: 'react-redux',
							importNames: ['useDispatch'],
							message: "Use 'useAppDispatch' instead.",
						},
						{
							name: '@reduxjs/toolkit',
							importNames: ['createAsyncThunk'],
							message: "Use 'createAppAsyncThunk' instead.",
						},
						// The React Compiler (babel-plugin-react-compiler) auto-memoizes
						// components and hooks, so manual memoization is obsolete and
						// must not be introduced.
						{
							name: 'react',
							importNames: ['memo', 'useMemo', 'useCallback'],
							message:
								"Do not use manual memoization ('memo', 'useMemo', 'useCallback'); the React Compiler auto-memoizes components and hooks.",
						},
					],
				},
			],

			'simple-import-sort/imports': [
				'error',
				{
					groups: [
						// Group 1: official (external) dependencies
						['^@?\\w'],
						// Group 2: local imports (absolute and relative)
						['^src/', '^\\.{1,2}/'],
					],
				},
			],
			'simple-import-sort/exports': 'error',
		},
	},
	{
		// Detox E2E tests rely on globals injected by the Detox Jest environment.
		files: ['e2e/**/*.js', 'e2e/**/*.ts'],
		languageOptions: {
			globals: {
				by: 'readonly',
				device: 'readonly',
				element: 'readonly',
				expect: 'readonly',
				waitFor: 'readonly',
			},
		},
	},
]);
