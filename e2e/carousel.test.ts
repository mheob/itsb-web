import { expect, test, type Locator, type Page } from '@playwright/test';

const homePages = [
	{
		base: '/',
		lang: 'en',
		name: 'English',
		pause: 'Pause testimonials',
		play: 'Play testimonials',
	},
	{ base: '/de', lang: 'de', name: 'German', pause: 'Zitate anhalten', play: 'Zitate abspielen' },
] as const;

// The Autoplay plugin waits 4000 ms between two slides.
const AUTOPLAY_DELAY = 4000;

// Index of the slide that fills the carousel viewport.
const visibleSlide = async (carousel: Locator): Promise<number> => {
	const box = await carousel.boundingBox();
	const slides = await carousel.locator('.embla__slide').all();
	const slideBoxes = await Promise.all(slides.map(async (slide) => slide.boundingBox()));

	return slideBoxes.findIndex(
		(slideBox) => box !== null && slideBox !== null && Math.abs(slideBox.x - box.x) < 2,
	);
};

// A fake clock makes the autoplay timer deterministic. It is paused right after the page loaded, so only
// `advance` moves time forward.
const openHome = async (page: Page, base: string): Promise<Locator> => {
	await page.clock.install();
	await page.goto(base);
	await page.clock.pauseAt(Date.now() + 100);
	const carousel = page.locator('.embla');
	await carousel.scrollIntoViewIfNeeded();
	return carousel;
};

// Lets the 500 ms slide animation finish after the timer fired.
const advance = async (page: Page, ms: number): Promise<void> => {
	await page.clock.runFor(ms);
	await page.waitForTimeout(100);
	await page.clock.runFor(1000);
};

const scrollBehavior = async (page: Page): Promise<string> =>
	page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior);

for (const { base, lang, name, pause, play } of homePages) {
	test.describe(`testimonial carousel on the ${name} home page`, () => {
		test('is exposed as a named carousel with slide groups', async ({ page }) => {
			await page.goto(base);
			const carousel = page.getByRole('region', { name: /./u }).filter({
				has: page.locator('.embla__slide'),
			});

			await expect(carousel).toHaveAttribute('aria-roledescription', 'carousel');

			const slides = await carousel.locator('.embla__slide').evaluateAll((nodes) =>
				nodes.map((node) => ({
					label: node.getAttribute('aria-label'),
					role: node.getAttribute('role'),
					roleDescription: node.getAttribute('aria-roledescription'),
				})),
			);

			expect(slides.length).toBeGreaterThan(1);
			expect(slides.map(({ role }) => role)).toEqual(slides.map(() => 'group'));
			expect(slides.map(({ roleDescription }) => roleDescription)).toEqual(
				slides.map(() => (lang === 'de' ? 'Zitat' : 'slide')),
			);
			expect(slides.map(({ label }) => label)).toEqual(
				slides.map((_, index) =>
					lang === 'de' ? `${index + 1} von ${slides.length}` : `${index + 1} of ${slides.length}`,
				),
			);
		});

		test('autoplays and can be paused and resumed', async ({ page }) => {
			const carousel = await openHome(page, base);
			const button = page.getByRole('button', { name: pause });

			await expect(button).toHaveAttribute('aria-pressed', 'false');
			expect(await visibleSlide(carousel)).toBe(0);

			await advance(page, AUTOPLAY_DELAY);

			expect(await visibleSlide(carousel)).toBe(1);

			await button.click();
			const resume = page.getByRole('button', { name: play });

			await expect(resume).toBeVisible();

			await advance(page, AUTOPLAY_DELAY * 3);

			expect(await visibleSlide(carousel)).toBe(1);

			await resume.click();
			await advance(page, AUTOPLAY_DELAY);

			// The carousel loops, so the next slide after the last one is the first.
			const count = await carousel.locator('.embla__slide').count();

			expect(await visibleSlide(carousel)).toBe(2 % count);
		});

		test('can be paged with the previous and next buttons', async ({ page }) => {
			const carousel = await openHome(page, base);

			await page.getByRole('button', { name: /^(?:Next|Nächstes)/u }).click();
			await page.waitForTimeout(100);
			await page.clock.runFor(1000);

			expect(await visibleSlide(carousel)).toBe(1);

			await page.getByRole('button', { name: /^(?:Previous|Vorheriges)/u }).click();
			await page.waitForTimeout(100);
			await page.clock.runFor(1000);

			expect(await visibleSlide(carousel)).toBe(0);
		});

		test('does not autoplay with reduced motion', async ({ page }) => {
			await page.emulateMedia({ reducedMotion: 'reduce' });
			const carousel = await openHome(page, base);

			await expect(page.getByRole('button', { name: play })).toBeVisible();

			await advance(page, AUTOPLAY_DELAY * 3);

			expect(await visibleSlide(carousel)).toBe(0);
		});

		test('stops autoplay when reduced motion is switched on', async ({ page }) => {
			const carousel = await openHome(page, base);

			await expect(page.getByRole('button', { name: pause })).toBeVisible();

			await page.emulateMedia({ reducedMotion: 'reduce' });

			await expect(page.getByRole('button', { name: play })).toBeVisible();

			await advance(page, AUTOPLAY_DELAY * 3);

			expect(await visibleSlide(carousel)).toBe(0);
		});
	});
}

test.describe('smooth scrolling', () => {
	test('is on by default', async ({ page }) => {
		await page.goto('/');

		expect(await scrollBehavior(page)).toBe('smooth');
	});

	test('is off with reduced motion', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.goto('/');

		expect(await scrollBehavior(page)).toBe('auto');
	});
});
