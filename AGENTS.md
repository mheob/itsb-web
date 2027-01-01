# AGENTS.md

Guidance for coding agents (Claude Code, Codex and others). `CLAUDE.md` only imports this file, so edit it here. Details per area are in `docs/agents/`, see [Further reading](#further-reading).

## Project

Single-page portfolio/business website for Alexander Böhm (ITS Böhm), bilingual (EN/DE). Astro 7 + Svelte 5 + TypeScript 6 (strict) on Node 26, pnpm 12, Vite+ (Oxfmt, Oxlint), deployed to Vercel (auto-deploy on merge to `main`).

## Commands

```bash
pnpm dev      # Dev server on localhost:4321
pnpm check    # astro check (type checking only)
pnpm cve      # cve-lite: scan pnpm-lock.yaml against OSV, fails on high/critical, audits overrides
pnpm lint     # vp lint --fix (Oxlint, applies fixes)
pnpm format   # vp fmt (Oxfmt, writes files)
pnpm build    # astro check + astro build (output in dist/)
pnpm test:e2e # Playwright and axe tests against the production build, run pnpm build first
pnpm exec vp check      # Oxfmt check, Oxlint and type check of .ts files, writes nothing
pnpm exec vp toolchain  # Versions of the tools the installed Vite+ bundles (Vite, Oxlint, Oxfmt, tsrs)
```

- Install with `pnpm install`, not `vp install`. Use the pnpm scripts for dev and build: `vp dev` and `vp build` start plain Vite, which finds no `index.html`. `vp test` fails, there are no Vitest files: the tests are Playwright tests, run them with `pnpm test:e2e`.
- `pnpm lint` also applies the fixes of warning-level rules. They can narrow DOM types (`getElementById` becomes `querySelector`), so run `pnpm check` afterwards.
- CI runs `cve`, `check`, `vp check`, `build` and `test:e2e` on every push and PR. Run the same locally before committing. `pnpm cve` also runs as a `pre-push` hook (skip with `--no-hooks` or `VP_GIT_HOOKS=0`).

## Architecture

### Rendering

- Static output. Only `src/pages/api/contact.ts` is not prerendered. `trailingSlash: 'never'`: internal links, the sitemap and the canonical URL use the form without the slash.
- The two home pages `src/pages/index.astro` and `src/pages/de/index.astro` compose the sections separately. Adding or reordering a section means editing both, plus the link and the `sections` list in `MainNavigation.astro`.
- Missing `/de/...` URLs get the German 404 page: `src/pages/de/404.astro` plus the integration `src/integrations/german-not-found.ts`, which must stay after the Vercel adapter in `astro.config.ts`.
- The postal address is in the imprint pages, the privacy pages and `StructuredData.astro` (EN and DE). Keep them all in sync.
- `vercel.json` sets the security headers, including a Content Security Policy that allows only the own origin. Anything loaded from another origin needs a CSP change in the same PR.
- `robots.txt` allows every crawler, including AI crawlers, on purpose. Do not restrict it.
- `<ClientRouter />` swaps pages without a reload. Component scripts do their DOM setup inside `document.addEventListener('astro:page-load', …)` and register `window` listeners once at module level. Section links on the home page are plain `#section` anchors, never `/de#section`.

### Internationalization

English is the default locale without a URL prefix; German lives under `/de/`.

- Each `.astro` component derives `lang` itself with `Astro.url.pathname.split('/')[1] === 'de' ? 'de' : 'en'`. Svelte islands receive `lang` as a prop.
- UI strings: a local `ui = { en, de }` object per component, read with `useTranslations(ui, lang)`. List content: paired `xxxDataEN` / `xxxDataDE` exports in `src/data/*.ts`.
- Legal pages have different slugs per locale. Link with `getLocalizedRoute` / `getAbsoluteLocalizedRoute` and register new pages in `src/utils/routes.ts`; `astro:i18n` helpers do not know these slugs.
- The client-side language redirect redirects only the English home page (and a stored choice). Do not add other browser-language redirects: crawlers would never reach the German pages. The `localStorage['preferred-language']` key is repeated in `MainLayout.astro`, `LanguageSelector.astro` and `src/utils/storage.ts`; keep them in sync.

### Contact form and environment

- Resend reports API errors in its result instead of throwing, so `src/pages/api/contact.ts` checks `error` and answers 500. It needs `RESEND_API_KEY` and `CONTACT_FORM_SECRET`, typed in `src/env.d.ts`. Spam protection (honeypot and a signed fill time token) is described in `docs/agents/contact-form.md`.
- Local env values: `vercel env pull .env.local --environment=development`. The pull overwrites `.env.local`, so local overrides go in `.env.development.local`. `.env.example` lists the keys.

## Code Style

Oxfmt and Oxlint (configured in `vite.config.ts`) enforce formatting and most rules, but they do not format `.astro` and `.svelte` files. Fix new lint warnings instead of adding to a backlog. Import from `src/` with the `@/` alias. File names are kebab-case, except components and layouts, which use PascalCase. Commit messages use conventional prefixes (`feat:`, `fix:`, `docs:`, `style:`, `refactor:`, `chore:`).

## Further reading

- Read [docs/agents/tooling.md](docs/agents/tooling.md) when you touch the formatter, the linter, `vite.config.ts`, the CI workflow, the git hooks or `.snyk`.
- Read [docs/agents/rendering-and-seo.md](docs/agents/rendering-and-seo.md) when you touch `astro.config.ts`, the response headers in `vercel.json`, `Head.astro`, `StructuredData.astro`, the home pages, `robots.txt.ts`, `llms.txt.ts` or a component script.
- Read [docs/agents/i18n.md](docs/agents/i18n.md) when you add a page, a string or list content, or touch `src/utils/routes.ts`, `MainLayout.astro` or `LanguageSelector.astro`.
- Read [docs/agents/contact-form.md](docs/agents/contact-form.md) when you touch `ContactForm.svelte`, `src/pages/api/contact.ts`, its schema or an environment variable.
- Read [docs/agents/dependencies.md](docs/agents/dependencies.md) when you touch `package.json`, `pnpm-workspace.yaml`, `vercel.json`, the Vite+ version or a Renovate PR. Decisions behind it are in [docs/decisions/](docs/decisions/).
