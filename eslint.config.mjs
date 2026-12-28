import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
	{ ignores: ['dist/**', 'build/**'] },
	{
		files: ['server/**/*.ts'],
		extends: [js.configs.recommended, ...tseslint.configs.recommended, prettier],
		rules: {
			'@typescript-eslint/no-unused-vars': [
				'error',
				{ argsIgnorePattern: '^_', caughtErrors: 'none' },
			],
		},
	},
	{
		files: ['src/**/*.{ts,tsx}'],
		extends: [js.configs.recommended, ...tseslint.configs.recommended, prettier],
		plugins: {
			'react-hooks': reactHooks,
			'react-refresh': reactRefresh,
		},
		rules: {
			...reactHooks.configs.recommended.rules,
			// v7 rule is too aggressive — setState inside effects is idiomatic React
			'react-hooks/set-state-in-effect': 'off',
			// Refs are accessed inside effects, not during render — false positive
			'react-hooks/no-direct-set-state-in-use-effect': 'off',
			'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
			'@typescript-eslint/no-unused-vars': [
				'warn',
				{ argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
			],
			'@typescript-eslint/no-explicit-any': 'warn',
		},
	}
);
