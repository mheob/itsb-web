import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const pages = [
	{ name: 'English home page', path: '/' },
	{ name: 'German home page', path: '/de' },
	{ name: 'English imprint', path: '/imprint' },
	{ name: 'English privacy page', path: '/privacy' },
	{ name: 'German imprint', path: '/de/impressum' },
	{ name: 'German privacy page', path: '/de/datenschutz' },
	{ name: '404 page', path: '/does-not-exist' },
] as const;

const viewports = [
	{ name: 'desktop', size: { height: 720, width: 1280 } },
	{ name: 'mobile', size: { height: 812, width: 375 } },
] as const;

// Rules that fail today, each with the issue that fixes it. Remove an entry when its issue is done, so
// the rule is checked again. Any other rule, and any page not listed above, fails the test.
const knownViolations: Readonly<Record<string, string>> = {
	'color-contrast': '#710 (green text) and #711 (decorative section labels)',
	'label-content-name-mismatch': '#714',
};

for (const { name: viewport, size } of viewports) {
	test.describe(`accessibility on ${viewport}`, () => {
		test.use({ viewport: size });

		for (const { name, path } of pages) {
			test(`${name} has no new axe violations`, async ({ page }) => {
				await page.goto(path);
				const { violations } = await new AxeBuilder({ page })
					.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
					.analyze();
				const unexpected = violations.filter(({ id }) => !(id in knownViolations));

				expect(
					unexpected.map(
						({ help, id, impact, nodes }) =>
							`${id} (${impact}): ${help}, ${nodes.length} nodes, e.g. ${nodes[0]?.target.join(' ')}`,
					),
				).toEqual([]);
			});
		}
	});
}
