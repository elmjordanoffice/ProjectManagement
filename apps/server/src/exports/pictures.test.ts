import { chromium, type Browser, type Page } from 'playwright-core';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PdfRenderer } from './render';

const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20" viewBox="0 0 40 20"><rect width="40" height="20" fill="#f60"/></svg>';
const PNG = '89504e47';

describe('a picture for a Word or a PowerPoint file', () => {
  const pdf = new PdfRenderer();
  let pages: Page;
  let real: Page['screenshot'];

  beforeAll(async () => {
    const browser = await chromium.launch({ args: ['--no-sandbox'] });
    pages = Object.getPrototypeOf(await browser.newPage()) as Page;
    real = pages.screenshot;
    await browser.close();
  }, 60_000);
  afterEach(() => vi.restoreAllMocks());
  afterAll(() => pdf.stop());

  /** The browser gives up the first so many pictures, as it does on a busy machine. */
  const givesUp = (times: number) => {
    const asked: { page: Page; browser: Browser | null }[] = [];
    vi.spyOn(pages, 'screenshot').mockImplementation(function (this: Page, how) {
      asked.push({ page: this, browser: this.context().browser() });
      return asked.length <= times ? Promise.reject(new Error('Unable to capture screenshot')) : real.call(this, how);
    });
    return asked;
  };

  it('is asked of another page where the browser gives it up, and then of another browser', async () => {
    const asked = givesUp(2);
    expect((await pdf.png(svg, 40, 20)).subarray(0, 4).toString('hex')).toBe(PNG);
    expect(new Set(asked.map((a) => a.page)).size).toBe(3);
    expect(asked[1]!.browser).toBe(asked[0]!.browser);
    expect(asked[2]!.browser).not.toBe(asked[0]!.browser);
    // That one was for this picture alone, and the kept one draws the next.
    expect(asked[2]!.browser!.isConnected()).toBe(false);
    await pdf.png(svg, 40, 20);
    expect(asked[3]!.browser).toBe(asked[0]!.browser);
  }, 60_000);

  it('is an error when no browser can take it, and the next one is still drawn', async () => {
    const asked = givesUp(3);
    await expect(pdf.png(svg, 40, 20)).rejects.toThrow('Unable to capture screenshot');
    expect(asked).toHaveLength(3);
    expect((await pdf.png(svg, 40, 20)).subarray(0, 4).toString('hex')).toBe(PNG);
  }, 60_000);
});
