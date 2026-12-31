import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onlineManager } from '@tanstack/react-query';
import { clearLocalData, keepFor } from '../lib/query';
import { held } from '../lib/renew';
import type { KeptContract } from './kept';
import { letGo, letGoAll, risingOf, send, sendAgain, type Arrived, type Came, type Rising } from './rising';

/** The files of a project being started on their way to the server (docs/delivery-and-agile.md section 4.2). */
const AT = 'org person';
const kept = (...names: string[]) => ({ files: names.map((name) => ({ id: name, name })) }) as unknown as KeptContract;
const file = (key: string, kind: Rising['kind'] = 'contract') => ({ key, kind, file: { name: `${key}.pdf`, size: 1000, uri: '', mimeType: null } });

/** A server that answers when it is told to, for each file by its name. */
function server() {
  const asked: string[] = [];
  const waits = new Map<string, { answer: (a: Arrived) => void; breaks: () => void; part: (p: number) => void; signal: AbortSignal }>();
  const by = (one: Rising, part: (p: number) => void, signal: AbortSignal) =>
    new Promise<Arrived>((answer, no) => {
      asked.push(one.key);
      waits.set(one.key, { answer, breaks: () => no(new TypeError('Failed to fetch')), part, signal });
    });
  const settle = () => new Promise<void>((then) => setTimeout(then));
  return { asked, by, of: (key: string) => waits.get(key)!, answer: async (key: string, a: Arrived) => (waits.get(key)!.answer(a), settle()), breaks: async (key: string) => (waits.get(key)!.breaks(), settle()) };
}
const stands = () => risingOf(AT).map((f) => [f.key, f.kind, f.state]);

let came: Came[];
beforeEach(() => void (came = []));
afterEach(() => {
  letGoAll(AT);
  onlineManager.setOnline(true);
  vi.useRealTimers();
});
const hears = (one: Came) => void came.push(one);

describe('the files of a project being started', () => {
  it('go up with how much has left, are read, and are the server’s once they are there', async () => {
    const to = server();
    send(AT, file('contract'), to.by, hears);
    expect(risingOf(AT)[0]).toMatchObject({ state: 'sending', sent: null });
    to.of('contract').part(0.4);
    expect(risingOf(AT)[0]).toMatchObject({ state: 'sending', sent: 40 });
    to.of('contract').part(1);
    expect(risingOf(AT)[0]).toMatchObject({ state: 'reading' });
    // It would be lost with the page until then.
    expect(held()).toBe(true);
    await to.answer('contract', { kept: kept('contract'), added: true });
    expect([risingOf(AT), came, held()]).toEqual([[], [{ kept: kept('contract'), added: true }], false]);
  });

  it('go one after the other, the contract before its annexes', async () => {
    const to = server();
    for (const one of [file('contract'), file('a', 'annex'), file('b', 'annex')]) send(AT, one, to.by, hears);
    expect(to.asked).toEqual(['contract']);
    expect(stands()).toEqual([['contract', 'contract', 'sending'], ['a', 'annex', 'waiting'], ['b', 'annex', 'waiting']]);
    await to.answer('contract', { kept: kept('contract'), added: true });
    expect(to.asked).toEqual(['contract', 'a']);
    // An annex that can't be read holds nobody up.
    await to.answer('a', { refused: 'scanned' });
    expect(to.asked).toEqual(['contract', 'a', 'b']);
    expect(risingOf(AT)[0]).toMatchObject({ key: 'a', state: 'refused', why: 'scanned' });
  });

  it('wait while the contract can’t be read, and follow the one that is chosen in its place', async () => {
    const to = server();
    for (const one of [file('scan'), file('a', 'annex')]) send(AT, one, to.by, hears);
    await to.answer('scan', { refused: 'scanned' });
    expect(stands()).toEqual([['scan', 'contract', 'refused'], ['a', 'annex', 'waiting']]);
    send(AT, file('word'), to.by, hears, 'scan');
    expect(stands()).toEqual([['word', 'contract', 'sending'], ['a', 'annex', 'waiting']]);
    await to.answer('word', { kept: kept('word'), added: true });
    expect(stands()).toEqual([['a', 'annex', 'sending']]);
  });

  it('have one of them as the contract where that is taken out', async () => {
    const to = server();
    for (const one of [file('contract'), file('a', 'annex'), file('b', 'annex')]) send(AT, one, to.by, hears);
    letGo(AT, 'contract');
    expect(to.of('contract').signal.aborted).toBe(true);
    expect(stands()).toEqual([['a', 'contract', 'sending'], ['b', 'annex', 'waiting']]);
    // What was let go says nothing any more.
    await to.answer('contract', { kept: kept('contract'), added: true });
    expect(came).toEqual([]);
  });

  it('go up again by themselves when the line is back, and after a while where nobody says so', async () => {
    const to = server();
    send(AT, file('contract'), to.by, hears);
    onlineManager.setOnline(false);
    await to.breaks('contract');
    expect(stands()).toEqual([['contract', 'contract', 'lost']]);
    onlineManager.setOnline(true);
    expect(to.asked).toEqual(['contract', 'contract']);
    vi.useFakeTimers();
    to.of('contract').breaks();
    await vi.advanceTimersByTimeAsync(2_900);
    expect(to.asked).toHaveLength(2);
    // It waits longer each time.
    await vi.advanceTimersByTimeAsync(3_200);
    expect(to.asked).toHaveLength(3);
  });

  it('go up again when somebody asks, once the server couldn’t keep one', async () => {
    const to = server();
    send(AT, file('contract'), to.by, hears);
    await to.answer('contract', { failed: true });
    expect(stands()).toEqual([['contract', 'contract', 'failed']]);
    sendAgain('contract');
    expect(to.asked).toHaveLength(2);
    // One that is on its way isn't sent twice.
    sendAgain('contract');
    expect(to.asked).toHaveLength(2);
  });

  it('are let go with whoever signs out', async () => {
    await keepFor('person');
    const to = server();
    send(AT, file('contract'), to.by, hears);
    await clearLocalData({ signedOut: true });
    expect([risingOf(AT), to.of('contract').signal.aborted]).toEqual([[], true]);
  });
});
