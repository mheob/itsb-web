# Contact form and environment variables

Read this when you touch `ContactForm.svelte`, `src/pages/api/contact.ts`, `src/types/contact-form.ts` or an environment variable.

## Contact form

- The endpoint validates the posted `FormData` with the shared Zod schema in `src/types/contact-form.ts` and sends mail through Resend. The sender and recipient addresses are hardcoded in the endpoint.
- Resend reports API errors in its result instead of throwing, so the endpoint checks `error` and answers 500.
- On a 400 the form marks each field listed in `issues.properties` with its own localized message. Any other failure shows the error state on the submit button.
- Screen readers: a field with an error gets `aria-invalid` and `aria-describedby` pointing at its `contact-error-<field>` message. The label comes from `aria-labelledby` (`contact-label-<field>`), so the error text is not part of the name. Two always-present `sr-only` regions in the form speak the rest: `role="status"` for sending and sent, `role="alert"` for field errors (on blur), the failed send and the "correct the marked fields" notice, after which focus moves to the first invalid field. `announce()` empties both regions first so a repeated message is spoken again. The strings are in the `status` and `errors` keys of the component's `ui`.
- Requires `RESEND_API_KEY` and `CONTACT_FORM_SECRET`, which are typed in `src/env.d.ts` like any other key read through `import.meta.env`.

## Spam protection

No captcha, no cookie and no third-party request. Two checks run in `POST` before the schema, in `rejectSpam`:

- **Honeypot.** `ContactForm.svelte` renders a hidden input named `HONEYPOT_FIELD` (`contact_reference`, from `src/types/contact-form.ts`). The name has no meaning to browser autofill on purpose: Chrome would otherwise fill it for real users. A filled value gets `200 {success: true}` and no mail, so the bot learns nothing.
- **Minimum fill time.** The pages are static, so the client fetches a token from `GET /api/contact` when the visitor first focuses the form and sends it back as `formToken`. The token is `<issuedAt>.<HMAC-SHA256 of issuedAt>` (`src/utils/form-token.ts`), signed with `CONTACT_FORM_SECRET`. It needs no cookie and no server state. A timestamp the client made up would be trivial to forge; the signed one forces a script to fetch a token and wait.
  - Missing or forged token: dropped silently like the honeypot. The form always sends a valid one, or shows the error state when it cannot fetch one.
  - Younger than 3 s or older than 2 h: `400 {error}`, no `issues`, so the form shows the error state and the visitor can retry. These are not dropped, because a real person can be this fast or this slow. The form renews its token after every submit, so the retry only has to wait out the remainder.
  - Limit: a token is reusable within its 2 h window and a script that waits 3 s passes. The check stops naive direct posts, not a targeted bot. Rate limiting is the job of the Vercel firewall.
- Without `CONTACT_FORM_SECRET` the fill time check is skipped with a `console.warn` and `GET` returns an empty token, so a missing variable does not take the form down. The honeypot still works. Set the variable in all three Vercel environments.
- Each drop is logged with `console.info('Contact form: dropped, …')`, the reason is visible in the Vercel logs.
- Keep `export const prerender = false` as a literal export in `contact.ts`: Astro does not see it inside an export list.

## Environment variables

- Local values come from the Vercel project's development environment: `vercel env pull .env.local --environment=development`, with the repo linked through `vercel link`.
- The pull overwrites `.env.local` completely, so local overrides belong in `.env.development.local`.
- There is no `.env`, and `.env.example` lists the required keys. `CONTACT_FORM_SECRET` is any long random string, for example from `openssl rand -base64 32`.
