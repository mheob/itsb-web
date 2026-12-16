import { createHmac, timingSafeEqual } from 'node:crypto';

const MS_PER_SECOND = 1000;
const SECONDS_PER_HOUR = 3600;

// A submission sooner than this after the token was issued is not a human typing.
const MIN_FILL_TIME_MS = 3 * MS_PER_SECOND;
// A tab left open longer than this has to fetch a new token.
const MAX_TOKEN_AGE_MS = 2 * SECONDS_PER_HOUR * MS_PER_SECOND;

type FormTokenStatus = 'expired' | 'invalid' | 'ok' | 'too-fast';

function sign(issuedAt: string, secret: string): Buffer {
	return createHmac('sha256', secret).update(`contact-form:${issuedAt}`).digest();
}

/**
 * Issues a stateless token `<issuedAt>.<signature>`: the server signs the time, so the client
 * cannot make up an older timestamp.
 *
 * @param secret - Signing key. Without one the token is empty.
 * @param now - Issue time in milliseconds since the epoch.
 * @returns The token, or an empty string while no secret is configured.
 */
function createFormToken(secret: string | undefined, now = Date.now()): string {
	if (secret === undefined || secret === '') return '';

	const issuedAt = String(now);
	return `${issuedAt}.${sign(issuedAt, secret).toString('base64url')}`;
}

/**
 * Checks the signature and the age of a token from `createFormToken`.
 *
 * @param token - The value the client sent back.
 * @param secret - Signing key.
 * @param now - Check time in milliseconds since the epoch.
 * @returns `ok`, or why the token is not accepted.
 */
function verifyFormToken(token: string, secret: string, now = Date.now()): FormTokenStatus {
	const [issuedAt = '', signature = ''] = token.split('.');
	const expected = sign(issuedAt, secret);
	const actual = Buffer.from(signature, 'base64url');

	if (
		!/^\d+$/u.test(issuedAt) ||
		actual.length !== expected.length ||
		!timingSafeEqual(actual, expected)
	) {
		return 'invalid';
	}

	const age = now - Number(issuedAt);
	if (age < MIN_FILL_TIME_MS) return 'too-fast';
	if (age > MAX_TOKEN_AGE_MS) return 'expired';
	return 'ok';
}

export {
	createFormToken,
	type FormTokenStatus,
	MAX_TOKEN_AGE_MS,
	MIN_FILL_TIME_MS,
	verifyFormToken,
};
