/**
 * Previews of uploaded files are drawn in a browser of their own (docs/architecture.md section 3.15): as
 * an unprivileged user when the server is root, reaching no file and no network, within a page count, a
 * pixel bound and a time limit, and failing cleanly on bytes that are not a PDF.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { MAX_PREVIEW_PIXELS, PreviewDrawer, PreviewError } from './preview';

/** A small PDF with `pages` pages of `w` by `h` points, each a filled square. pdf.js rebuilds its cross-reference. */
function pdf(pages: number, w = 595, h = 842): Uint8Array {
  const kids = Array.from({ length: pages }, (_, i) => `${3 + i * 2} 0 R`).join(' ');
  const objects = [`1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj`, `2 0 obj << /Type /Pages /Kids [${kids}] /Count ${pages} >> endobj`];
  for (let i = 0; i < pages; i++) {
    const stream = '0 0 1 rg 10 10 100 100 re f';
    objects.push(`${3 + i * 2} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Contents ${4 + i * 2} 0 R >> endobj`);
    objects.push(`${4 + i * 2} 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`);
  }
  return new TextEncoder().encode(`%PDF-1.4\n${objects.join('\n')}\ntrailer << /Root 1 0 R >>\n%%EOF\n`);
}

/** A PNG's width and height, from its header. */
const size = (png: Buffer) => ({ width: png.readUInt32BE(16), height: png.readUInt32BE(20) });

const drawer = new PreviewDrawer();
afterAll(() => undefined);

// Each case starts a browser of its own; under the full suite's load that takes longer than vitest's
// default five seconds, though the drawer's own time limit is what the cases check.
describe('the preview drawer', { timeout: 30_000 }, () => {
  it('draws a PDF’s pages as pictures, in a browser that runs as nobody when the server is root', async () => {
    const drawn = await drawer.pdfPages(pdf(3), 60, 1.6);
    expect(drawn.count).toBe(3);
    expect(drawn.pages.map((p) => p.subarray(1, 4).toString())).toEqual(['PNG', 'PNG', 'PNG']);
    expect(size(drawn.pages[0]!)).toEqual({ width: 952, height: 1347 });
    if (process.getuid?.() === 0) expect(drawer.isolation.uid).toBe(65534);
    else expect(drawer.isolation.uid).toBe(process.getuid?.() ?? null);
  });

  it('reaches no local file and no network from the page', async () => {
    expect(await drawer.reach()).toEqual({ file: false, network: false });
  });

  it('draws a huge page within the pixel bound, and no more pages than asked or than the cap', async () => {
    const big = await drawer.pdfPages(pdf(1, 14400, 14400), 60, 1.6);
    const { width, height } = size(big.pages[0]!);
    expect(width * height).toBeLessThanOrEqual(MAX_PREVIEW_PIXELS);
    expect(width).toBeGreaterThan(1000);
    expect((await drawer.pdfPages(pdf(5), 2, 1)).pages).toHaveLength(2);
    const capped = await new PreviewDrawer({ maxPages: 3 }).pdfPages(pdf(5), 60, 1);
    expect([capped.pages.length, capped.count]).toEqual([3, 5]);
  });

  it('shows the first page of a file whose pages are too much together, and says how many it has', async () => {
    const drawn = await new PreviewDrawer({ maxMb: 0 }).pdfPages(pdf(3), 60, 1);
    expect([drawn.pages.length, drawn.count]).toEqual([1, 3]);
  });

  it('opens no browser for a picture of more dots than a server has room for, however small the file', async () => {
    // The head of a PNG, which says how large it is, of 16,000 dots each way.
    const head = Buffer.alloc(33);
    Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex').copy(head);
    head.writeUInt32BE(16_000, 16);
    head.writeUInt32BE(16_000, 20);
    const never = new PreviewDrawer({ executablePath: '/nowhere' });
    await expect(never.picture(new Uint8Array(head), 'image/png', 320, 240)).rejects.toMatchObject({ code: 'preview.too_large' });
  });

  it('fails cleanly on bytes that are not a PDF, and when it runs out of time', async () => {
    await expect(drawer.pdfPages(new TextEncoder().encode('MZ not a pdf at all'), 60, 1.6)).rejects.toSatisfy((e) => e instanceof PreviewError && e.code === 'preview.unreadable');
    const started = Date.now();
    await expect(new PreviewDrawer({ timeoutMs: 50 }).pdfPages(pdf(40), 60, 1.6)).rejects.toSatisfy((e) => e instanceof PreviewError && e.code === 'preview.timeout');
    expect(Date.now() - started).toBeLessThan(10_000);
  });

  it('reduces a picture with scripts off', async () => {
    const page = (await drawer.pdfPages(pdf(1), 1, 0.8)).pages[0]!;
    const thumb = await drawer.picture(page, 'image/png', 320, 240, 'top');
    expect(size(thumb)).toEqual({ width: 320, height: 240 });
  });
});
