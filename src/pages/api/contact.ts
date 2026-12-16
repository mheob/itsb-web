import type { APIRoute } from 'astro';
import { Resend } from 'resend';
import { treeifyError } from 'zod';

import { type ContactFormData, HONEYPOT_FIELD, contactSchema } from '@/types/contact-form';
import { createFormToken, verifyFormToken } from '@/utils/form-token';

const resend = new Resend(import.meta.env.RESEND_API_KEY);

type Fields = Record<
	'email' | 'formToken' | 'message' | 'name' | 'phone' | typeof HONEYPOT_FIELD,
	string
>;

function readFields(formData: FormData): Fields {
	const field = (key: string): string => {
		const value = formData.get(key);
		return typeof value === 'string' ? value : '';
	};

	return {
		[HONEYPOT_FIELD]: field(HONEYPOT_FIELD),
		email: field('email'),
		formToken: field('formToken'),
		message: field('message'),
		name: field('name'),
		phone: field('phone'),
	};
}

// Sends the request by mail and returns whether Resend accepted it.
async function sendMail({
	email,
	message,
	name,
	phone,
}: Readonly<ContactFormData>): Promise<boolean> {
	const contactText = phone === undefined || phone === '' ? email : `${email} / ${phone}`;

	// Resend reports API errors in the result instead of throwing them.
	const { error } = await resend.emails.send({
		from: 'Contact Form <mail@notifications.alex-boehm.dev>',
		replyTo: email,
		subject: `New request from ${name}`,
		text: `From: ${name} (${contactText})\n\n${message}`,
		to: 'mail@alex-boehm.dev',
	});

	if (error) {
		console.error('Resend error:', error);
	}
	return !error;
}

// The answer a bot gets, so it learns nothing: success, without a mail.
function dropSilently(reason: string): Response {
	console.info(`Contact form: dropped, ${reason}`);
	return Response.json({ success: true }, { status: 200 });
}

// Checks the fill time token. Returns the response that ends the request, or undefined to go on.
function checkFillTime(token: string): Response | undefined {
	const secret = import.meta.env.CONTACT_FORM_SECRET;
	if (secret === undefined || secret === '') {
		console.warn('Contact form: CONTACT_FORM_SECRET is not set, skipping the fill time check');
		return undefined;
	}

	const status = verifyFormToken(token, secret);
	if (status === 'ok') return undefined;

	// A missing or forged token never comes from the form.
	if (status === 'invalid') return dropSilently('invalid token');

	// A person can be this fast or this slow, so they get an error they can retry.
	console.info(`Contact form: rejected, token ${status}`);
	return Response.json({ error: 'Form token not accepted' }, { status: 400 });
}

// Returns the response that ends a spam submission, or undefined to go on.
function rejectSpam(fields: Readonly<Fields>): Response | undefined {
	if (fields[HONEYPOT_FIELD] !== '') {
		return dropSilently('honeypot filled');
	}

	return checkFillTime(fields.formToken);
}

const GET: APIRoute = () =>
	// The page is static, so it cannot embed the signed timestamp itself.
	Response.json(
		{ token: createFormToken(import.meta.env.CONTACT_FORM_SECRET) },
		{ headers: { 'Cache-Control': 'no-store' } },
	);

// Mails the validated request and answers with the outcome.
async function deliver(data: Readonly<ContactFormData>): Promise<Response> {
	try {
		if (await sendMail(data)) {
			return Response.json({ success: true }, { status: 200 });
		}
	} catch (error) {
		console.error('Resend error:', error);
	}

	return Response.json({ error: 'Failed to send' }, { status: 500 });
}

const POST: APIRoute = async ({ request }) => {
	const fields = readFields(await request.formData());

	const spamResponse = rejectSpam(fields);
	if (spamResponse) return spamResponse;

	const result = contactSchema.safeParse(fields);

	if (!result.success) {
		return Response.json(
			{
				error: 'Validation failed',
				issues: treeifyError(result.error),
			},
			{ status: 400 },
		);
	}

	return deliver(result.data);
};

export { GET, POST };

// Astro reads this literally, so it cannot go into the export list.
export const prerender = false;
