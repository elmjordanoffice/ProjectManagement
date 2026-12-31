import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { opensPaper, outline } from './outline';

/** The build writes the sum of its content into the name of each part of the app and each picture and font, so what has this name never changes. */
const NAMED_BY_CONTENT = /[-.][0-9a-f]{32}\.\w+$/;

/** Where the app is drawn (apps/app/public/index.html). It takes away whatever stands in it first. */
const EMPTY = '<div id="root"></div>';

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
  app.use(serveStatic({ root: path.relative(process.cwd(), root), precompressed: true }));
  // A tab that was open before a new version asks for a part that is gone. That is no page of the app, and may be there again.
  for (const parts of ['/_expo/*', '/assets/*']) app.get(parts, (c) => c.text('Not found', 404, { 'cache-control': 'no-store' }));
  // A single-page app: unknown paths load the app, which routes on the client.
  app.get('*', async (c) => {
    const page = await readFile(path.join(root, 'index.html'), 'utf8');
    return c.html(opensPaper(c.req.path) ? page.replace(EMPTY, () => EMPTY.replace('><', `>${outline(c.req.header('accept-language'))}<`)) : page, 200, { 'cache-control': 'no-cache' });
  });
  return app;
}
