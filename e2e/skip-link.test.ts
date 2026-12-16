import { expect, test } from '@playwright/test';

const pages = [
	{ linkName: 'Skip to main content', name: 'English home page', path: '/' },
	{ linkName: 'Zum Hauptinhalt springen', name: 'German home page', path: '/de' },
	{ linkName: 'Skip to main content', name: 'English imprint', path: '/imprint' },
	{ linkName: 'Skip to main content', name: 'English privacy page', path: '/privacy' },
	{ linkName: 'Zum Hauptinhalt springen', name: 'German imprint', path: '/de/impressum' },
	{ linkName: 'Zum Hauptinhalt springen', name: 'German privacy page', path: '/de/datenschutz' },
	{ linkName: 'Skip to main content', name: '404 page', path: '/does-not-exist' },
	{ linkName: 'Zum Hauptinhalt springen', name: 'German 404 page', path: '/de/does-not-exist' },
] as const;

const viewports = [
	{ name: 'desktop', size: { height: 720, width: 1280 } },
	{ name: 'mobile', size: { height: 812, width: 375 } },
] as const;

for (const { name: viewport, size } of viewports) {
	test.describe(`skip link on ${viewport}`, () => {
		test.use({ viewport: size });

		for (const { name, linkName, path } of pages) {
			test(`${name}: first Tab shows the link, Enter moves focus to the main content`, async ({
				page,
			}) => {
				await page.goto(path);
				await page.keyboard.press('Tab');

				const link = page.getByRole('link', { name: linkName });

				await expect(link).toBeFocused();
				await expect(link).toBeInViewport({ ratio: 1 });

				await page.keyboard.press('Enter');

				await expect(page.locator('main#main')).toBeFocused();
			});
		}

		test('is hidden until it gets focus', async ({ page }) => {
			await page.goto('/');

			const link = page.getByRole('link', { name: 'Skip to main content' });

			await expect(link).toBeAttached();
			await expect(link).not.toBeInViewport();
		});
	});
}

test('works after a page swap by the ClientRouter', async ({ page }) => {
	await page.goto('/');
	const timeOrigin = await page.evaluate(() => performance.timeOrigin);
	await page.locator('a[href="/imprint"]').first().click();

	await expect(page).toHaveURL('/imprint');

	// A reload would start a new document with a new time origin, which would not test the swap.
	expect(await page.evaluate(() => performance.timeOrigin)).toBe(timeOrigin);

	await page.keyboard.press('Tab');

	await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();

	await page.keyboard.press('Enter');

	await expect(page.locator('main#main')).toBeFocused();
});
