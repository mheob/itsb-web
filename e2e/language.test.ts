import { expect, test } from '@playwright/test';

const STORAGE_KEY = 'preferred-language';

// Runs in the page before its own scripts, like a choice stored on an earlier visit.
const storeLanguage = ([key, value]: readonly [string, string]): void => {
	localStorage.setItem(key, value);
};

// The legal pages have a different slug per language, so a redirect must not just add or strip `/de`.
const germanFromEnglish = [
	['/imprint', '/de/impressum'],
	['/privacy', '/de/datenschutz'],
] as const;

test.describe('stored language choice', () => {
	for (const [english, german] of germanFromEnglish) {
		test(`"de" redirects ${english} to ${german}`, async ({ page }) => {
			await page.addInitScript(storeLanguage, [STORAGE_KEY, 'de'] as const);
			await page.goto(english);

			await expect(page).toHaveURL(german);
		});

		test(`"en" redirects ${german} to ${english}`, async ({ page }) => {
			await page.addInitScript(storeLanguage, [STORAGE_KEY, 'en'] as const);
			await page.goto(german);

			await expect(page).toHaveURL(english);
		});
	}

	test('"en" redirects the German home page to the English one', async ({ page }) => {
		await page.addInitScript(storeLanguage, [STORAGE_KEY, 'en'] as const);
		await page.goto('/de');

		await expect(page).toHaveURL('/');
	});
});

test.describe('browser language without a stored choice', () => {
	test.describe('German browser', () => {
		test.use({ locale: 'de-DE' });

		test('redirects the English home page', async ({ page }) => {
			await page.goto('/');

			await expect(page).toHaveURL('/de');
		});

		test('leaves the English legal pages alone', async ({ page }) => {
			await page.goto('/imprint');
			await page.waitForLoadState('load');

			await expect(page).toHaveURL('/imprint');
		});
	});

	test.describe('English browser', () => {
		test.use({ locale: 'en-US' });

		// Crawlers render with an English locale: redirecting would hide the German pages from them.
		for (const german of ['/de', '/de/impressum', '/de/datenschutz']) {
			test(`does not redirect ${german}`, async ({ page }) => {
				await page.goto(german);
				await page.waitForLoadState('load');

				await expect(page).toHaveURL(german);
			});
		}
	});
});

test.describe('language selector', () => {
	test('stores the choice and keeps the hash', async ({ page }) => {
		await page.goto('/#faq');
		await page.locator('nav.language-selector a', { hasText: 'DE' }).click();

		await expect(page).toHaveURL('/de#faq');
		await expect(page.locator('html')).toHaveAttribute('lang', 'de');

		const stored = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);

		expect(stored).toBe('de');
	});

	test('goes to the localized slug of the legal pages', async ({ page }) => {
		await page.goto('/imprint');
		await page.locator('nav.language-selector a', { hasText: 'DE' }).click();

		await expect(page).toHaveURL('/de/impressum');

		await page.locator('nav.language-selector a', { hasText: 'EN' }).click();

		await expect(page).toHaveURL('/imprint');
	});
});
