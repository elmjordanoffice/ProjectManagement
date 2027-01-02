import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono, type Context } from 'hono';
import { first, type Built } from './first';

/** The build writes the sum of its content into the name of each part of the app and each picture and font, so what has this name never changes. */
const NAMED_BY_CONTENT = /[-.][0-9a-f]{32}\.\w+$/;

/** Where the app is drawn (apps/app/public/index.html). What is sent with it stands beside it: the app empties its own place before it has anything to draw. */
const PLACE = '<div id="root"></div>';

/** Whether somebody seems to be signed in, which only says what to fetch ahead: the cookie is there. Who they are is asked of each call. */
const signedIn = (c: Context) => /\balmodeer\.session_token=/.test(c.req.header('cookie') ?? '');

/** As small as the browser can read it, and quickly made, since it differs by the address. */
async function packed(c: Context, page: string) {
  const reads = (way: string) => new RegExp(`\\b${way}\\b`).test(c.req.header('accept-encoding') ?? '');
  const way = reads('br') ? 'br' : reads('gzip') ? 'gzip' : null;
  const headers = { 'content-type': 'text/html; charset=UTF-8', 'cache-control': 'no-cache' };
  if (!way) return c.body(page, 200, headers);
  const body = way === 'br' ? await promisify(brotliCompress)(page, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }) : await promisify(gzip)(page);
  return c.body(Uint8Array.from(body).buffer, 200, { ...headers, 'content-encoding': way });
}

/**
 * The web app as `pnpm build:web` leaves it in `root`. A browser keeps what is named by its content, and asks for everything
 * else again each time. One that can read a smaller copy is sent the one the build has made (apps/app/scripts/smaller.mts).
 */
export function webApp(root: string): Hono {
  const app = new Hono();
  app.use(async (c, next) => {
    await next();
    c.header('vary', 'Accept-Encoding');
    if (!c.res.headers.has('cache-control')) c.header('cache-control', NAMED_BY_CONTENT.test(c.req.path) ? 'public, max-age=31536000, immutable' : 'no-cache');
  });
  const page = async (c: Context) => {
    const [index, built] = await Promise.all([readFile(path.join(root, 'index.html'), 'utf8'), readFile(path.join(root, 'first.json'), 'utf8').then((says) => JSON.parse(says) as Built, () => null)]);
    return packed(c, index.replace(PLACE, () => PLACE + first(c.req.path, { built, signedIn: signedIn(c) })));
  };
  app.get('/', page);
  app.use(serveStatic({ root: path.relative(process.cwd(), root), precompressed: true }));
  // A tab that was open before a new version asks for a part that is gone. That is no page of the app, and may be there again.
  for (const parts of ['/_expo/*', '/assets/*']) app.get(parts, (c) => c.text('Not found', 404, { 'cache-control': 'no-store' }));
  // A single-page app: unknown paths load the app, which routes on the client.
  app.get('*', page);
  return app;
}
