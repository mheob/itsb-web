import { type Page, expect, test } from '@playwright/test';

const submit = 'form#contact-form input[type="submit"]';

// Stands in for /api/contact, which the static test server does not have. Returns the POST bodies.
async function mockContactApi(page: Page, postStatus = 200): Promise<string[]> {
	const bodies: string[] = [];

	await page.route('**/api/contact', async (route) => {
		const request = route.request();

		if (request.method() === 'GET') {
			await route.fulfill({ json: { token: 'test-token' } });
			return;
		}

		bodies.push(request.postData() ?? '');
		await route.fulfill({
			json: postStatus === 200 ? { success: true } : { error: 'boom' },
			status: postStatus,
		});
	});

	return bodies;
}

async function fillForm(page: Page): Promise<void> {
	const form = page.locator('form#contact-form');
	await form.locator('input[name="name"]').fill('Max Mustermann');
	await form.locator('input[name="email"]').fill('max@example.com');
	await form
		.locator('textarea[name="message"]')
		.fill('I would like to talk about a project for my company.');
	await form.locator('#privacy').check();
}

test.describe('contact form', () => {
	test('sends the filled fields with the fetched token', async ({ page }) => {
		const bodies = await mockContactApi(page);
		await page.goto('/');
		await fillForm(page);
		await page.locator(submit).click();

		await expect(page.locator(submit)).toHaveValue('Sent!');

		expect(bodies).toHaveLength(1);
		expect(bodies[0]).toContain('Max Mustermann');
		expect(bodies[0]).toContain('max@example.com');
		expect(bodies[0]).toContain('test-token');

		// A sent form is emptied.
		await expect(page.locator('form#contact-form input[name="name"]')).toHaveValue('');
	});

	test('shows the error label when the API answers 500 and keeps the input', async ({ page }) => {
		const bodies = await mockContactApi(page, 500);
		await page.goto('/');
		await fillForm(page);
		await page.locator(submit).click();

		await expect(page.locator(submit)).toHaveValue('Error - Try again');

		expect(bodies).toHaveLength(1);
		await expect(page.locator('form#contact-form input[name="name"]')).toHaveValue(
			'Max Mustermann',
		);
	});

	test('keeps the submit button disabled until the privacy consent is ticked', async ({ page }) => {
		await mockContactApi(page);
		await page.goto('/');

		await expect(page.locator(submit)).toBeDisabled();

		await page.locator('form#contact-form #privacy').check();

		await expect(page.locator(submit)).toBeEnabled();
	});

	test('shows validation errors and sends nothing for an empty form', async ({ page }) => {
		const bodies = await mockContactApi(page);
		await page.goto('/');
		await page.locator('form#contact-form #privacy').check();
		await page.locator(submit).click();

		await expect(page.locator('form#contact-form .error-message').first()).toBeVisible();

		expect(bodies).toHaveLength(0);
	});

	test('hides the honeypot field from keyboard and screen readers', async ({ page }) => {
		await mockContactApi(page);
		await page.goto('/');

		await expect(page.locator('form#contact-form .hp')).toHaveAttribute('aria-hidden', 'true');
		await expect(page.locator('form#contact-form .hp input')).toHaveAttribute('tabindex', '-1');
	});
});
