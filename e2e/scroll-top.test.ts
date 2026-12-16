import { expect, test } from '@playwright/test';

const homePages = [
	{ base: '/', label: 'Back to top', name: 'English' },
	{ base: '/de', label: 'Nach oben', name: 'German' },
] as const;

for (const { base, label, name } of homePages) {
	test.describe(`scroll-to-top link on the ${name} home page`, () => {
		test('is neither visible nor focusable at the top of the page', async ({ page }) => {
			await page.goto(base);
			const link = page.locator('#scroll-top-button');

			await expect(link).toBeHidden();

			await link.focus();

			expect(await page.evaluate(() => document.activeElement?.id)).not.toBe('scroll-top-button');
		});

		test('is visible, focusable and named in the page language after scrolling', async ({
			page,
		}) => {
			await page.goto(base);
			const link = page.locator('#scroll-top-button');

			await page.evaluate(() => {
				window.scrollTo(0, window.innerHeight * 2);
			});

			await expect(link).toBeVisible();
			await expect(link).toHaveAccessibleName(label);

			await link.focus();

			await expect(link).toBeFocused();
		});

		test('hides again when scrolling back to the top', async ({ page }) => {
			await page.goto(base);
			const link = page.locator('#scroll-top-button');

			await page.evaluate(() => {
				window.scrollTo(0, window.innerHeight * 2);
			});

			await expect(link).toBeVisible();

			await page.evaluate(() => {
				window.scrollTo(0, 0);
			});

			await expect(link).toBeHidden();
		});
	});
}
