import { defineConfig, devices } from '@playwright/test';

// Port 4322 keeps the test server clear of `pnpm dev` on 4321.
const port = 4322;
const baseURL = `http://127.0.0.1:${port}`;
const isCI = Boolean(process.env.CI);

/**
 * End-to-end tests run against the production build in `.vercel/output/static`: run `pnpm build` first.
 * `astro preview` does not support the Vercel adapter, so `e2e/static-server.ts` serves the build.
 *
 * @see {@link https://playwright.dev/docs/test-configuration}
 */
export default defineConfig({
	forbidOnly: isCI,
	fullyParallel: true,
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
	reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
	retries: isCI ? 1 : 0,
	testDir: 'e2e',
	use: { baseURL, trace: 'on-first-retry' },
	webServer: {
		command: `node e2e/static-server.ts ${port}`,
		reuseExistingServer: !isCI,
		url: baseURL,
	},
});
