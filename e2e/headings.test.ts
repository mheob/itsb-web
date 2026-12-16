import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

interface Heading {
	level: number;
	text: string;
}

const pages = [
	{ name: 'English home page', path: '/' },
	{ name: 'German home page', path: '/de' },
] as const;

// The accessibility tree holds the headings a screen reader announces: Playwright's role selector leaves
// out hidden ones (`aria-hidden`, closed dialogs).
const readOutline = async (page: Page): Promise<Heading[]> =>
	page.getByRole('heading').evaluateAll((headings) =>
		headings.map((heading) => ({
			level: Number(heading.tagName.slice(1)),
			text: heading.textContent.trim(),
		})),
	);

for (const { name, path } of pages) {
	test.describe(name, () => {
		test('has exactly one h1', async ({ page }) => {
			await page.goto(path);

			const outline = await readOutline(page);

			expect(outline.filter(({ level }) => level === 1)).toHaveLength(1);
		});

		test('has a heading outline without skipped levels', async ({ page }) => {
			await page.goto(path);
			const outline = await readOutline(page);

			expect(outline[0]?.level).toBe(1);

			const skipped = outline.flatMap(({ level, text }, index) => {
				const previous = outline[index - 1]?.level ?? 0;

				return level > previous + 1 ? [`h${previous} to h${level}: ${text}`] : [];
			});

			expect(skipped).toEqual([]);
		});

		test('exposes only the h2 of each section header as a heading', async ({ page }) => {
			await page.goto(path);
			const headers = page.locator('.section-header');
			const count = await headers.count();

			expect(count).toBeGreaterThan(0);
			await expect(headers.getByRole('heading')).toHaveCount(count);
			await expect(headers.getByRole('heading', { level: 2 })).toHaveCount(count);
		});
	});
}
