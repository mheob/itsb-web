# Tooling, CI and hooks

Read this when you touch the formatter, the linter, `vite.config.ts`, `.github/workflows/`, `.vite-hooks/` or `.snyk`.

## Vite+

- Vite+ (`vite-plus`) provides formatting, linting and the type check of `.ts` files only.
- Node comes from `.node-version` and pnpm from `packageManager`. Locally, Vite+'s managed environment picks up both (`vp env current` shows the result). CI reads them through `setup-node` and `pnpm/action-setup`.
- Install packages with `pnpm install`, not `vp install`.
- `vp <name>` runs a built-in command and `vp run <name>` runs a `package.json` script. Scripts cannot override built-ins.
- Astro runs its own dev server and build, so use the scripts (`pnpm dev`, `pnpm build`, or `vp run dev` / `vp run build`). The built-ins `vp dev` and `vp build` start plain Vite, which finds no `index.html`.
- `vp test` fails because there are no Vitest files. The tests are Playwright tests in `e2e/`, run with `pnpm test:e2e` after `pnpm build`.
- `pnpm lint` also applies the fixes of warning-level rules (e.g. `sort-keys`, `unicorn/prefer-classlist-toggle`). These fixes can narrow DOM types (`getElementById` becomes `querySelector`), so run `pnpm check` afterwards.
- The Vite+ docs are in `node_modules/vite-plus/docs` and at https://viteplus.dev/guide/.

## Format and lint

- Formatting and linting are configured in `vite.config.ts` from the shared `@mheob/oxfmt-config` and `@mheob/oxlint-config`.
- Oxfmt can format `.astro` (since Vite+ 1.11) and `.svelte` files (since Vite+ 1.12), but `fmt.ignorePatterns` in `vite.config.ts` leaves them out until they are reformatted in one go; editors use the Astro and Svelte extensions for them.
- Oxlint also lints the script blocks of `.astro` and `.svelte` files and runs type-aware rules. Type-aware rules only run on `.ts` files.
- Errors (e.g. missing explicit return types) fail `vp check`. Warnings do not, but the code has none, so fix new ones instead of adding to a backlog.
- Side-effect imports are allowed only for `.css` files.

## CI

- CI (`.github/workflows/check.yml`, Node version from `.node-version`) runs `cve`, `check`, `vp check`, `build` and `test:e2e` on every push and PR. Run the same locally before committing. A failed run uploads the Playwright report as an artifact (7 days).
- `e2e/accessibility.test.ts` runs axe-core (`@axe-core/playwright`, tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`) on each page at 1280 and 375 px. The `knownViolations` map lists the rules that fail today, each with its issue (empty today). A new page goes into `pages`, a fixed issue's entry gets removed in the same pull request.
- The Playwright tests in `e2e/` use Chromium only and run against `.vercel/output/static`, served by `e2e/static-server.ts`: `astro preview` does not support the Vercel adapter. The server sends none of the `vercel.json` headers and has no `/api/contact`, so the contact form tests mock it. Test files are named `*.test.ts` (the Vitest lint rule `consistent-test-filename` applies to them too).
- Pull requests also get checks from Snyk, SonarCloud, Socket and Vercel (preview deployment).
- `cve-lite` only reports advisories known to OSV and the npm registry. Snyk's PR check uses its own database and can report more. Snyk findings without a fixed version are ignored in `.snyk`, each with a reason and an expiry date. Review them again when they expire.

## Git hooks

- `pnpm cve` also runs as a `pre-push` hook through Vite+'s hook dispatcher. The hook script is `.vite-hooks/pre-push`.
- On `pnpm install`, the `prepare` script (`vp config --no-agent`) writes the generated shims to `.vite-hooks/_` (ignored) and points `core.hooksPath` there, so Git no longer reads `.git/hooks`. Without a `.git` directory, as in Vercel builds, it skips this step. `--no-agent` keeps it from writing its generic notes into `AGENTS.md`.
- `vp hooks status` shows the state. `but push` and `but pr new` run the hook. Skip it with `--no-hooks` or `VP_GIT_HOOKS=0`.
