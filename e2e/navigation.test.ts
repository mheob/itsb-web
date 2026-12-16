import { expect, test } from '@playwright/test';

const homePages = [
	{ base: '/', name: 'English' },
	{ base: '/de', name: 'German' },
] as const;

const sections = ['about', 'services', 'stats', 'testimonials', 'faq', 'contact-section'] as const;

for (const { base, name } of homePages) {
	test.describe(`${name} home page`, () => {
		for (const section of sections) {
			test(`link to #${section} stays in the same document`, async ({ page }) => {
				await page.goto(base);
				const timeOrigin = await page.evaluate(() => performance.timeOrigin);
				await page.locator(`nav.main-navigation a[href="#${section}"]`).click();

				await expect(page).toHaveURL(`${base}#${section}`);

				// A page swap or reload would start a new document with a new time origin.
				expect(await page.evaluate(() => performance.timeOrigin)).toBe(timeOrigin);
			});
		}

		test('navigation marks the section in view', async ({ page }) => {
			await page.goto(base);
			const home = page.locator('nav.main-navigation a[href="#root"]');
			const services = page.locator('nav.main-navigation a[href="#services"]');

			await expect(home).toHaveClass(/active/u);
			await expect(services).not.toHaveClass(/active/u);

			await services.click();

			await expect(services).toHaveClass(/active/u);
			await expect(home).not.toHaveClass(/active/u);
		});
	});
}

// The header logo and the footer logo are separate links.
test.describe('logos', () => {
	for (const index of [0, 1]) {
		test(`logo ${index + 1} goes to the German home page from the German pages`, async ({
			page,
		}) => {
			await page.goto('/de#faq');
			await page.locator('.logo a').nth(index).click();

			await expect(page).toHaveURL('/de');

			await page.goto('/de/impressum');
			await page.locator('.logo a').nth(index).click();

			await expect(page).toHaveURL('/de');
		});

		test(`logo ${index + 1} goes to the English home page from the English pages`, async ({
			page,
		}) => {
			await page.goto('/imprint');
			await page.locator('.logo a').nth(index).click();

			await expect(page).toHaveURL('/');
		});
	}
});

test.describe('legal pages in the navigation', () => {
	const legalPages = [
		{ other: '/privacy', path: '/imprint' },
		{ other: '/imprint', path: '/privacy' },
		{ other: '/de/datenschutz', path: '/de/impressum' },
		{ other: '/de/impressum', path: '/de/datenschutz' },
	] as const;

	for (const { other, path } of legalPages) {
		test(`marks only ${path} as active on ${path}`, async ({ page }) => {
			await page.goto(path);

			await expect(page.locator(`nav.main-navigation a[href="${path}"]`)).toHaveClass(/active/u);
			await expect(page.locator(`nav.main-navigation a[href="${other}"]`)).not.toHaveClass(
				/active/u,
			);
		});
	}
});
