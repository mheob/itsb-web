# pnpm on Vercel

Vercel natively supports pnpm only up to v10. The pinned pnpm (`packageManager` in `package.json`) is newer, so the Vercel project sets `ENABLE_EXPERIMENTAL_COREPACK=1` (production and preview) to install exactly that version.

`vercel.json` also pins the install and build commands to pnpm. Vercel cannot parse pnpm 11+ lockfiles, which contain two YAML documents, and would otherwise fall back to `bun install`.

Related: [dependencies](../agents/dependencies.md).
