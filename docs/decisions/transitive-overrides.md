# Overrides that trim transitive dependencies

`pnpm-workspace.yaml` removes or lifts transitive dependencies. Each entry has a condition under which it can go.

| Entry | Why | Remove when |
| --- | --- | --- |
| override: drop `ajv` from `@vercel/routing-utils` | `ajv` is unused | `@vercel/routing-utils` drops it itself |
| override: `tar` of `@mapbox/node-pre-gyp` (via `@vercel/nft`) to 8.x | Its `^7.4.0` range only allows releases with open advisories | `node-pre-gyp` accepts `tar` 8 |
| override: `glob` of `@vercel/nft` (via `@astrojs/vercel`) to 15 | Its `^14` range only allows releases with open advisories; `nft` only calls `glob()`, which 15 keeps | `@vercel/nft` accepts `glob` 15 |
| override: `css-select` of `svgo` (via `astro` and `astro-icon`) to 7 | Brings `domutils` 4.1+; `svgo` 4.1.0 is the latest release and still asks for `css-select` ^6 | `svgo` accepts `css-select` 7 |
| override: `css-what` of `svgo` to 8.1+ | `svgo` 4.1.0 asks for `css-what` ^7, which has advisories fixed in 8.1.0 | `svgo` accepts `css-what` 8 |

`cve-lite` does not know the `domutils` advisories, so its override check calls the `css-select` override unnecessary. After changing any entry, delete `node_modules` and `pnpm-lock.yaml` and reinstall.

Related: [dependencies](../agents/dependencies.md).
