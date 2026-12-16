import { z } from 'zod';

import { phoneRegex } from '@/utils/validation';

const MESSAGE_MIN_LENGTH = 10;

// Name of the hidden honeypot input. Humans never see it, bots fill it. It has no meaning to
// browser autofill on purpose, so a real user cannot trigger it.
export const HONEYPOT_FIELD = 'contact_reference';

export const contactSchema = z.object({
	// Spam traps. The endpoint decides on them before validating, so they are only typed here.
	[HONEYPOT_FIELD]: z.string().optional(),
	email: z.email('Invalid email address'),
	formToken: z.string().optional(),
	message: z
		.string()
		.min(MESSAGE_MIN_LENGTH, `Message must contain at least ${MESSAGE_MIN_LENGTH} characters`),
	name: z.string().min(2, 'Name must have at least 2 characters'),
	phone: z.string().regex(phoneRegex, 'Invalid phone number').optional(),
});

export type ContactFormData = z.infer<typeof contactSchema>;
