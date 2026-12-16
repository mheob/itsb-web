import { type Locator, expect, test } from '@playwright/test';

const languages = [
	{
		base: '/',
		contact: {
			email: /^Show e-mail address: mail@alex-boehm\.dev$/u,
			link: /^Show link: discord\.me\/itsb$/u,
			phone: /^Show phone number: \+49 160 8206654$/u,
		},
		name: 'English',
		newTab: /\(opens in a new tab\)$/u,
	},
	{
		base: '/de',
		contact: {
			email: /^E-Mail-Adresse anzeigen: mail@alex-boehm\.dev$/u,
			link: /^Link anzeigen: discord\.me\/itsb$/u,
			phone: /^Telefonnummer anzeigen: \+49 160 8206654$/u,
		},
		name: 'German',
		newTab: /\(öffnet in neuem Tab\)$/u,
	},
] as const;

// The accessible name of every element, read from the browser's accessibility tree through its aria
// snapshot (`- link "Name":`), because an empty-string match of `toHaveAccessibleName` matches anything.
async function accessibleNames(locator: Locator): Promise<string[]> {
	const items = await locator.all();
	const snapshots = await Promise.all(items.map(async (item) => item.ariaSnapshot()));

	return snapshots.map((snapshot) => /"(?<name>.*)"/u.exec(snapshot)?.groups?.name ?? '');
}

for (const { base, contact, name, newTab } of languages) {
	test.describe(`${name} link names`, () => {
		test('header logo name contains its visible text', async ({ page }) => {
			await page.goto(base);
			const logo = page.locator('.logo a').first();

			await expect(logo).toHaveText('ITSB');
			await expect(logo).toHaveAccessibleName(/^ITSB\b/u);
		});

		test('social links name the network and announce the new tab', async ({ page }) => {
			await page.goto(base);

			// The aside and the footer each have a list of social links.
			const lists = page.locator('ul.social');

			await expect(lists).toHaveCount(2);

			const listItems = await lists.all();
			const names = await Promise.all(
				listItems.map(async (list) => accessibleNames(list.getByRole('link'))),
			);

			for (const listNames of names) {
				expect(listNames).toHaveLength(5);
				expect(new Set(listNames).size).toBe(listNames.length);

				for (const linkName of listNames) {
					expect(linkName).toMatch(newTab);
				}
			}

			await expect(lists.first().getByRole('link').first()).toHaveAccessibleName(/^LinkedIn \(/u);
		});

		test('contact links tell phone, link and e-mail apart before they are used', async ({
			page,
		}) => {
			await page.goto(base);
			const links = page.locator('#contact-section a[role="button"]');
			const names = await accessibleNames(links);

			expect(names).toHaveLength(3);
			expect(names[0]).toMatch(contact.phone);
			expect(names[1]).toMatch(contact.link);
			expect(names[2]).toMatch(contact.email);
		});

		test('a contact link becomes a link with the plain value when it is used', async ({ page }) => {
			await page.goto(base);
			const phone = page.locator('#contact-section a[role="button"]').first();

			await phone.scrollIntoViewIfNeeded();
			// `client:visible` removes the `ssr` attribute once the island is hydrated.
			const pending = page.locator('#contact-section astro-island[ssr]');

			await expect(pending).toHaveCount(0);

			await phone.hover();

			const link = page.locator('#contact-section a[href^="tel:"]');

			await expect(link).toHaveRole('link');
			await expect(link).toHaveAccessibleName('+49 160 8206654');
		});
	});
}

// The imprint and privacy pages repeat the phone and e-mail links of the contact section.
for (const { name, path, phone, email } of [
	{
		email: /^Show e-mail address: /u,
		name: 'English imprint',
		path: '/imprint',
		phone: /^Show phone number: /u,
	},
	{
		email: /^E-Mail-Adresse anzeigen: /u,
		name: 'German imprint',
		path: '/de/impressum',
		phone: /^Telefonnummer anzeigen: /u,
	},
] as const) {
	test(`${name} contact links are named by kind`, async ({ page }) => {
		await page.goto(path);
		const names = await accessibleNames(page.locator('a[role="button"]'));

		expect(names).toHaveLength(2);
		expect(names[0]).toMatch(phone);
		expect(names[1]).toMatch(email);
	});
}
