import { readFile, rename, rm, writeFile } from 'node:fs/promises';

import type { AstroIntegration } from 'astro';
import { z } from 'zod';

const configSchema = z.looseObject({
	routes: z.array(z.looseObject({ dest: z.string().optional(), status: z.number().optional() })),
});

/**
 * Serves `/de/404.html` with status 404 for every missing `/de/...` URL.
 *
 * Vercel only knows one `404.html`, and the Vercel adapter points every unmatched path to it, so a
 * missing German URL gets the English page. This adds one route before that catch-all in
 * `.vercel/output/config.json`, the output the adapter writes in `astro:build:done`. List the
 * integration after the adapter in `astro.config.ts`, so the adapter has written the file by then.
 *
 * Astro builds `src/pages/de/404.astro` to `de/404/index.html`, which would also answer `/de/404`
 * with status 200. The integration moves it to `de/404.html` in the client build, which Vercel copies
 * afterwards, so only the route above serves it.
 *
 * @returns The Astro integration.
 */
export default function germanNotFound(): AstroIntegration {
	let root: URL;

	return {
		hooks: {
			'astro:config:done': ({ config }) => {
				root = config.root;
			},
			'astro:build:done': async ({ dir, logger }) => {
				const file = new URL('./.vercel/output/config.json', root);
				const config = configSchema.parse(JSON.parse(await readFile(file, 'utf8')));
				const fallback = config.routes.findIndex(
					({ dest, status }) => dest === '/404.html' && status === 404,
				);
				if (fallback === -1) throw new Error('The Vercel adapter wrote no 404 route.');

				config.routes.splice(fallback, 0, {
					dest: '/de/404.html',
					src: '^/de(?:/.*)?$',
					status: 404,
				});
				const output = new URL('./de/', dir);
				await rename(new URL('./404/index.html', output), new URL('./404.html', output));
				await rm(new URL('./404/', output), { recursive: true });
				await writeFile(file, `${JSON.stringify(config, null, '\t')}\n`);
				logger.info('Added the German 404 route to .vercel/output/config.json');
			},
		},
		name: 'german-not-found',
	};
}
