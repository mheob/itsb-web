# Language redirect only from the English home page

Without a stored language choice, only the English home page redirects to `/de`, and only when `navigator.language` is German. Do not add other browser-language redirects.

Why: crawlers render with an English locale and empty storage, so a redirect on other pages, or one that does not depend on a German `navigator.language`, would keep them from ever reaching the German pages.

Details of the redirect: [internationalization](../agents/i18n.md).
