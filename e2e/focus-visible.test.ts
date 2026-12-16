/* oxlint-disable no-await-in-loop -- tabbing is sequential by nature: each press depends on the one before. */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

const homePages = [
	{ base: '/', name: 'English' },
	{ base: '/de', name: 'German' },
] as const;

const viewports = [
	{ name: 'desktop', size: { height: 720, width: 1280 } },
	{ name: 'mobile', size: { height: 812, width: 375 } },
] as const;

// WCAG 1.4.11: a focus indicator needs at least 3:1 against the adjacent colours.
const minimumContrast = 3;
// Safety net against a focus loop that never returns to an element it has already visited.
const maxTabStops = 200;

interface FocusStop {
	label: string;
	outlineColor: string;
	outlineStyle: string;
	outlineWidth: number;
	pageBackground: string;
	seenBefore: boolean;
}

// Relative luminance of an `rgb()` or `rgba()` colour, as WCAG defines it.
const luminance = (color: string): number => {
	const [red = 0, green = 0, blue = 0] = (color.match(/[\d.]+/gu) ?? [])
		.slice(0, 3)
		.map((value) => {
			const channel = Number(value) / 255;

			return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
		});

	return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

const contrast = (first: string, second: string): number => {
	const [lighter = 0, darker = 0] = [luminance(first), luminance(second)].toSorted((a, b) => b - a);

	return (lighter + 0.05) / (darker + 0.05);
};

// Presses Tab until the focus leaves the page or reaches an element a second time, and describes every
// element it stopped on.
const tabThroughPage = async (page: Page): Promise<FocusStop[]> => {
	const stops: FocusStop[] = [];

	for (let index = 0; index < maxTabStops; index++) {
		await page.keyboard.press('Tab');

		const stop = await page.evaluate(async (): Promise<FocusStop | null> => {
			const element = document.activeElement;

			if (!element || element === document.body || element === document.documentElement) {
				return null;
			}

			// The links and buttons fade their properties, the outline included: read the end state.
			await Promise.all(
				document
					.getAnimations()
					.filter((animation) => animation instanceof CSSTransition)
					.map(async (animation) => animation.finished.catch(() => null)),
			);

			const style = getComputedStyle(element);
			const marked: Element & { focusSeen?: boolean } = element;
			const seenBefore = marked.focusSeen === true;

			marked.focusSeen = true;

			return {
				label: element.outerHTML.slice(0, 90),
				outlineColor: style.outlineColor,
				outlineStyle: style.outlineStyle,
				outlineWidth: Number(style.outlineWidth.replace('px', '')),
				pageBackground: getComputedStyle(document.body).backgroundColor,
				seenBefore,
			};
		});

		if (!stop || stop.seenBefore) {
			break;
		}

		stops.push(stop);
	}

	return stops;
};

for (const { name: viewport, size } of viewports) {
	for (const { base, name } of homePages) {
		test.describe(`focus indicator on the ${name} home page on ${viewport}`, () => {
			test.use({ viewport: size });

			test('every element reached with Tab shows an outline with enough contrast', async ({
				page,
			}) => {
				await page.goto(base);

				const stops = await tabThroughPage(page);

				// Skip link, menu button or navigation, content links, carousel buttons, FAQ, form, footer.
				expect(stops.length).toBeGreaterThan(15);

				for (const stop of stops) {
					const description = `${stop.label} (${stop.outlineStyle} ${stop.outlineWidth}px ${stop.outlineColor})`;

					expect(stop.outlineStyle, description).not.toBe('none');
					expect(stop.outlineWidth, description).toBeGreaterThanOrEqual(2);
					expect(stop.outlineColor, description).not.toMatch(/rgba\(.*,\s*0\)$/u);
					expect(
						contrast(stop.outlineColor, stop.pageBackground),
						description,
					).toBeGreaterThanOrEqual(minimumContrast);
				}
			});
		});
	}
}

// The elements the audit named: they changed only their colour on focus.
test.describe('focus indicator on the controls the audit named', () => {
	const targets = [
		{ name: 'navigation link', selector: 'nav.main-navigation a[href="#services"]' },
		{ name: 'language selector link', selector: '.language-selector a' },
		{ name: 'social icon', selector: '.social a' },
		{ name: 'privacy switch', selector: '#contact-section input[type="checkbox"]' },
	] as const;

	for (const { name, selector } of targets) {
		test(`${name} gets an outline on keyboard focus`, async ({ page }) => {
			await page.goto('/');

			const target = page.locator(selector).first();

			// Focusing with the keyboard, not with a script, is what `:focus-visible` reacts to.
			await target.focus();
			await page.keyboard.press('Shift+Tab');
			await page.keyboard.press('Tab');

			await expect(target).toBeFocused();

			const outline = await target.evaluate(async (element) => {
				await Promise.all(
					document
						.getAnimations()
						.filter((animation) => animation instanceof CSSTransition)
						.map(async (animation) => animation.finished.catch(() => null)),
				);

				const style = getComputedStyle(element);

				return { style: style.outlineStyle, width: Number(style.outlineWidth.replace('px', '')) };
			});

			expect(outline.style).not.toBe('none');
			expect(outline.width).toBeGreaterThanOrEqual(2);
		});
	}
});
