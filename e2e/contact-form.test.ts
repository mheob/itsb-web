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

	test('marks invalid fields and ties each error to its field', async ({ page }) => {
		await mockContactApi(page);
		await page.goto('/');
		await page.locator('form#contact-form #privacy').check();
		await page.locator(submit).click();

		const name = page.getByRole('textbox', { name: 'Your Name' });
		const email = page.getByRole('textbox', { name: 'Your E-Mail' });
		const message = page.getByRole('textbox', { name: 'Your Message' });
		const phone = page.getByRole('textbox', { name: 'Your Phone (optional)' });

		await expect(name).toHaveAttribute('aria-invalid', 'true');
		await expect(email).toHaveAttribute('aria-invalid', 'true');
		await expect(message).toHaveAttribute('aria-invalid', 'true');
		await expect(name).toHaveAttribute('aria-required', 'true');
		await expect(email).toHaveAttribute('aria-required', 'true');
		await expect(message).toHaveAttribute('aria-required', 'true');
		await expect(name).toHaveAccessibleDescription(
			'Please provide a name that I can use to address you.',
		);
		await expect(email).toHaveAccessibleDescription(
			'Please provide a valid email address so that I can reply.',
		);
		await expect(message).toHaveAccessibleDescription(/at least 30 characters/u);

		// The optional field stays valid, and an error is no part of the field's name.
		await expect(phone).not.toHaveAttribute('aria-invalid', 'true');
		await expect(phone).not.toHaveAttribute('aria-describedby', /./u);

		// The visitor lands on the first invalid field and hears that something has to be fixed.
		await expect(name).toBeFocused();
		await expect(page.locator('form#contact-form [role="alert"]')).toHaveText(
			'Please correct the marked fields.',
		);

		// Fixing the field removes the error and its link.
		await name.fill('Max Mustermann');

		await expect(name).not.toHaveAttribute('aria-invalid', 'true');
		await expect(name).not.toHaveAttribute('aria-describedby', /./u);
	});

	test('announces a field error when the visitor leaves the field', async ({ page }) => {
		await mockContactApi(page);
		await page.goto('/');

		const email = page.getByRole('textbox', { name: 'Your E-Mail' });
		await email.fill('not-an-email');
		await email.blur();

		await expect(email).toHaveAttribute('aria-invalid', 'true');
		await expect(page.locator('form#contact-form [role="alert"]')).toHaveText(
			'Please provide a valid email address so that I can reply.',
		);
	});

	test('announces the privacy error and links it to the switch', async ({ page }) => {
		await mockContactApi(page);
		await page.goto('/');

		const privacy = page.locator('form#contact-form #privacy');
		await privacy.check();
		await privacy.uncheck();

		await expect(privacy).toHaveAttribute('aria-invalid', 'true');
		await expect(privacy).toHaveAccessibleDescription('You must accept the privacy policy.');
	});

	test('announces the progress and the result of sending', async ({ page }) => {
		const release = Promise.withResolvers<null>();
		await page.route('**/api/contact', async (route) => {
			if (route.request().method() === 'GET') {
				await route.fulfill({ json: { token: 'test-token' } });
				return;
			}
			await release.promise;
			await route.fulfill({ json: { success: true } });
		});
		await page.goto('/');
		await fillForm(page);
		await page.locator(submit).click();

		const status = page.locator('form#contact-form [role="status"]');

		await expect(status).toHaveText('Sending your message.');

		release.resolve(null);

		await expect(status).toHaveText('Your message was sent.');
	});

	test('announces a failed send as an alert', async ({ page }) => {
		await mockContactApi(page, 500);
		await page.goto('/');
		await fillForm(page);
		await page.locator(submit).click();

		await expect(page.locator('form#contact-form [role="alert"]')).toHaveText(
			'Your message could not be sent. Please try again.',
		);
	});

	test('marks the fields the server rejected', async ({ page }) => {
		await page.route('**/api/contact', async (route) => {
			if (route.request().method() === 'GET') {
				await route.fulfill({ json: { token: 'test-token' } });
				return;
			}
			await route.fulfill({
				json: { error: 'invalid', issues: { properties: { email: { errors: ['x'] } } } },
				status: 400,
			});
		});
		await page.goto('/');
		await fillForm(page);
		await page.locator(submit).click();

		const email = page.getByRole('textbox', { name: 'Your E-Mail' });

		await expect(email).toHaveAttribute('aria-invalid', 'true');
		await expect(email).toBeFocused();
		await expect(email).toHaveAccessibleDescription(
			'Please provide a valid email address so that I can reply.',
		);
	});

	test('announces the errors and the status in German on the German page', async ({ page }) => {
		await mockContactApi(page, 500);
		await page.goto('/de');
		await page.locator('form#contact-form #privacy').check();
		await page.locator(submit).click();

		const name = page.getByRole('textbox', { name: 'Dein Name' });

		await expect(name).toHaveAttribute('aria-invalid', 'true');
		await expect(name).toHaveAccessibleDescription(
			'Bitte gebe einen Namen an, unter dem ich dich ansprechen kann.',
		);
		await expect(page.locator('form#contact-form [role="alert"]')).toHaveText(
			'Bitte korrigiere die markierten Felder.',
		);

		await fillForm(page);
		await page.locator(submit).click();

		await expect(page.locator('form#contact-form [role="alert"]')).toHaveText(
			'Deine Nachricht konnte nicht gesendet werden. Bitte versuche es erneut.',
		);
	});

	test('hides the honeypot field from keyboard and screen readers', async ({ page }) => {
		await mockContactApi(page);
		await page.goto('/');

		await expect(page.locator('form#contact-form .hp')).toHaveAttribute('aria-hidden', 'true');
		await expect(page.locator('form#contact-form .hp input')).toHaveAttribute('tabindex', '-1');
	});
});
