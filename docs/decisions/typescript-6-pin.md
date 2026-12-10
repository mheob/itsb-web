# TypeScript stays on 6.x

TypeScript stays on 6.x until `@astrojs/check` and `@astrojs/svelte` accept TypeScript 7 as a peer dependency.

- TypeScript 7 has no stable JS API yet: its package exports only `./lib/version.cjs` and `./unstable/*`.
- `astro check` (through `@astrojs/language-server`) and `svelte2tsx` (from `@astrojs/svelte`) import the compiler API from `typescript` and fail with it.
- `.ts` files are already checked with TypeScript 7 semantics by `tsrs` in `vp check`, so TypeScript 6 only serves `astro check` and the editor extensions.
- Renovate's TypeScript 7 PR was closed, so Renovate no longer proposes 7.x. Upgrade by hand once the peers allow it.

Related: [dependencies](../agents/dependencies.md).
