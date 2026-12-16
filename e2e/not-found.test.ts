import { expect, test } from '@playwright/test';

const pages = [
	{
		heading: 'Page Not Found',
		lang: 'en',
		link: 'Back to Home',
		name: 'a missing English URL',
		path: '/does-not-exist',
		target: '/',
	},
	{
		heading: 'Seite nicht gefunden',
		lang: 'de',
		link: 'Zur Startseite',
		name: 'a missing German URL',
		path: '/de/does-not-exist',
		target: '/de',
	},
	{
		heading: 'Seite nicht gefunden',
		lang: 'de',
		link: 'Zur Startseite',
		name: 'a missing German URL below a folder',
		path: '/de/impressum/does-not-exist',
		target: '/de',
	},
] as const;

for (const { heading, lang, link, name, path, target } of pages) {
	test(`${name} answers 404 with the ${lang} page`, async ({ page }) => {
		const response = await page.goto(path);

		expect(response?.status()).toBe(404);
		await expect(page.locator('html')).toHaveAttribute('lang', lang);
		await expect(page.getByRole('heading', { level: 2 })).toHaveText(heading);
		await expect(page.getByRole('link', { name: link })).toHaveAttribute('href', target);
		await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
	});
}

// Astro builds the German page to `de/404`, which must not answer on its own with status 200.
test('/de/404 is not a page of its own', async ({ page }) => {
	const response = await page.goto('/de/404');

	expect(response?.status()).toBe(404);
});
