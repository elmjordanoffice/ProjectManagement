import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LOOKS_SUM, type Built } from './first';
import { webApp } from './web';

const SUM = '0123456789abcdef0123456789abcdef';
const PART = `_expo/static/js/web/[id]-${SUM}.js`;
const FONT = `assets/node_modules/Inter.${SUM}.ttf`;
const BUILT: Built = {
  starts: ['/start'],
  files: ['/frame', '/today', '/sign-in', '/sprint', '/next', '/paper'],
  pages: { '': [0], today: [0, 1], 'sign-in': [2], 'run/sprint/[number]': [0, 3], 'run/sprint/next': [0, 4], 'r/[token]': [5] },
  letters: { every: ['/inter'], arabic: ['/plex-400', '/plex-500'] },
  logos: ['/logo', '/logo-reverse', '/logo-ar', '/logo-ar-reverse'],
};
let root: string;

beforeAll(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), 'web-'));
  const files = { 'index.html': '<!doctype html><title>Almodeer</title><div id="root"></div>', 'first.json': JSON.stringify(BUILT), 'favicon.ico': 'icon', 'metadata.json': '{}', [PART]: 'part()', [`${PART}.br`]: 'br', [`${PART}.gz`]: 'gz', [FONT]: 'font', 'assets/plain.png': 'png' };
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

const page = async (address: string, headers: Record<string, string> = {}) => (await webApp(root).request(address, { headers })).text();
const PLACE = '<div id="root"></div>';

/** The script of the page's first answer, run as a browser would, and what it leaves behind. */
function looked(answer: string, { kept = {}, spoken = 'en-GB', dark = false }: { kept?: Record<string, string>; spoken?: string; dark?: boolean } = {}) {
  const script = /<script>(.+?)<\/script>/s.exec(answer)![1]!;
  const logo = { src: '', onload: () => {} };
  const data = Object.fromEntries([...answer.matchAll(/ data-(\w+)="([^"]*)"/g)].map(([, name, says]) => [name, says]));
  const at = { dir: '', dataset: data as Record<string, string>, querySelector: () => (answer.includes('<img') ? logo : null) };
  const ahead: string[] = [];
  new Function('document', 'localStorage', 'navigator', 'matchMedia', script)(
    { getElementById: () => at, createElement: () => ({}), head: { append: (link: { rel: string; as: string; href: string; fetchPriority?: string }) => ahead.push([link.rel, link.as, link.href, link.fetchPriority].filter(Boolean).join(' ')) } },
    { getItem: (name: string) => kept[name] ?? null },
    { languages: [spoken] },
    () => ({ matches: dark }),
  );
  const first = ahead.length;
  logo.onload();
  return { dir: at.dir, look: at.dataset.look, logo: logo.src, ahead, first };
}

describe('the first answer', () => {
  it('has the ground of a page and the logo in it, behind the place where the app is drawn, and no word', async () => {
    for (const address of ['/', '/p', '/r/', '/run/tasks', '/plan/documents/r', '/constructor']) {
      const answer = await page(address);
      expect(answer, address).toContain(`${PLACE}<div id="first" aria-hidden="true"`);
      expect(answer, address).toMatch(/<div class="ground"><img alt="" fetchpriority="high"><\/div>/);
      expect(answer, address).not.toMatch(/NaN|undefined|class="outline"/);
      expect(answer.replace(/<(style|script)>.*?<\/\1>/gs, '').replace(/<[^>]+>/g, '')).toBe('Almodeer');
    }
  });

  it('is the empty sheet for whoever opens a link to a paper', async () => {
    for (const address of ['/p/abc', '/r/abc']) {
      const answer = await page(address);
      expect(answer, address).toMatch(/<div class="outline">.+<\/div><\/div>/s);
      expect(answer, address).not.toMatch(/NaN|undefined|class="ground"/);
    }
  });

  it('stands in the language and the look that were chosen on this device, and otherwise in the browser’s', async () => {
    const [light, dark, arabic, arabicDark] = BUILT.logos;
    const answer = await page('/today');
    expect(looked(answer)).toMatchObject({ dir: 'ltr', look: 'light', logo: light });
    expect(looked(answer, { dark: true })).toMatchObject({ look: 'dark', logo: dark });
    for (const [spoken, dir] of [['ar-SA', 'rtl'], ['ar', 'rtl'], ['arn', 'ltr']] as const) expect(looked(answer, { spoken }), spoken).toMatchObject({ dir });
    expect(looked(answer, { spoken: 'ar' })).toMatchObject({ dir: 'rtl', look: 'light', logo: arabic });
    expect(looked(answer, { kept: { 'almodeer.locale': 'ar', 'almodeer.appearance': 'dark' } })).toMatchObject({ dir: 'rtl', look: 'dark', logo: arabicDark });
    expect(looked(answer, { kept: { 'almodeer.locale': 'en', 'almodeer.appearance': 'light' }, spoken: 'ar', dark: true })).toMatchObject({ dir: 'ltr', look: 'light', logo: light });
    expect(looked(await page('/r/abc'), { spoken: 'ar', dark: true })).toMatchObject({ dir: 'rtl', look: 'dark', logo: '' });
  });

  it('runs the one script that the app allows by its sum', async () => {
    const script = /<script>(.+?)<\/script>/s.exec(await page('/today'))![1]!;
    expect(LOOKS_SUM).toBe(`'sha256-${createHash('sha256').update(script).digest('base64')}'`);
  });

  it('asks at once for what starts the app, the letters, and the parts of its own page, or of sign-in for whoever isn’t signed in', async () => {
    const asked = async (address: string, { cookie = 'almodeer.session_token=x', spoken = 'en' } = {}) => looked(await page(address, { cookie }), { spoken }).ahead;
    const before = ['preload script /start', 'preload image /logo high', 'preload font /inter'];
    // Nothing but what starts the app takes the line from the logo, and what the frame needs goes before the page in it.
    expect(looked(await page('/today')).first).toBe(2);
    expect(await asked('/today')).toEqual([...before, 'preload script /frame', 'preload script /today low']);
    // Arabic letters for whoever reads it alone.
    expect(await asked('/today', { spoken: 'ar' })).toEqual(['preload script /start', 'preload image /logo-ar high', 'preload font /inter', 'preload font /plex-400', 'preload font /plex-500', 'preload script /frame', 'preload script /today low']);
    const parts = async (address: string, cookie?: string) => (await asked(address, { cookie })).slice(before.length).map((one) => /\/(\S+)/.exec(one)![1]);
    expect(await parts('/')).toEqual(['frame', 'today']);
    expect(await parts('/run/sprint/4', '__Secure-almodeer.session_token=x')).toEqual(['frame', 'sprint']);
    expect(await parts('/run/sprint/next')).toEqual(['frame', 'next']);
    expect(await parts('/nowhere/at/all')).toEqual(['frame']);
    expect(await parts('/today', '')).toEqual(['frame', 'sign-in']);
    // A link opens for anybody, and without the app round it.
    expect((await asked('/r/abc', { cookie: '' })).slice(2)).toEqual(['preload script /paper']);
  });

  it('is sent small, and without what the build has not said where it was never asked', async () => {
    const asked = (encoding: string) => webApp(root).request('/today', { headers: { 'accept-encoding': encoding } });
    for (const [encoding, as, open] of [['gzip, deflate, br', 'br', brotliDecompressSync], ['gzip', 'gzip', gunzipSync]] as const) {
      const answer = await asked(encoding);
      expect([answer.headers.get('content-encoding'), answer.headers.get('vary'), answer.headers.get('content-type')]).toEqual([as, 'Accept-Encoding', 'text/html; charset=UTF-8']);
      expect(open(Buffer.from(await answer.arrayBuffer())).toString()).toBe(await page('/today'));
    }
    const bare = await mkdtemp(path.join(os.tmpdir(), 'bare-'));
    await writeFile(path.join(bare, 'index.html'), PLACE);
    const answer = await (await webApp(bare).request('/today')).text();
    await rm(bare, { recursive: true });
    expect(answer).toContain('<div class="ground"></div>');
    expect(looked(answer, { spoken: 'ar' })).toEqual({ dir: 'rtl', look: 'light', logo: '', ahead: [], first: 0 });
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
