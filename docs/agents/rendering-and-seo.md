# Rendering, metadata and client routing

Read this when you touch `astro.config.ts`, the response headers in `vercel.json`, `Head.astro`, `StructuredData.astro`, `MainNavigation.astro`, the home pages, `robots.txt.ts`, `llms.txt.ts` or a component script.

## Rendering

- `astro.config.ts` sets `output: 'static'` with the Vercel adapter. Everything is prerendered except `src/pages/api/contact.ts`, which opts out via `export const prerender = false` and runs as a Vercel function.
- `site` is built from `PUBLIC_VERCEL_PROJECT_PRODUCTION_URL` (loaded with Vite's `loadEnv`), so sitemap, canonical and Open Graph URLs depend on it.
- `trailingSlash: 'never'` gives every page one URL: Vercel redirects `/imprint/` to `/imprint`, and internal links, the sitemap and the canonical URL in `Head.astro` all use the form without the slash.

## 404 pages

Vercel serves one `404.html` for every unknown path, and the Vercel adapter routes all of them there. `src/pages/404.astro` is the English page. `src/pages/de/404.astro` renders the same page (the language comes from the URL), and `src/integrations/german-not-found.ts` serves it for every missing `/de/...` URL: after the build it adds a route with status 404 before the adapter's catch-all in `.vercel/output/config.json` and moves the page from `de/404/index.html` to `de/404.html`, so `/de/404` is not a page of its own. The integration must stay after the adapter in `astro.config.ts`, and it fails the build when the adapter wrote no 404 route. `e2e/not-found.test.ts` covers both languages.

## Response headers

`vercel.json` sets Content-Security-Policy, X-Content-Type-Options, Referrer-Policy, Permissions-Policy and Strict-Transport-Security on every route. The CSP allows only the own origin, with `'unsafe-inline'` for scripts and styles, because the built pages carry many build-generated inline scripts. The reasons, the checks and when to revisit are in [content security policy](../decisions/content-security-policy.md). A component or integration that loads anything from another origin, or needs `eval`, fails under this policy: change the CSP in the same pull request. The static server of the end-to-end tests does not send these headers, and `pnpm preview` does not work with the Vercel adapter.

## Home page

`src/pages/index.astro` and `src/pages/de/index.astro` compose the same sections separately inside `MainLayout`. Adding or reordering a section means editing both, plus the link and the `sections` list in `MainNavigation.astro`.

## Skip link

`MainLayout.astro` renders `SkipLink.astro` as the first focusable element. It targets `main#main`, so every page, including the legal pages and the 404 page, must wrap its content in `<main id="main">`. The component script gives the element `tabindex="-1"` and focuses it on click.

## Metadata and structured data

- The `hreflang` alternates in `Head.astro` are found with `getLocalizedPath`, with English as `x-default`. The JSON-LD from `StructuredData.astro` is emitted on the two home pages only.
- `StructuredData` reads name, contact details, services, FAQ and social profiles from `src/data/`. The postal address is repeated there from the imprint pages, so keep both in sync.
- `src/pages/robots.txt.ts` and `src/pages/llms.txt.ts` are prerendered endpoints. `robots.txt` allows every crawler, including AI crawlers, on purpose, so the site can be cited in AI answers. `llms.txt` (https://llmstxt.org/) summarizes the site in Markdown and is built from the same `src/data/` files.

## Client routing

`Head.astro` enables Astro's `<ClientRouter />`, so internal links swap the page content instead of reloading. Two rules follow from that:

- **Component scripts:** do their DOM setup inside `document.addEventListener('astro:page-load', …)`. Bundled scripts run only once, and elements queried at module level are gone after the first swap. Register `window` listeners once at module level, and look up elements inside the handler.
- **Section links on the home page:** must be plain `#section` anchors. The German home page is served at `/de/`, so a link to `/de#section` counts as a different path and triggers a full swap instead of scrolling. Compare paths without the trailing slash.
