import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MutationObserver, onlineManager, type MutationObserverOptions } from '@tanstack/react-query';
import superjson from 'superjson';
import { acted, ofThisPress, pressIn, spoke, stands, tellLost, type Lost, type PanelNow } from './fromPanel';
import { asksForFile, queryClient } from './query';
import { onSaveUnanswered } from './unanswered';
import { createClient } from './trpc';

const id = '01a2309e-27e8-727b-948b-9670cde03c71';
/** One that names the version it changes, which the server takes once, and one that adds something each time. */
const confirm = () => createClient().registers.confirm.mutate({ table: 'stakeholder', id, version: 3 });
const add = () => createClient().benefits.verdict.mutate({ id, verdict: 'realised', reason: null });

/** The server's answers in turn: kept, refused with a status, or none at all. */
function answers(...with_: (number | 'lost')[]) {
  const sent = vi.fn(async () => {
    const now = with_.shift() ?? 200;
    if (now === 'lost') throw new TypeError('Failed to fetch');
    const said = now === 200 ? { result: { data: superjson.serialize(null) } } : { error: superjson.serialize({ message: 'internal', code: -32600, data: { code: 'REFUSED', httpStatus: now } }) };
    return new Response(JSON.stringify([said]), { status: now, headers: { 'content-type': 'application/json' } });
  });
  vi.stubGlobal('fetch', sent);
  return sent;
}

let lost: Lost[] = [];
let kept: string[] = [];
let stop = () => undefined as void;
const signIn = () => {
  // As the message it is told in does.
  const say = <T,>(all: T[], one: T) => (spoke(), all.push(one));
  stop = tellLost({ lost: (one) => say(lost, one), kept: (about) => say(kept, about) }, () => ({ address: '/run/risks', project: 'p' }));
};
beforeEach(() => {
  [lost, kept] = [[], []];
  signIn();
});
afterEach(() => {
  stop();
  queryClient.clear();
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
});

/** Presses something in a panel, and what a person does before the answer comes. */
async function press(does: () => Promise<unknown>, then: (panel: { shut: () => void }) => void, more: Partial<MutationObserverOptions<unknown, Error, void>> = {}) {
  const panel: PanelNow = { about: '', gone: null };
  const gone = stands(panel, 'Set it aside');
  const save = new MutationObserver(queryClient, { mutationFn: does, meta: { saysWhy: true }, ...more });
  acted();
  const own = new Promise<void>((ended) => pressIn(panel, () => void save.mutate().then(() => ended(), () => ended())));
  then({ shut: () => (acted(), gone()) });
  await own;
  await settled();
}
/** Once nothing is on its way any more, and what became of it has been told. */
const settled = async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await vi.waitFor(() => expect(queryClient.isMutating()).toBe(0));
  await new Promise((resolve) => setTimeout(resolve, 5));
};

describe('a change that fails once its panel was closed', () => {
  it('is told by the panel’s name, and pressing again saves it', async () => {
    const sent = answers(500, 200);
    await press(add, ({ shut }) => shut());
    expect(lost.map(({ about, saved, at }) => [about, saved, at.address])).toEqual([['Set it aside', 'no', '/run/risks']]);
    lost[0]!.again!();
    await settled();
    expect([sent.mock.calls.length, kept, lost.length]).toEqual([2, ['Set it aside'], 1]);
  });

  it('is told also where another failed in the same moment, and that it was saved after all also where something else was said meanwhile', async () => {
    answers(500, 500, 200, 200);
    await Promise.all([press(add, ({ shut }) => shut()), press(add, ({ shut }) => shut())]);
    expect(lost.length).toBe(2);
    for (const { again } of lost) again!();
    spoke();
    await settled();
    expect(kept.length).toBe(2);
  });

  it('is left to the panel while that stands, to the page where the press itself shut it, and to whoever has said it, and nothing is said where nothing was to be saved', async () => {
    answers(500, 500, 500, 500);
    await press(add, () => undefined);
    // Shut by the press: nobody did anything since.
    const panel: PanelNow = { about: '', gone: null };
    const gone = stands(panel, 'Choose');
    const save = new MutationObserver(queryClient, { mutationFn: add, meta: { saysWhy: true } });
    pressIn(panel, () => void save.mutate().catch(() => undefined));
    gone();
    await settled();
    await press(add, ({ shut }) => shut(), { onError: spoke });
    await press(add, ({ shut }) => shut(), { meta: asksForFile });
    expect(lost).toEqual([]);
  });

  it('isn’t said to be unsaved where no answer came, and is sent again only where the server takes it once', async () => {
    answers('lost', 'lost', 409, 404);
    await press(add, ({ shut }) => shut());
    await press(confirm, ({ shut }) => shut());
    await press(confirm, ({ shut }) => shut());
    await press(confirm, ({ shut }) => shut());
    expect(lost.map(({ saved, again }) => [saved, !!again])).toEqual([
      ['unknown', false],
      ['unknown', true],
      ['no', false],
      ['no', false],
    ]);
  });

  it('is still not known to be unsaved where the second press is refused, because the first may have been the change that it met', async () => {
    answers('lost', 409);
    await press(confirm, ({ shut }) => shut());
    lost[0]!.again!();
    await settled();
    expect(lost.map(({ saved, again }) => [saved, !!again])).toEqual([
      ['unknown', true],
      ['unknown', false],
    ]);
  });

  it('is sent again where it never left the device, and not where a part of it was saved already', async () => {
    onlineManager.setOnline(false);
    answers('lost', 200, 500);
    await press(add, ({ shut }) => shut());
    onlineManager.setOnline(true);
    await press(() => add().then(add), ({ shut }) => shut());
    expect(lost.map(({ saved, again }) => [saved, !!again])).toEqual([
      ['no', true],
      ['no', false],
    ]);
  });

  it('is nobody’s once somebody else is signed in, or another organisation is open, and nor is what it would send again', async () => {
    const sent = answers(500, 'lost', 500);
    const told = vi.fn();
    const quiet = onSaveUnanswered(told);
    // Another's change that was refused, and one that was never answered, without words of the page's own for it.
    await press(add, ({ shut }) => (shut(), stop(), signIn()));
    await press(add, ({ shut }) => (shut(), stop(), signIn()), { meta: {} });
    quiet();
    expect([lost, told.mock.calls]).toEqual([[], []]);
    await press(add, ({ shut }) => shut());
    const { again } = lost[0]!;
    stop();
    signIn();
    again!();
    await settled();
    expect([sent.mock.calls.length, lost.length]).toEqual([3, 1]);
  });

  const save = () => new MutationObserver(queryClient, { mutationFn: (does: () => Promise<unknown>) => does(), meta: { saysWhy: true } });
  /** A press that keeps something first, and one change after another then. */
  const inTurn =
    (...each: (() => Promise<unknown>)[]) =>
    async () => {
      const own = ofThisPress();
      await Promise.resolve();
      for (const does of each) await own.sends(() => save().mutate(does));
    };
  const pressAll = async (does: () => Promise<unknown>) => {
    const panel: PanelNow = { about: '', gone: null };
    const gone = stands(panel, 'Mark it as sent');
    acted();
    pressIn(panel, () => void does().catch(() => undefined));
    acted();
    gone();
    await settled();
  };

  it('is also what the press sends after a wait, one change after another', async () => {
    answers(200, 500);
    await pressAll(inTurn(add, add));
    expect(lost.map(({ about, saved, again }) => [about, saved, !!again])).toEqual([['Mark it as sent', 'no', false]]);
  });

  it('is saved once all of it is, and what fails after a part of it is told', async () => {
    answers(500, 200, 200, 500, 200, 500);
    const both = inTurn(add, add);
    await pressAll(both);
    lost[0]!.again!();
    await settled();
    expect([kept, lost.length]).toEqual([['Mark it as sent'], 1]);
    await pressAll(both);
    lost[1]!.again!();
    await settled();
    expect([kept.length, lost.length]).toEqual([1, 3]);
  });

  it('says one thing of changes that a press sends together: that they aren’t saved, where one of them isn’t', async () => {
    const sent = answers(500, 500, 200, 500);
    const together = () => Promise.all([add, add].map((does) => save().mutate(does)));
    await pressAll(together);
    expect(lost.length).toBe(1);
    lost[0]!.again!();
    await settled();
    expect([sent.mock.calls.length, kept, lost.length]).toEqual([4, [], 2]);
  });

  it('is told where a later part fails, also after the first was said to be saved', async () => {
    const sent = answers(500, 200, 500);
    const later = async () => {
      const own = ofThisPress();
      await own.sends(() => save().mutate(add));
      await new Promise((resolve) => setTimeout(resolve, 5));
      await own.sends(() => save().mutate(add));
    };
    await pressAll(later);
    lost[0]!.again!();
    await vi.waitFor(() => expect(sent).toHaveBeenCalledTimes(3));
    await settled();
    expect([kept.length, lost.length]).toEqual([1, 2]);
  });

  it('says so where what it waited for wasn’t kept, and starts again from there', async () => {
    let ready = false;
    const does = inTurn(add);
    const sent = answers(200);
    await pressAll(async () => {
      const own = ofThisPress();
      await Promise.resolve();
      // What is said before that has nothing to do with it.
      spoke();
      return ready ? own.sends(does) : own.stops();
    });
    expect([sent.mock.calls.length, lost.map(({ about, saved }) => [about, saved])]).toEqual([0, [['Mark it as sent', 'no']]]);
    ready = true;
    lost[0]!.again!();
    await settled();
    expect([kept, lost.length]).toEqual([['Mark it as sent'], 1]);
  });

  it('is only what the press itself sent, not what an answer went on to', async () => {
    answers(200, 500);
    const next = new MutationObserver(queryClient, { mutationFn: add, meta: { saysWhy: true } });
    await press(add, ({ shut }) => shut(), { onSuccess: () => void next.mutate().catch(() => undefined) });
    await queryClient.fetchQuery({ queryKey: ['read'], queryFn: () => Promise.reject(new Error('internal')), retry: false }).catch(() => undefined);
    expect([next.getCurrentResult().status, lost, kept]).toEqual(['error', [], []]);
  });
});
