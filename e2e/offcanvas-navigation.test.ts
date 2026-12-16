import { expect, test } from '@playwright/test';

const homePages = [
	{ imprint: '/imprint', name: 'English', path: '/' },
	{ imprint: '/de/impressum', name: 'German', path: '/de' },
] as const;

for (const { imprint, name, path } of homePages) {
	test.describe(`off-canvas navigation on the ${name} home page`, () => {
		test.describe('on a small screen', () => {
			test.use({ viewport: { height: 812, width: 375 } });

			test('keeps a closed menu out of the tab order', async ({ page }) => {
				await page.goto(path);
				const toggle = page.locator('.nav-toggle');
				const links = page.locator('#sidebar a');

				await expect(toggle).toHaveAttribute('aria-expanded', 'false');
				await expect(toggle).toHaveAttribute('aria-controls', 'sidebar');
				await expect(links.first()).toBeHidden();

				// Tab through the whole page: focus must never land in the closed sidebar.
				for (let index = 0; index < 60; index++) {
					// Each key press has to finish before the next one starts.
					// oxlint-disable-next-line no-await-in-loop
					await page.keyboard.press('Tab');

					// oxlint-disable-next-line no-await-in-loop
					await expect(page.locator('#sidebar :focus')).toHaveCount(0);
				}
			});

			test('announces the state and exposes the links once opened', async ({ page }) => {
				await page.goto(path);
				const toggle = page.locator('.nav-toggle');
				const links = page.locator('#sidebar a');

				await toggle.click();

				await expect(toggle).toHaveAttribute('aria-expanded', 'true');
				await expect(links.first()).toBeVisible();
				await expect(page.locator('#sidebar')).toBeInViewport();

				await toggle.click();

				await expect(toggle).toHaveAttribute('aria-expanded', 'false');
				await expect(links.first()).toBeHidden();
			});

			test('closes on Escape and returns focus to the toggle', async ({ page }) => {
				await page.goto(path);
				const toggle = page.locator('.nav-toggle');
				const firstLink = page.locator('#sidebar nav.language-selector a').first();

				await toggle.click();

				await expect(firstLink).toBeVisible();

				await firstLink.focus();

				await expect(firstLink).toBeFocused();

				await page.keyboard.press('Escape');

				await expect(toggle).toHaveAttribute('aria-expanded', 'false');
				await expect(toggle).toBeFocused();
				await expect(firstLink).toBeHidden();
			});

			test('starts closed again after navigating to another page', async ({ page }) => {
				await page.goto(path);
				const toggle = page.locator('.nav-toggle');

				await toggle.click();
				await page.locator(`#sidebar nav.main-navigation a[href="${imprint}"]`).click();

				await expect(page).toHaveURL(imprint);
				await expect(page.locator('.nav-toggle')).toHaveAttribute('aria-expanded', 'false');
				await expect(page.locator('#sidebar a').first()).toBeHidden();
			});
		});

		test.describe('on a large screen', () => {
			test.use({ viewport: { height: 720, width: 1280 } });

			test('shows the menu without a toggle', async ({ page }) => {
				await page.goto(path);

				await expect(page.locator('#sidebar nav.main-navigation a').first()).toBeVisible();
				await expect(page.locator('.nav-toggle')).toBeHidden();
			});
		});
	});
}
