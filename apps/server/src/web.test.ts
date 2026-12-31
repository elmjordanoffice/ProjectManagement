import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { webApp } from './web';

const SUM = '0123456789abcdef0123456789abcdef';
const PART = `_expo/static/js/web/[id]-${SUM}.js`;
const FONT = `assets/node_modules/Inter.${SUM}.ttf`;
let root: string;

beforeAll(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), 'web-'));
  const files = { 'index.html': '<!doctype html><title>Almodeer</title><div id="root"></div>', 'favicon.ico': 'icon', 'metadata.json': '{}', [PART]: 'part()', [`${PART}.br`]: 'br', [`${PART}.gz`]: 'gz', [FONT]: 'font', 'assets/plain.png': 'png' };
  for (const [name, words] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, name)), { recursive: true });
    await writeFile(path.join(root, name), words);
  }
});
afterAll(() => rm(root, { recursive: true }));

const get = async (name: string, encoding?: string) => {
  const answer = await webApp(root).request(`/${name.split('/').map(encodeURIComponent).join('/')}`, encoding ? { headers: { 'accept-encoding': encoding } } : {});
  return { status: answer.status, says: await answer.text(), kept: answer.headers.get('cache-control'), type: answer.headers.get('content-type'), as: answer.headers.get('content-encoding'), vary: answer.headers.get('vary') };
};

describe('a link to a paper', () => {
  const link = async (address: string, spoken?: string) => (await webApp(root).request(address, spoken ? { headers: { 'accept-language': spoken } } : {})).text();

  it('is answered with the outline of a sheet in the app’s place, and without a word in it', async () => {
    for (const address of ['/p/abc', '/r/abc']) {
      const page = await link(address);
      expect(page, address).toMatch(/<div id="root"><style>.+<\/style><div class="outline" dir="ltr" aria-hidden="true">.+<\/div><\/div>$/s);
      expect(page).not.toMatch(/NaN|undefined/);
      expect(page.replace(/<style>.*<\/style>/s, '').replace(/<[^>]+>/g, '')).toBe('Almodeer');
    }
    for (const address of ['/', '/p', '/r/', '/run/tasks', '/plan/documents/r']) expect(await link(address), address).not.toContain('outline');
  });

  it('is laid from the right for whoever reads Arabic first', async () => {
    for (const [spoken, dir] of [['ar-SA,ar;q=0.9,en;q=0.8', 'rtl'], ['ar', 'rtl'], ['en-GB,ar;q=0.9', 'ltr'], ['arn', 'ltr']] as const) expect(await link('/r/abc', spoken), spoken).toContain(`dir="${dir}"`);
  });
});

describe('the web app’s files', () => {
  it('are kept by a browser only where their name holds the sum of their content', async () => {
    for (const name of [PART, FONT]) expect((await get(name)).kept, name).toBe('public, max-age=31536000, immutable');
    for (const name of ['', 'index.html', 'favicon.ico', 'metadata.json', 'assets/plain.png']) expect((await get(name)).kept, name).toBe('no-cache');
  });

  it('are sent smaller to a browser that can read them so, as what they are, and as they are to any other', async () => {
    expect(await get(PART, 'gzip, deflate, br, zstd')).toMatchObject({ says: 'br', as: 'br', type: 'text/javascript; charset=utf-8', vary: 'Accept-Encoding', kept: 'public, max-age=31536000, immutable' });
    expect(await get(PART, 'gzip')).toMatchObject({ says: 'gz', as: 'gzip', type: 'text/javascript; charset=utf-8' });
    for (const encoding of [undefined, 'identity']) expect(await get(PART, encoding)).toMatchObject({ says: 'part()', as: null, vary: 'Accept-Encoding' });
    expect(await get(FONT, 'br')).toMatchObject({ says: 'font', as: null, type: 'font/ttf' });
  });

  it('that aren’t there are said to be missing, and nothing keeps that answer', async () => {
    for (const name of [`_expo/static/js/web/gone-${SUM}.js`, `assets/gone.${SUM}.png`, '_expo/gone']) expect(await get(name, 'br'), name).toMatchObject({ status: 404, kept: 'no-store', says: 'Not found' });
  });

  it('lead every address of the app to its one page', async () => {
    for (const address of ['plan/schedule', `plan/documents/a-${SUM}.pdf`]) expect(await get(address), address).toMatchObject({ status: 200, kept: 'no-cache', says: expect.stringContaining('Almodeer'), type: 'text/html; charset=UTF-8' });
  });
});
