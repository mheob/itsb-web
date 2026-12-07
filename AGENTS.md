# AGENTS.md

This file provides guidance to coding agents (Claude Code, Codex and others) when working with code in this repository. `CLAUDE.md` only imports it, so edit this file.

## Project Overview

Single-page portfolio/business website for Alexander Böhm (ITS Böhm), bilingual (EN/DE). Astro 7 + Svelte 5 + TypeScript 6 (strict) on Node 26, pnpm 12 as package manager, Vite+ (Oxfmt, Oxlint) for format/lint, deployed to Vercel (auto-deploy on merge to `main`).

## Commands

```bash
pnpm dev      # Dev server on localhost:4321
pnpm check    # astro check (type checking only)
pnpm cve      # cve-lite: scan pnpm-lock.yaml against OSV, fails on high/critical, audits overrides
pnpm lint     # vp lint --fix (Oxlint, applies fixes)
pnpm format   # vp fmt (Oxfmt, writes files)
pnpm build    # astro check + astro build (output in dist/)
pnpm preview  # Serve the production build locally
pnpm exec vp check      # Oxfmt check, Oxlint and type check of .ts files, writes nothing
pnpm exec vp toolchain  # Versions of the tools the installed Vite+ bundles (Vite, Oxlint, Oxfmt, tsrs)
```

Vite+ (`vite-plus`) provides formatting, linting and the type check of `.ts` files only. Node comes from `.node-version` and pnpm from `packageManager`. Locally, Vite+'s managed environment picks up both (`vp env current` shows the result); CI reads them through `setup-node` and `pnpm/action-setup`. Install packages with `pnpm install`, not `vp install`. `vp <name>` runs a built-in command and `vp run <name>` runs a `package.json` script; scripts cannot override built-ins. Astro runs its own dev server and build, so use the scripts (`pnpm dev`, `pnpm build`, or `vp run dev` / `vp run build`). The built-ins `vp dev` and `vp build` start plain Vite, which finds no `index.html`. `vp test` fails because there are no test files. `pnpm lint` also applies the fixes of warning-level rules (e.g. `sort-keys`, `unicorn/prefer-classlist-toggle`). These fixes can narrow DOM types (`getElementById` becomes `querySelector`), so run `pnpm check` afterwards. The Vite+ docs are in `node_modules/vite-plus/docs` and at https://viteplus.dev/guide/.

There is no test suite. CI (`.github/workflows/check.yml`, Node version from `.node-version`) runs `cve`, `check`, `vp check` and `build` on every push and PR. Run the same locally before committing. Pull requests also get checks from Snyk, SonarCloud, Socket and Vercel (preview deployment). `cve-lite` only reports advisories known to OSV and the npm registry; Snyk's PR check uses its own database and can report more. Snyk findings without a fixed version are ignored in `.snyk`, each with a reason and an expiry date. Review them again when they expire.

`pnpm cve` also runs as a `pre-push` hook through Vite+'s hook dispatcher. The hook script is `.vite-hooks/pre-push`. On `pnpm install`, the `prepare` script (`vp config --no-agent`) writes the generated shims to `.vite-hooks/_` (ignored) and points `core.hooksPath` there, so Git no longer reads `.git/hooks`. Without a `.git` directory, as in Vercel builds, it skips this step. `--no-agent` keeps it from writing its generic notes into this file. `vp hooks status` shows the state. `but push` and `but pr new` run the hook. Skip it with `--no-hooks` or `VP_GIT_HOOKS=0`. GitButler installs no hooks of its own since 0.23.0; the `pre-commit` and `post-checkout` hooks that older versions left in `.git/hooks` no longer run.

### Dependencies

- The pnpm version is pinned in `package.json` (`packageManager`). Vercel natively supports pnpm only up to v10. The Vercel project therefore sets `ENABLE_EXPERIMENTAL_COREPACK=1` (production and preview) to install exactly this version. `vercel.json` also pins the install and build commands to pnpm, because Vercel cannot parse pnpm 11+ lockfiles, which contain two YAML documents, and would otherwise fall back to `bun install`. pnpm-specific settings go in `pnpm-workspace.yaml`, since pnpm 11+ ignores the `pnpm` field in `package.json` and non-auth settings in `.npmrc`.
- `.node-version` sets the Node version for local work and CI. `engines.node` in `package.json` sets it for Vercel builds and overrides the project setting (24.x). Since `@astrojs/vercel` 12, Node 26 is the adapter's default, so the contact function runs on `nodejs26.x`.
- pnpm does not hoist transitive packages, so every package imported from `src/` or `astro.config.ts` must be declared in `package.json`. Examples are `vite` (for `loadEnv`), `nanoid` and `sharp`, which Astro's image service needs.
- `vite` and `vite-plus` come from the `catalog` in `pnpm-workspace.yaml`, written by `vp migrate`. `vite` is aliased to `@voidzero-dev/vite-plus-core` (which bundles Vite 8), and the `vite@*` override makes Astro and its plugins use that one copy. Keep this entry. A Vite+ upgrade changes both catalog entries together (`vp migrate` from the root, with `--no-hooks --no-agent`, so it neither adds hook scripts such as a `vp staged` pre-commit hook nor writes its generic agent notes into this file). From Vite+ 1.7 on, the core has its own version that encodes the bundled Vite (`8.3.8001` for Vite 8.3.8), so read it with `npm view vite-plus@<version> dependencies.vite`. Plugins with a `vite` peer range of `^8` accept that version, so no `peerDependencyRules` are needed.
- Oxlint, Oxfmt and `tsrs` are dependencies of `vite-plus`. Since Vite+ 1.7, `tsrs` (a Rust port of TypeScript 7, currently `7.1.0-beta`) runs the type-aware lint rules and the type check of `vp check` instead of `oxlint-tsgolint`. The peers of `@mheob/oxlint-config` and `@mheob/oxfmt-config` resolve to the bundled copies, so do not add them to `package.json`. Before bumping `@mheob/oxlint-config`, check that its `oxlint` peer range accepts the version Vite+ bundles (4.1.3 needs Oxlint 1.94+, bundled since Vite+ 1.7.0). Its `oxlint-tsgolint` peer is optional since 4.1.3 and stays uninstalled. Its `baseJsConfig` is not used. It adds the `eslint-plugin-regexp` rules to `baseConfig` and would need that plugin as a dev dependency.
- `pnpm-workspace.yaml` also trims unused transitive dependencies. `packageExtensions` marks the `nuxt` peer of `@vercel/analytics` as optional, which removes the whole Nuxt tree, an override drops the unused `ajv` from `@vercel/routing-utils`, and an override lifts the `tar` of `@mapbox/node-pre-gyp` (via `@vercel/nft`) to 8.x, because its `^7.4.0` range only allows releases with open advisories. Remove it once node-pre-gyp accepts tar 8. A second override lifts the `css-select` of `svgo` (via `astro` and `astro-icon`) to 7, which brings `domutils` 4.1+; `svgo` 4.1.0 is the latest release and still asks for `css-select` ^6. Remove it once `svgo` accepts `css-select` 7. `cve-lite` does not know the `domutils` advisories, so its override check calls this override unnecessary. After changing these, delete `node_modules` and `pnpm-lock.yaml` and reinstall, because pnpm otherwise keeps the old resolutions.
- Dependency build scripts are blocked unless approved under `allowBuilds` in `pnpm-workspace.yaml`. An unapproved build script fails the install with `ERR_PNPM_IGNORED_BUILDS`.
- Dependencies use caret ranges. Renovate (`rangeStrategy: bump`) raises the lower bounds, and new versions only resolve after pnpm's one-day `minimumReleaseAge`. `minimumReleaseAgeExclude` in `pnpm-workspace.yaml` exempts the own `@mheob/*` configs, so their releases resolve right away. Requesting another package's younger version explicitly makes pnpm add an exact-version entry there. Remove such entries once the version is a day old.
- TypeScript stays on 6.x until `@astrojs/check` and `@astrojs/svelte` accept TypeScript 7 as a peer dependency. TypeScript 7 has no stable JS API yet: its package exports only `./lib/version.cjs` and `./unstable/*`. `astro check` (through `@astrojs/language-server`) and `svelte2tsx` (from `@astrojs/svelte`) import the compiler API from `typescript` and fail with it. `.ts` files are already checked with TypeScript 7 semantics by `tsrs` in `vp check`, so TypeScript 6 only serves `astro check` and the editor extensions. Renovate's TypeScript 7 PR was closed, so Renovate no longer proposes 7.x; upgrade by hand once the peers allow it.

## Architecture

### Rendering

`astro.config.ts` sets `output: 'static'` with the Vercel adapter. Everything is prerendered except `src/pages/api/contact.ts`, which opts out via `export const prerender = false` and runs as a Vercel function. `site` is built from `PUBLIC_VERCEL_PROJECT_PRODUCTION_URL` (loaded with Vite's `loadEnv`), so sitemap, canonical and Open Graph URLs depend on it. `trailingSlash: 'never'` gives every page one URL: Vercel redirects `/imprint/` to `/imprint`, and internal links, the sitemap and the canonical URL in `Head.astro` all use the form without the slash.

The home page is a stack of section components (`Hero`, `About`, `Services`, `Stats`, `Testimonials`, `Faq`, `ContactSection`, `Footer`) inside `MainLayout`. `src/pages/index.astro` and `src/pages/de/index.astro` compose the same sections separately, so adding or reordering a section means editing both, plus the link and the `sections` list in `MainNavigation.astro`.

Page metadata lives in `src/components/Head.astro`. Pages pass `title`, `description` and `noindex` to `MainLayout`, which forwards them to `Head`; pages without props get the home page defaults. `Head` also emits the canonical link, the `hreflang` alternates (found with `getLocalizedPath`, with English as `x-default`) and, on the two home pages only, the JSON-LD from `StructuredData.astro`. `StructuredData` reads name, contact details, services, FAQ and social profiles from `src/data/`. The postal address is repeated there from the imprint pages, so keep both in sync.

`src/pages/robots.txt.ts` and `src/pages/llms.txt.ts` are prerendered endpoints. `robots.txt` allows every crawler, including AI crawlers, on purpose, so the site can be cited in AI answers. `llms.txt` (https://llmstxt.org/) summarizes the site in Markdown and is built from the same `src/data/` files.

`Head.astro` enables Astro's `<ClientRouter />`, so internal links swap the page content instead of reloading. Two rules follow from that:

- **Component scripts:** do their DOM setup inside `document.addEventListener('astro:page-load', …)`. Bundled scripts run only once, and elements queried at module level are gone after the first swap. Register `window` listeners once at module level, and look up elements inside the handler.
- **Section links on the home page:** must be plain `#section` anchors. The German home page is served at `/de/`, so a link to `/de#section` counts as a different path and triggers a full swap instead of scrolling. Compare paths without the trailing slash.

### Internationalization

English is the default locale without a URL prefix; German lives under `/de/`. Key conventions:

- **Locale detection**: there is no prop drilling of `lang` between Astro components. Each `.astro` component derives it itself with `Astro.url.pathname.split('/')[1] === 'de' ? 'de' : 'en'`. Svelte islands cannot read the URL at render time, so they receive `lang` as a prop.
- **UI strings**: each component defines a local `ui = { en: {...}, de: {...} }` object and calls `useTranslations(ui, lang)` from `src/utils/i18n.ts`. Keys are type-checked via dot notation (nesting is typed up to 4 levels), missing keys fall back to `en`, then to the key itself, and `{placeholder}` interpolation is supported.
- **List content** (services, stats, testimonials, contact details, social links): lives in `src/data/*.ts` as paired `xxxDataEN` / `xxxDataDE` exports, typed by Zod-inferred types in `src/types/`. Components choose the array by `lang`.
- **Localized slugs**: legal pages have different slugs per locale (`/imprint` ↔ `/de/impressum`, `/privacy` ↔ `/de/datenschutz`). These mappings live in `src/utils/routes.ts`. Use `getLocalizedRoute` / `getAbsoluteLocalizedRoute` for internal links, and register any new page there, since the language redirect and the `hreflang` links depend on it too. `astro:i18n` helpers like `getAbsoluteLocaleUrl` do not know about these slugs. Legal page content is written directly in each locale's page file, not in `ui` objects.
- **Auto-redirect**: an inline script in `src/layouts/MainLayout.astro` redirects on the client. An explicit choice in `localStorage['preferred-language']`, which `LanguageSelector.astro` writes when the user switches language, sends every page to its counterpart from `getLocalizedPath`. Without a stored choice, only the English home page redirects to `/de`, and only when `navigator.language` is German. Do not add other browser-language redirects: crawlers render with an English locale and empty storage, so they would never reach the German pages. The key string is repeated in both scripts (and in `src/utils/storage.ts`), so keep them in sync.

### Contact form

`ContactForm.svelte` (hydrated with `client:load`) posts `FormData` to `/api/contact`. The endpoint validates it with the shared Zod schema in `src/types/contact-form.ts` and sends mail through Resend. The sender and recipient addresses are hardcoded in the endpoint. Resend reports API errors in its result instead of throwing, so the endpoint checks `error` and answers 500. On a 400 the form marks each field listed in `issues.properties` with its own localized message; any other failure shows the error state on the submit button. Requires `RESEND_API_KEY`, which is typed in `src/env.d.ts` like any other key read through `import.meta.env`.

### Environment variables

Local values come from the Vercel project's development environment: `vercel env pull .env.local --environment=development`, with the repo linked through `vercel link`. The pull overwrites `.env.local` completely, so local overrides belong in `.env.development.local`. There is no `.env`, and `.env.example` lists the required keys.

### Styling

Global design tokens are CSS custom properties in `src/styles/global.css` (`--primary`, `--background`, layout widths, transition durations). Components use scoped `<style>` blocks with native CSS nesting.

## Code Style

Formatting and linting are configured in `vite.config.ts` from the shared `@mheob/oxfmt-config` and `@mheob/oxlint-config`. Oxfmt enforces tabs, single quotes, a 100-character line width and semicolons, and sorts imports and `package.json`. It does not format `.astro` and `.svelte` files; editors use the Astro and Svelte extensions for them. Oxlint also lints the script blocks of `.astro` and `.svelte` files and runs type-aware rules. Errors (e.g. missing explicit return types) fail `vp check`. Warnings do not, but the code has none, so fix new ones instead of adding to a backlog. Type-aware rules only run on `.ts` files. Side-effect imports are allowed only for `.css` files. File names are kebab-case, except components and layouts, which use PascalCase. Import from `src/` with the `@/` alias. Commit messages use conventional prefixes (`feat:`, `fix:`, `docs:`, `style:`, `refactor:`, `chore:`).

## Issues and Pull Requests

Every pull request needs an issue that exists before the PR. If there is none, create it first; if you are unsure whether to create one, ask the maintainer. A brainstorming, a design spec or a plan that yields a sensible unit of work gets an issue too, without waiting to be asked. Write issues in English.

Issues of all the owner's projects are tracked on one GitHub project board (https://github.com/users/mheob/projects/4, columns Todo, In Progress, Done). Move an issue to "In Progress" when work on it starts. The merged pull request that closes it moves it to "Done".

### Labels

Every issue gets the labels that fit it. `epic`, `decision`, `ops`, `accessibility`, `documentation`, `bug` and `enhancement` are shared with the `wegweiser` repository, so keep their names and meanings in line with it. The others are specific to this site.

| Label           | Use for                                                                       |
| --------------- | ----------------------------------------------------------------------------- |
| `epic`          | Parent issue that groups the work of one theme; its tickets are sub-issues    |
| `enhancement`   | New feature or improvement                                                    |
| `bug`           | Something is broken                                                           |
| `documentation` | Docs and agent rules only                                                     |
| `accessibility` | Barrier affecting people with disabilities                                    |
| `frontend`      | Part of the frontend (pages, components, styles)                              |
| `backend`       | Part of the backend (the contact function in `src/pages/api`)                 |
| `ops`           | Owner step outside the code (accounts, DNS, dashboard settings); assign owner |
| `decision`      | Open decision the owner has to make                                           |
| `deps 📦`       | Dependency work done by hand                                                  |
| `security`      | Security fix or hardening                                                     |

Renovate and the other bots set `bot 🤖`, `dependencies`, `javascript` and `major ⚠️` on their own; do not use them by hand. Add a label when it helps to filter or plan and no existing one fits, and create it in this repository first. If it is useful in every project, add it to the table here and in the other repositories, so the sets stay equal. Keep an epic's tickets as its sub-issues and give the epic start and due dates on the board, so it shows in the roadmap view.
