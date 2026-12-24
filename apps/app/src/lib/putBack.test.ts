import { QueryClient } from '@tanstack/react-query';
import { expect, it } from 'vitest';
import { en as m } from '@almodeer/i18n';
import { puttingBack, standsAgain } from './putBack';

const soon = () => new Promise((done) => setTimeout(done));

/** What is told as each answer comes, one press after the other, and how often the page was read again for it. */
async function pressed(answers: (Error | null)[], reads: (boolean | Error)[] = []) {
  const told: [string, string, boolean][] = [];
  let read = 0;
  const undo = puttingBack(
    m,
    async () => {
      const answer = answers.shift();
      if (answer) throw answer;
    },
    async () => {
      read += 1;
      const there = reads.shift() ?? false;
      if (there instanceof Error) throw there;
      return there;
    },
    (tone, words, again) => void told.push([tone, words, !!again]),
  );
  for (let left = answers.length; left; left -= 1) {
    undo();
    await soon();
  }
  return { told, read };
}

const UNDONE = ['success', m.plan.undone, false];
const NOT = ['error', m.plan.cannotUndo, false];
const NO_ANSWER = ['error', m.common.saveUnanswered, true];

it('says that it is undone, offers it again where it may go through yet, and says when it no longer can', async () => {
  expect(await pressed([new Error('internal'), new Error('failed to fetch'), new Error('recordsReadOnly'), new Error('notFound'), null])).toEqual({
    told: [['error', m.plan.errors.generic, true], NO_ANSWER, NOT, NOT, UNDONE],
    read: 2,
  });
});

it('reads the page before it says that it can’t be undone: the answer to an Undo that went through may have been lost', async () => {
  expect(await pressed([new Error('failed to fetch'), new Error('notFound')], [true])).toEqual({ told: [NO_ANSWER, UNDONE], read: 1 });
  expect((await pressed([new Error('notFound')], [new Error('failed to fetch')])).told).toEqual([NO_ANSWER]);
});

it('is asked once, however often it is pressed before the answer', async () => {
  let asked = 0;
  const told: string[] = [];
  const undo = puttingBack(m, async () => void (await soon(), (asked += 1)), async () => false, (_, words) => void told.push(words));
  undo();
  undo();
  await soon();
  await soon();
  expect([asked, told]).toEqual([1, [m.plan.undone]]);
});

it('finds the line in what was read again, and doesn’t know where that got no answer', async () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const page = (queryFn: () => Promise<unknown>) => qc.fetchQuery({ queryKey: ['notes', 1], queryFn }).catch(() => undefined);
  let now: unknown = { notes: [{ id: 'b' }] };
  await page(async () => {
    if (now instanceof Error) throw now;
    return now;
  });
  expect(await standsAgain(qc, { queryKey: ['notes'] }, 'a')).toBe(false);
  now = { notes: [{ id: 'a' }, { id: 'b' }] };
  expect(await standsAgain(qc, { queryKey: ['notes'] }, 'a')).toBe(true);
  now = new Error('failed to fetch');
  await expect(standsAgain(qc, { queryKey: ['notes'] }, 'c')).rejects.toThrow('failed to fetch');
  qc.clear();
});
