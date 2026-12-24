import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { copied } from './copied.web';

/** What is on the clipboard, and what the browser was asked, in order. */
let held: string | null;
let asked: string[];

const refused = () => Promise.reject(Object.assign(new Error('The request is not allowed'), { name: 'NotAllowedError' }));

class Item {
  constructor(readonly of: Record<string, Promise<Blob>>) {}
}

/** A browser that lets a page copy only during a press, or by the old way, or not at all. */
function browser({ writes, text, old }: { writes?: boolean; text?: boolean; old?: boolean }) {
  const pressed = { now: true };
  const field = { value: '', style: {}, setAttribute: () => undefined, select: () => undefined, remove: () => undefined };
  vi.stubGlobal('HTMLElement', class {});
  vi.stubGlobal('document', {
    activeElement: null,
    body: { append: () => undefined },
    createElement: () => field,
    execCommand: () => {
      asked.push('old');
      if (old) held = field.value;
      return !!old;
    },
  });
  if (writes !== undefined) vi.stubGlobal('ClipboardItem', Item);
  vi.stubGlobal('navigator', {
    clipboard: {
      writeText: (words: string) => {
        asked.push('text');
        if (!text || !pressed.now) return refused();
        held = words;
        return Promise.resolve();
      },
      ...(writes === undefined
        ? {}
        : {
            write: async ([item]: [Item]) => {
              asked.push('write');
              if (!writes || !pressed.now) return refused();
              held = await (await item.of['text/plain']!).text();
            },
          }),
    },
  });
  return pressed;
}

beforeEach(() => {
  held = null;
  asked = [];
});
afterEach(() => vi.unstubAllGlobals());

describe('copied', () => {
  it('copies words that are known, in the press', async () => {
    browser({ text: true });
    const done = copied('a link');
    expect(asked).toEqual(['text']);
    expect(await done).toBe(true);
    expect(held).toBe('a link');
  });

  it('promises words from the server in the press itself, and copies them once they come', async () => {
    const press = browser({ writes: true, text: true });
    let come = (_: string) => undefined as void;
    const done = copied(new Promise<string>((resolve) => (come = resolve)));
    expect(asked).toEqual(['write']);
    press.now = false;
    come('a link');
    expect(await done).toBe(true);
    expect(held).toBe('a link');
    expect(asked).toEqual(['write']);
  });

  it('goes the old way where the browser has no other, and gives its real answer', async () => {
    browser({ old: true });
    expect(await copied(Promise.resolve('a link'))).toBe(true);
    expect(held).toBe('a link');
    expect(asked).toEqual(['text', 'old']);
  });

  it('says that nothing was copied where the browser refuses every way', async () => {
    browser({ writes: false });
    expect(await copied('a link')).toBe(false);
    expect(await copied(Promise.resolve('a link'))).toBe(false);
    expect(asked).toEqual(['text', 'old', 'write', 'text', 'old']);
    expect(held).toBeNull();
  });

  it('fails as the server did where the words never come, and copies nothing', async () => {
    browser({ writes: true, text: true, old: true });
    await expect(copied(Promise.reject(new Error('no such report')))).rejects.toThrow('no such report');
    expect(asked).toEqual(['write']);
    expect(held).toBeNull();
  });
});
