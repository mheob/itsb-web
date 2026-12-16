import { type Page, expect, test } from '@playwright/test';

const dialog = '#download-vc-modal';
const openButton = '#open-download-vc-modal';

// Opens the dialog, checks its heading and closes it again with Escape.
async function expectDialogToOpen(page: Page, heading: string): Promise<void> {
	await page.locator(openButton).click();

	await expect(page.locator(dialog)).toBeVisible();
	await expect(page.locator(`${dialog} h2`)).toHaveText(heading);

	await page.keyboard.press('Escape');

	await expect(page.locator(dialog)).toBeHidden();
}

const pages = [
	{ heading: 'Download contact details?', home: '/', legal: '/imprint', name: 'English' },
	{ heading: 'Kontaktdaten herunterladen?', home: '/de', legal: '/de/impressum', name: 'German' },
] as const;

for (const { heading, home, legal, name } of pages) {
	test.describe(`${name} vCard dialog`, () => {
		test('opens after a fresh load', async ({ page }) => {
			await page.goto(home);

			await expectDialogToOpen(page, heading);
		});

		// ClientRouter replaces the button on every page swap, so its listener has to be set again (#636).
		test('opens after a client-side navigation', async ({ page }) => {
			await page.goto(home);
			const timeOrigin = await page.evaluate(() => performance.timeOrigin);
			await page.locator(`nav.main-navigation a[href="${legal}"]`).click();

			await expect(page).toHaveURL(legal);

			await page.locator('.logo a').first().click();

			await expect(page).toHaveURL(home);

			// The same document means the page was swapped, not reloaded.
			expect(await page.evaluate(() => performance.timeOrigin)).toBe(timeOrigin);

			await expectDialogToOpen(page, heading);
		});
	});
}

test.describe('vCard dialog after switching the language', () => {
	test('opens on the German page after switching from English', async ({ page }) => {
		await page.goto('/');
		const timeOrigin = await page.evaluate(() => performance.timeOrigin);
		await page.locator('nav.language-selector a', { hasText: 'DE' }).click();

		await expect(page).toHaveURL('/de');
		expect(await page.evaluate(() => performance.timeOrigin)).toBe(timeOrigin);

		await expectDialogToOpen(page, 'Kontaktdaten herunterladen?');
	});

	test('opens on the English page after switching from German', async ({ page }) => {
		await page.goto('/de');
		const timeOrigin = await page.evaluate(() => performance.timeOrigin);
		await page.locator('nav.language-selector a', { hasText: 'EN' }).click();

		await expect(page).toHaveURL('/');
		expect(await page.evaluate(() => performance.timeOrigin)).toBe(timeOrigin);

		await expectDialogToOpen(page, 'Download contact details?');
	});
});
