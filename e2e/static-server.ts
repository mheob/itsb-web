import { createReadStream, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';

import { z } from 'zod';

/**
 * Serves the production build for the end-to-end tests: `node e2e/static-server.ts <port>`.
 *
 * `astro preview` does not support the Vercel adapter, so this follows the routes in
 * `.vercel/output/config.json`: `/x` serves `/x/index.html` and unknown paths answer 404 with the file
 * of the first route in the config that has status 404 and matches (`404.html`, or `de/404.html` for
 * `/de/...`). Unlike Vercel it does not redirect `/x/` to `/x` but serves it as it is, so the tests
 * must not rely on that redirect. It sends none of the headers from `vercel.json`, and
 * `/api/contact` does not exist here (the tests mock it).
 */
const OK = 200;
const NOT_FOUND = 404;

const root = path.resolve('.vercel/output/static');

const routeSchema = z.object({
	dest: z.string().optional(),
	src: z.string().optional(),
	status: z.number().optional(),
});
const configSchema = z.object({ routes: z.array(routeSchema) });

const notFoundRoutes = configSchema
	.parse(JSON.parse(readFileSync(path.resolve('.vercel/output/config.json'), 'utf8')))
	.routes.flatMap(({ dest, src, status }) =>
		status === NOT_FOUND && dest !== undefined && src !== undefined
			? [{ dest, pattern: new RegExp(src) }]
			: [],
	);
const port = Number(process.argv[2]);

const contentTypes: Record<string, string> = {
	'.css': 'text/css; charset=utf-8',
	'.html': 'text/html; charset=utf-8',
	'.ico': 'image/x-icon',
	'.jpg': 'image/jpeg',
	'.js': 'text/javascript; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.png': 'image/png',
	'.svg': 'image/svg+xml',
	'.txt': 'text/plain; charset=utf-8',
	'.vcf': 'text/vcard; charset=utf-8',
	'.webp': 'image/webp',
	'.woff': 'font/woff',
	'.woff2': 'font/woff2',
	'.xml': 'application/xml; charset=utf-8',
};

/**
 * Finds the file that answers a URL path.
 *
 * @param pathname - The decoded URL path, for example `/de/impressum`.
 * @returns The file path, or `null` when nothing in the build matches (directories use `index.html`).
 */
function findFile(pathname: string): string | null {
	const target = path.join(root, path.normalize(pathname));
	if (!target.startsWith(root)) return null;

	const info = statSync(target, { throwIfNoEntry: false });
	if (info?.isFile() === true) return target;
	if (info?.isDirectory() !== true) return null;

	const index = path.join(target, 'index.html');
	return statSync(index, { throwIfNoEntry: false })?.isFile() === true ? index : null;
}

/**
 * Finds the 404 page for an unknown path.
 *
 * @param pathname - The decoded URL path, for example `/de/missing`.
 * @returns The file of the first 404 route in `config.json` that matches the path.
 */
function findNotFoundFile(pathname: string): string {
	const match = notFoundRoutes.find(({ pattern }) => pattern.test(pathname));
	return path.join(root, match?.dest ?? '/404.html');
}

/**
 * Decides which file answers a request.
 *
 * @param rawUrl - The request URL, path and query.
 * @returns The file to send with its status: the page, or the 404 page for an unknown path.
 */
function route(rawUrl: string): Readonly<{ file: string; status: number }> {
	const url = new URL(rawUrl, 'http://localhost');
	const pathname = decodeURIComponent(url.pathname);
	const file = findFile(pathname);

	return file === null
		? { file: findNotFoundFile(pathname), status: NOT_FOUND }
		: { file, status: OK };
}

createServer((request, response) => {
	const { file, status } = route(request.url ?? '/');

	response.writeHead(status, {
		'Content-Type': contentTypes[path.extname(file)] ?? 'application/octet-stream',
	});
	createReadStream(file).pipe(response);
}).listen(port, '127.0.0.1');
