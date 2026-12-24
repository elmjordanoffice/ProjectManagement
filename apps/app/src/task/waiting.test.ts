import { TRPCClientError } from '@trpc/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { kept } from '../lib/kept';
import { local } from '../lib/local';
import { errorCode, httpStatus } from '../lib/trpc';
import { draftAt, forgetDrafts, writeDraft } from '../drafts/store';
import { NOTHING } from './answering';
import { allWaiting, keepWaiting, refusalOf, sendWaiting, waitingKey, whyOf, wordsBackOf, type Send, type Waiting } from './waiting';

const key = waitingKey('yousef', 'sarab', 'sdd', 'p-yousef');
const atRisk: Waiting = {
  org: 'sarab',
  projectId: 'qpp',
  taskId: 'sdd',
  personId: 'p-yousef',
  task: 'Write the solution design document',
  confidence: 'at_risk',
  expectedOn: null,
  percent: null,
  note: 'The interface specification is late.',
  draftId: null,
  seen: ['c-likely'],
  done: 60,
  at: Date.parse('2027-03-10T09:00:00Z'),
  refused: null,
};
const refusal = (message: string, code: string, status: number) => TRPCClientError.from({ error: { code: -32000, message, data: { code, httpStatus: status } } });
const told = () => ({ recorded: vi.fn(), refused: vi.fn() });
/** The page is loaded again: what was in memory is gone, and what the device keeps isn't. */
const loadedAgain = () => forgetDrafts();

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2027-03-10T17:30:00Z') });
  local.forgetAll();
  forgetDrafts();
});
afterEach(() => void vi.useRealTimers());

describe('an answer given without a connection', () => {
  it('goes to its organisation for the person who gave it, with how long ago that was and the answer they had before them, and is then done with', async () => {
    keepWaiting(key, atRisk);
    loadedAgain();
    const [send, tell] = [vi.fn<Send>(async () => undefined), told()];
    expect(await sendWaiting('yousef', send, tell)).toBe(false);
    expect(send).toHaveBeenCalledExactlyOnceWith(atRisk, { by: 'yousef', ms: 8.5 * 3_600_000, percent: 60, seen: ['c-likely'] });
    expect(tell.recorded).toHaveBeenCalledExactlyOnceWith(atRisk);
    expect(allWaiting('yousef')).toEqual([]);
    await sendWaiting('yousef', send, tell);
    expect(send).toHaveBeenCalledOnce();
  });

  it('is never sent for somebody else on the same device', async () => {
    keepWaiting(key, atRisk);
    const send = vi.fn<Send>(async () => undefined);
    await sendWaiting('layla', send, told());
    expect(send).not.toHaveBeenCalled();
  });

  it('isn’t sent twice at once by one tab, and the oldest goes first', async () => {
    const other = { ...atRisk, taskId: 'm4', at: atRisk.at - 1000 };
    keepWaiting(key, atRisk);
    keepWaiting(waitingKey('yousef', 'sarab', 'm4', 'p-yousef'), other);
    const send = vi.fn<Send>(async () => undefined);
    await Promise.all([sendWaiting('yousef', send, told()), sendWaiting('yousef', send, told())]);
    expect(send.mock.calls.map(([answer]) => answer.taskId).sort()).toEqual(['m4', 'sdd']);
    expect(send.mock.calls[0]![0].taskId).toBe('m4');
  });

  it.each([
    ['no answer comes', new TypeError('Failed to fetch')],
    ['something before the server says it is away', refusal('', 'INTERNAL_SERVER_ERROR', 503)],
    ['the session has run out', refusal('signInRequired', 'UNAUTHORIZED', 401)],
    ['somebody else is signed in by now', refusal('otherAccount', 'FORBIDDEN', 403)],
  ])('keeps waiting when %s', async (_, error) => {
    keepWaiting(key, atRisk);
    const tell = told();
    expect(await sendWaiting('yousef', () => Promise.reject(error), tell)).toBe(true);
    expect(allWaiting('yousef').map(({ answer }) => answer)).toEqual([atRisk]);
    expect(tell.refused).not.toHaveBeenCalled();
  });

  it('says so where the server refuses it, keeps why over a reload, gives the words back, and isn’t sent again by itself', async () => {
    keepWaiting(key, atRisk);
    const [send, tell] = [vi.fn<Send>(() => Promise.reject(refusal('answeredSince', 'CONFLICT', 409))), told()];
    expect(await sendWaiting('yousef', send, tell)).toBe(false);
    expect(tell.refused).toHaveBeenCalledOnce();
    expect(draftAt(whyOf('yousef', atRisk))).toMatchObject({ words: atRisk.note });
    loadedAgain();
    wordsBackOf('yousef');
    expect(draftAt(whyOf('yousef', atRisk))).toMatchObject({ words: atRisk.note });
    const { answer } = allWaiting('yousef')[0]!;
    expect(answer).toMatchObject({ confidence: 'at_risk', note: atRisk.note });
    expect([errorCode(refusalOf(answer)), httpStatus(refusalOf(answer))]).toEqual(['answeredSince', 409]);
    await sendWaiting('yousef', send, tell);
    expect(send).toHaveBeenCalledOnce();
  });

  it('doesn’t put its words over others that are being written', async () => {
    keepWaiting(key, atRisk);
    writeDraft(whyOf('yousef', atRisk), { ...NOTHING, words: 'I have heard from Dana.' });
    await sendWaiting('yousef', () => Promise.reject(refusal('answeredSince', 'CONFLICT', 409)), told());
    expect(draftAt(whyOf('yousef', atRisk))).toMatchObject({ words: 'I have heard from Dana.' });
  });

  it('gives way to what the person did last while it was on its way', async () => {
    const newer = { ...atRisk, confidence: 'sure' as const, note: null, at: Date.now() };
    keepWaiting(key, atRisk);
    const tell = told();
    await sendWaiting('yousef', () => (keepWaiting(key, newer), Promise.reject(refusal('answeredSince', 'CONFLICT', 409))), tell);
    expect(JSON.parse(kept.get(key)!)).toEqual(newer);
    // Taken back meanwhile: nothing of it returns.
    await sendWaiting('yousef', () => (keepWaiting(key, null), Promise.reject(refusal('answeredSince', 'CONFLICT', 409))), tell);
    expect(kept.get(key)).toBeNull();
    expect(tell.refused).not.toHaveBeenCalled();
  });
});
