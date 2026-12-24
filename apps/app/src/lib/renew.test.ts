import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** One tab of a browser: its own store lives on from one page to the next, and everything else begins anew. */
function tab() {
  const stored = new Map<string, string>();
  const store = { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, words: string) => void stored.set(key, words), removeItem: (key: string) => void stored.delete(key) };
  return {
    stored,
    async page(owner: string | null) {
      vi.resetModules();
      let typing: (e: { target: unknown }) => void = () => undefined;
      class Field {
        isConnected = true;
        constructor(public value: string) {}
      }
      const went: string[] = [];
      vi.stubGlobal('sessionStorage', store);
      vi.stubGlobal('HTMLInputElement', Field);
      vi.stubGlobal('HTMLTextAreaElement', Field);
      vi.stubGlobal('document', { addEventListener: (_: string, on: typeof typing) => (typing = on) });
      vi.stubGlobal('window', { location: { reload: () => went.push('here'), assign: (address: string) => went.push(address) } });
      vi.doMock('./owner', () => ({ cacheOwner: () => owner }));
      const { renew, loadAgain, unkept, held, holds } = await import('./renew');
      const drafts = await import('../task/drafts');
      return {
        went,
        renew,
        loadAgain,
        unkept,
        held,
        holds,
        drafts,
        type(words: string) {
          const field = new Field(words);
          typing({ target: field });
          return field;
        },
      };
    },
  };
}

describe('loading the app again', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2027-03-10T09:00:00Z') }));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.doUnmock('./owner');
  });

  it('for a new version happens by itself once, and not again until a while has passed', async () => {
    const browser = tab();
    const first = await browser.page('layla');
    expect(first.renew('/plan?task=1')).toBe(true);
    expect(first.went).toEqual(['/plan?task=1']);
    const second = await browser.page('layla');
    expect(second.renew()).toBe(false);
    expect(second.went).toEqual([]);
    // A person may ask for it.
    second.loadAgain();
    expect(second.went).toEqual(['here']);
    vi.advanceTimersByTime(6 * 60_000);
    const later = await browser.page('layla');
    expect(later.renew()).toBe(true);
  });

  it('is left to the person while a field holds words that are kept nowhere', async () => {
    const page = await tab().page('layla');
    const field = page.type('A risk nobody has written down');
    expect([page.unkept(), page.renew()]).toEqual([true, false]);
    // Also when another, whose words are kept, was typed in after it.
    page.drafts.writeDraft('comment:1', 'Ask Dana first');
    page.type('Ask Dana first');
    expect([page.unkept(), page.renew()]).toEqual([true, false]);
    field.isConnected = false;
    expect([page.unkept(), page.renew()]).toEqual([false, true]);
  });

  it('waits for a change that is on its way', async () => {
    const page = await tab().page('layla');
    let answer: (response: Response) => void = () => undefined;
    vi.stubGlobal('fetch', () => new Promise<Response>((resolve) => (answer = resolve)));
    const { createClient } = await import('./trpc');
    const sent = createClient().me.updateProfile.mutate({ name: 'Layla' });
    await vi.advanceTimersByTimeAsync(1);
    expect(page.renew()).toBe(false);
    answer(new Response(JSON.stringify([{ result: { data: { json: null } } }]), { headers: { 'content-type': 'application/json' } }));
    await sent;
    expect(page.renew()).toBe(true);
  });

  it('waits for a file that is going up, to the end of the answer', async () => {
    const page = await tab().page('layla');
    let answer: (response: Response) => void = () => undefined;
    let stored: (body: { id: string }) => void = () => undefined;
    vi.stubGlobal('fetch', () => new Promise<Response>((resolve) => (answer = resolve)));
    const { sendForm } = await import('./send');
    const sent = sendForm<{ id: string }>('/api/projects/1/documents', new FormData());
    expect(page.renew()).toBe(false);
    answer({ ok: true, json: () => new Promise((resolve) => (stored = resolve)) } as unknown as Response);
    await vi.advanceTimersByTimeAsync(1);
    expect(page.renew()).toBe(false);
    stored({ id: 'd' });
    expect(await sent).toEqual({ ok: true, body: { id: 'd' } });
    expect(page.renew()).toBe(true);
  });

  it('comes after a file that could not be sent', async () => {
    const page = await tab().page('layla');
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
    const { sendForm } = await import('./send');
    await expect(sendForm('/api/projects/1/documents', new FormData())).rejects.toThrow('Failed to fetch');
    expect(page.renew()).toBe(true);
  });

  it('is left to the person while a part of the app holds what was filled in and is kept nowhere', async () => {
    const page = await tab().page('layla');
    let filled = true;
    page.holds(() => filled);
    expect([page.held(), page.renew()]).toEqual([true, false]);
    filled = false;
    expect([page.held(), page.renew()]).toEqual([false, true]);
  });

  it('is left to the person where the browser keeps nothing', async () => {
    const page = await tab().page('layla');
    vi.stubGlobal('sessionStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
    });
    expect(page.renew()).toBe(false);
  });
});

describe('drafts over it', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.doUnmock('./owner');
  });

  it('are the same person’s again, and are in the tab’s store no longer than that takes', async () => {
    const browser = tab();
    const before = await browser.page('layla');
    before.drafts.writeDraft('comment:1', 'Ask Dana first');
    before.type('Ask Dana first');
    expect(before.unkept()).toBe(false);
    expect(before.renew()).toBe(true);
    expect([...browser.stored.values()].join()).toContain('Ask Dana first');
    const after = await browser.page('layla');
    expect([...browser.stored.values()].join()).not.toContain('Ask Dana first');
    expect(after.drafts.isDraft('Ask Dana first')).toBe(false);
    after.drafts.takeDrafts('layla');
    expect(after.drafts.isDraft('Ask Dana first')).toBe(true);
    after.drafts.forgetDrafts();
    expect(after.drafts.isDraft('Ask Dana first')).toBe(false);
  });

  it('keep a message with the files that go with it', async () => {
    const browser = tab();
    const before = await browser.page('layla');
    const message = { text: 'The site plan, as asked', named: [], files: [{ id: 'f1', name: 'Site plan.pdf' }] };
    before.drafts.writeDraft('conversation:p1', message);
    before.type('The site plan, as asked');
    expect(before.unkept()).toBe(false);
    before.loadAgain();
    const after = await browser.page('layla');
    after.drafts.takeDrafts('layla');
    expect(after.drafts.isDraft('The site plan, as asked')).toBe(true);
    expect(after.drafts.holdDrafts('layla')).toBe(true);
    expect([...browser.stored.values()].join()).toContain('Site plan.pdf');
  });

  it('are nobody else’s', async () => {
    const browser = tab();
    const before = await browser.page('layla');
    before.drafts.writeDraft('comment:1', 'Ask Dana first');
    before.loadAgain();
    const after = await browser.page('omar');
    after.drafts.takeDrafts('omar');
    after.drafts.takeDrafts('layla');
    expect(after.drafts.isDraft('Ask Dana first')).toBe(false);
    // Whose they are has to be known, or nothing is loaded again by itself.
    const unknown = await tab().page(null);
    unknown.drafts.writeDraft('comment:1', 'Ask Dana first');
    expect(unknown.renew()).toBe(false);
  });
});
