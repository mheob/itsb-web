# Content Security Policy

`vercel.json` sets the security headers on every route (`/(.*)`). The Content Security Policy allows only the site's own origin: `default-src 'self'`, with `'unsafe-inline'` for `script-src` and `style-src`, `data:` for `img-src` (a data-URI SVG in the CSS), and `object-src 'none'`, `base-uri 'self'`, `form-action 'self'` and `frame-ancestors 'none'`. `connect-src 'self'` covers the contact form POST to `/api/contact`, the Vercel Web Analytics endpoints (`/_vercel/insights/*` on the same origin), ClientRouter fetches and prefetching. There is no third-party origin anywhere, which matches the rule that the site makes no third-party requests.

## Why `'unsafe-inline'` and not hashes

The built pages contain about ten inline scripts each, not only the language redirect in `MainLayout.astro`:

- Vite inlines small bundled scripts (language selector, navigation, dialog, scroll-to-top, ClientRouter glue) into the HTML.
- Astro adds its island bootstrap, and the Vercel adapter adds the `window.va` analytics injector.
- The redirect script uses `define:vars`, so its body differs on every page.

A header with hashes would have to list every inline script of every page, because ClientRouter and prefetching load other pages' scripts under the first page's policy. The hashes would change with every edit and with every Astro, Vite or `@vercel/analytics` update, and a stale hash fails silently: the analytics or a component script just stops working. Astro's own `security.csp` is no alternative: it does not support `<ClientRouter />` and only emits a `<meta>` tag, not a header.

Styles need `'unsafe-inline'` too: Astro inlines a `<style>` for `astro-island`, templates use `style="direction: rtl; …"` attributes (the obfuscated contact links in `ContactLink.svelte`).

What the policy still gives: no script, style, image, font, frame or connection can come from another origin, plugins and `<base>` hijacking are off, forms can only post to the site, and the site cannot be framed. What it does not give: protection against injected inline script. The site renders no user input and has no server-rendered pages besides the JSON contact endpoint, so that risk is small.

## Revisit when

- The inline scripts go away (for example ClientRouter is dropped and `build.assetsInlineLimit` is set to `0`). Then Astro's `security.csp` or a build step that hashes the remaining scripts is worth a look, to drop `'unsafe-inline'` from `script-src`.
- A third-party request becomes necessary (embed, tracking, font CDN). Add the origin to the one directive that needs it, and check the consent impact first: the site is cookie-free and makes no third-party requests, so it needs no cookie banner.
- The domain is known to be HTTPS-only including all subdomains. Then `includeSubDomains` (and later `preload`) can be added to `Strict-Transport-Security`. They are left out on purpose: `includeSubDomains` would break any subdomain that is still served over HTTP, and preload is hard to undo.

## Checking a change

`astro preview` does not support the Vercel adapter, and the static server of the end-to-end tests (`e2e/static-server.ts`) does not send the headers from `vercel.json` either. To test the policy locally, serve `.vercel/output/static` with a server that adds them, then click through the site with the console open: ClientRouter navigation DE and EN, the language redirect, the vCard dialog, the contact form. On a Vercel preview deployment the Vercel toolbar (`vercel.live`) is blocked by this policy and logs CSP errors there. That is expected, do not widen the policy for it.

Related: [rendering and SEO](../agents/rendering-and-seo.md), [language redirect](language-redirect.md).
