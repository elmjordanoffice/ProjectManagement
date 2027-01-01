/**
 * Previews of files people upload (docs/knowledge-and-archive.md section 7; docs/architecture.md
 * section 3.15): a PDF's pages drawn by pdf.js, and a picture reduced, in a browser of their own,
 * never the one that prints exports. Each file gets a new browser, closed when it is drawn, that:
 * - runs as an unprivileged user (nobody) when the server runs as root, and otherwise as the server's
 *   own user, with Chromium's sandbox on where the container allows it (a launch with it that fails is
 *   retried without it, and logged);
 * - is given no environment of the server's, a profile of its own that is removed after, and no
 *   network: every request is refused, the browser is offline and its proxy leads nowhere;
 * - runs scripts without the JIT, so no WebAssembly either: pdf.js and its worker run as plain JS, with
 *   no eval (`isEvalSupported: false`; pdf.js 6 has none) and no WebAssembly decoders (`useWasm: false`);
 * - draws at most MAX_PREVIEW_PAGES pages, each within MAX_PREVIEW_PIXELS, images in the file within
 *   the same bound, and gives up after PREVIEW_TIMEOUT_MS, closing the browser.
 * A file it cannot draw fails with a PreviewError; the file stays stored and downloadable.
 */
import { createRequire } from 'node:module';
import { chmod, chown, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright-core';
import { log } from '../logger';

/** The most pages drawn for a preview; a longer file shows these and is downloaded for the rest. */
export const MAX_PREVIEW_PAGES = 60;
/** The most pixels a page is drawn with: about A4 at 2.4 times; a larger page is drawn smaller. */
export const MAX_PREVIEW_PIXELS = 4_000_000;
/** How long one file may take to draw, from launching the browser to its last page. */
export const PREVIEW_TIMEOUT_MS = 60_000;
/** The user a browser started by root runs as. */
const NOBODY = 65534;
const SETPRIV = ['/usr/bin/setpriv', '/bin/setpriv'].find((p) => existsSync(p)) ?? null;

export type PreviewFailure = 'preview.timeout' | 'preview.unreadable';
export class PreviewError extends Error {
  constructor(readonly code: PreviewFailure) {
    super(code);
    this.name = 'PreviewError';
  }
}

export interface PreviewOptions {
  executablePath?: string;
  timeoutMs?: number;
  maxPages?: number;
  maxPixels?: number;
}

/** How the last browser ran, for the tests and the log. */
export interface Isolation {
  uid: number | null;
  sandbox: boolean;
}

/** pdf.js for the page: beside the bundle, where scripts/build.ts puts it, for an image holds no workspace packages to find it by; else in the package that reads PDFs. */
function pdfjsSource(file: 'pdf.min.mjs' | 'pdf.worker.min.mjs'): string {
  const beside = new URL(`./${file}`, import.meta.url);
  if (existsSync(beside)) return readFileSync(beside, 'utf8');
  const documents = createRequire(import.meta.url).resolve('@almodeer/documents');
  return readFileSync(createRequire(documents).resolve(`pdfjs-dist/build/${file}`), 'utf8');
}

/** Run in the page: pdf.js with no eval and no WebAssembly, each page drawn within the pixel bound. */
const DRAW_PDF_PAGES = `async ({ lib, worker, data, max, scale, maxPixels }) => {
  const url = (source) => URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  const pdfjs = await import(url(lib));
  pdfjs.GlobalWorkerOptions.workerSrc = url(worker);
  const raw = atob(data);
  const buffer = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) buffer[i] = raw.charCodeAt(i);
  const doc = await pdfjs.getDocument({
    data: buffer, isEvalSupported: false, useWasm: false, enableXfa: false, useSystemFonts: false,
    maxImageSize: maxPixels, canvasMaxAreaInBytes: maxPixels * 4,
  }).promise;
  const pages = [];
  for (let n = 1; n <= Math.min(doc.numPages, max); n++) {
    const page = await doc.getPage(n);
    const unit = page.getViewport({ scale: 1 });
    const fit = Math.sqrt(maxPixels / Math.max(1, unit.width * unit.height));
    const viewport = page.getViewport({ scale: Math.min(scale, fit) });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.min(Math.floor(viewport.width), Math.floor(maxPixels / Math.max(1, Math.floor(viewport.height)))));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: context, viewport }).promise;
    pages.push(canvas.toDataURL('image/png').split(',')[1]);
    page.cleanup();
  }
  return { pages, count: doc.numPages };
}`;

/** Set once Chromium's sandbox has failed to start here (user namespaces blocked by the host). */
let sandboxUnavailable = false;
let wrapperDir: Promise<string> | null = null;
/** A launcher, kept where only root reaches it, that starts Chromium as nobody. */
function rootWrapper(): Promise<string> {
  wrapperDir ??= (async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'almodeer-preview-launcher-'));
    const file = path.join(dir, 'chromium');
    await writeFile(file, `#!/bin/sh\nexec ${SETPRIV} --reuid=${NOBODY} --regid=${NOBODY} --clear-groups --no-new-privs -- "$ALMODEER_PREVIEW_CHROME" "$@"\n`, { mode: 0o700 });
    await chmod(file, 0o700);
    return file;
  })();
  return wrapperDir;
}

export class PreviewDrawer {
  private last: Isolation = { uid: null, sandbox: false };

  constructor(private readonly options: PreviewOptions = {}) {}

  get isolation(): Isolation {
    return this.last;
  }

  /** Up to `max` pages of a PDF at `scale`, each within the pixel bound, and its page count. */
  async pdfPages(bytes: Uint8Array, max: number, scale: number): Promise<{ pages: Buffer[]; count: number }> {
    const maxPixels = this.options.maxPixels ?? MAX_PREVIEW_PIXELS;
    const pages = Math.max(0, Math.min(max, this.options.maxPages ?? MAX_PREVIEW_PAGES));
    return this.inBrowser(true, async (page) => {
      const args = JSON.stringify({ lib: pdfjsSource('pdf.min.mjs'), worker: pdfjsSource('pdf.worker.min.mjs'), data: Buffer.from(bytes).toString('base64'), max: pages, scale, maxPixels });
      const drawn = (await page.evaluate(`(${DRAW_PDF_PAGES})(${args})`).catch(() => {
        throw new PreviewError('preview.unreadable');
      })) as { pages: string[]; count: number };
      return { pages: drawn.pages.map((p) => Buffer.from(p, 'base64')), count: drawn.count };
    });
  }

  /** A picture reduced to fill `width` by `height`, as a PNG on white: a page from its top, a photo from its middle. Scripts stay off. One the browser cannot read is refused, never drawn as its broken-picture sign. */
  async picture(bytes: Uint8Array, type: 'image/png' | 'image/jpeg', width: number, height: number, from: 'top' | 'center' = 'center'): Promise<Buffer> {
    return this.inBrowser(false, async (page) => {
      await page.setViewportSize({ width, height });
      const src = `data:${type};base64,${Buffer.from(bytes).toString('base64')}`;
      await page.setContent(
        `<!doctype html><html><head><style>html,body{margin:0;width:${width}px;height:${height}px;background:#fff;overflow:hidden}img{width:100%;height:100%;object-fit:cover;object-position:${from} center;display:block}</style></head><body><img src="${src}" alt=""></body></html>`,
        { waitUntil: 'load' },
      );
      if ((await page.evaluate('document.images[0].naturalWidth')) === 0) throw new PreviewError('preview.unreadable');
      return page.screenshot({ type: 'png', clip: { x: 0, y: 0, width, height } });
    });
  }

  /** What a page in this browser reaches: a local file and the network, for the tests. */
  async reach(): Promise<{ file: boolean; network: boolean }> {
    return this.inBrowser(true, async (page) => {
      const tries = (url: string) => page.evaluate(`fetch(${JSON.stringify(url)}).then(() => true, () => false)`) as Promise<boolean>;
      return { file: await tries('file:///etc/hostname'), network: await tries('http://127.0.0.1:9/') };
    });
  }

  private async launch(profile: string, js: boolean): Promise<BrowserContext> {
    // Playwright starts the browser it holds, which in the image is Chromium's headless shell alone. Only a launcher has to be told a path.
    const given = this.options.executablePath;
    const root = process.getuid?.() === 0;
    const asNobody = root && SETPRIV !== null;
    if (asNobody) await chown(profile, NOBODY, NOBODY);
    const base = {
      executablePath: asNobody ? await rootWrapper() : given,
      // Nothing of the server's environment: its secrets stay out of the browser.
      env: { HOME: profile, TMPDIR: profile, ALMODEER_PREVIEW_CHROME: given ?? chromium.executablePath(), PATH: '/usr/bin:/bin' },
      offline: true,
      javaScriptEnabled: js,
      acceptDownloads: false,
      timeout: 30_000,
      args: ['--js-flags=--jitless', '--proxy-server=socks5://127.0.0.1:9', '--proxy-bypass-list=<-loopback>', '--disable-gpu', '--disable-file-system', '--disable-extensions'],
    };
    // Root cannot keep Chromium's sandbox; nobody, or the server's own user, can where the kernel allows it.
    // Once it has failed to start, this process stops trying, so a file is not launched twice each time.
    if ((!root || asNobody) && !sandboxUnavailable) {
      try {
        const context = await chromium.launchPersistentContext(profile, { ...base, chromiumSandbox: true });
        this.last = { uid: uidOf(profile), sandbox: true };
        return context;
      } catch {
        sandboxUnavailable = true;
        log('warn', 'preview.no_sandbox', {});
      }
    }
    const context = await chromium.launchPersistentContext(profile, { ...base, chromiumSandbox: false });
    this.last = { uid: uidOf(profile), sandbox: false };
    return context;
  }

  private async inBrowser<T>(js: boolean, draw: (page: Page) => Promise<T>): Promise<T> {
    const profile = await mkdtemp(path.join(os.tmpdir(), 'almodeer-preview-'));
    let context: BrowserContext | null = null;
    let over = false;
    let timer: NodeJS.Timeout | undefined;
    const run = (async () => {
      context = await this.launch(profile, js);
      if (over) throw new PreviewError('preview.timeout');
      const page = context.pages()[0] ?? (await context.newPage());
      await page.route('**/*', (route) => route.abort());
      return draw(page);
    })();
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new PreviewError('preview.timeout')), this.options.timeoutMs ?? PREVIEW_TIMEOUT_MS);
      });
      return await Promise.race([run, timeout]);
    } finally {
      over = true;
      clearTimeout(timer);
      // Closing the browser stops a drawing that ran out of time; one still starting is closed once it has.
      await (context as BrowserContext | null)?.close().catch(() => undefined);
      await run.catch(() => undefined);
      await (context as BrowserContext | null)?.close().catch(() => undefined);
      await rm(profile, { recursive: true, force: true, maxRetries: 5 });
    }
  }
}

/** The user id the browser runs as, found in /proc by its profile, where there is a /proc. */
function uidOf(profile: string): number | null {
  try {
    for (const pid of readdirSync('/proc').filter((d) => /^\d+$/.test(d))) {
      let cmdline = '';
      try {
        cmdline = readFileSync(`/proc/${pid}/cmdline`, 'utf8');
      } catch {
        continue;
      }
      if (!cmdline.includes(`--user-data-dir=${profile}`) || cmdline.includes('--type=')) continue;
      const m = /Uid:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'));
      if (m) return Number(m[1]);
    }
  } catch {
    // No /proc here.
  }
  return null;
}
