import { baseConfig as fmtBaseConfig } from '@mheob/oxfmt-config';
import { baseConfig } from '@mheob/oxlint-config';
import { defineConfig } from 'vite-plus';

export default defineConfig({
	fmt: {
		...fmtBaseConfig,
		// Oxfmt formats these since Vite+ 1.11 and 1.12. Left out until they are reformatted in one go.
		ignorePatterns: ['**/*.astro', '**/*.svelte'],
	},
	lint: {
		extends: [baseConfig],
		jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
		options: { typeAware: true, typeCheck: true },
		overrides: [
			{
				// Astro and Svelte components are named in PascalCase.
				files: ['src/components/**', 'src/layouts/**'],
				rules: { 'unicorn/filename-case': ['warn', { case: 'pascalCase' }] },
			},
			{
				// Playwright's `Page` cannot be made readonly.
				files: ['e2e/**'],
				rules: { 'typescript/prefer-readonly-parameter-types': 'off' },
			},
			{
				// A test helper for the end-to-end tests, not shipped; sync file access keeps it simple.
				files: ['e2e/static-server.ts'],
				rules: { 'node/no-sync': 'off' },
			},
			{
				// Config files run in Node and read the environment.
				files: ['*.config.ts'],
				rules: { 'node/no-process-env': 'off' },
			},
		],
		rules: {
			// Stylesheets and self-hosted fonts are imported for their side effects.
			'import/no-unassigned-import': ['error', { allow: ['**/*.css'] }],
			// Built-in classes cannot be made readonly, and Astro types the parameters of route handlers.
			'typescript/prefer-readonly-parameter-types': [
				'warn',
				{ allow: [{ from: 'lib', name: ['Date', 'FormData', 'URL'] }], ignoreInferredTypes: true },
			],
			'vite-plus/prefer-vite-plus-imports': 'error',
		},
	},
});
