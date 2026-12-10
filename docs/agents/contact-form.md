# Contact form and environment variables

Read this when you touch `ContactForm.svelte`, `src/pages/api/contact.ts`, `src/types/contact-form.ts` or an environment variable.

## Contact form

- The endpoint validates the posted `FormData` with the shared Zod schema in `src/types/contact-form.ts` and sends mail through Resend. The sender and recipient addresses are hardcoded in the endpoint.
- Resend reports API errors in its result instead of throwing, so the endpoint checks `error` and answers 500.
- On a 400 the form marks each field listed in `issues.properties` with its own localized message. Any other failure shows the error state on the submit button.
- Requires `RESEND_API_KEY`, which is typed in `src/env.d.ts` like any other key read through `import.meta.env`.

## Environment variables

- Local values come from the Vercel project's development environment: `vercel env pull .env.local --environment=development`, with the repo linked through `vercel link`.
- The pull overwrites `.env.local` completely, so local overrides belong in `.env.development.local`.
- There is no `.env`, and `.env.example` lists the required keys.
