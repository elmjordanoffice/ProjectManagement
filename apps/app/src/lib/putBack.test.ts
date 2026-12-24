import { expect, it } from 'vitest';
import { en as m } from '@almodeer/i18n';
import { puttingBack } from './putBack';

it('says that it is undone, offers it again where it may go through yet, and says when it no longer can', async () => {
  const told: [string, string, boolean][] = [];
  const answers = [new Error('internal'), new Error('failed to fetch'), new Error('recordsReadOnly'), new Error('notFound'), null];
  const undo = puttingBack(
    m,
    async () => {
      const answer = answers.shift();
      if (answer) throw answer;
    },
    (tone, words, again) => void told.push([tone, words, !!again]),
  );
  for (let left = answers.length; left; left -= 1) {
    undo();
    await new Promise((done) => setTimeout(done));
  }
  expect(told).toEqual([
    ['error', m.plan.errors.generic, true],
    ['error', m.common.saveUnanswered, true],
    ['error', m.plan.cannotUndo, false],
    ['error', m.plan.cannotUndo, false],
    ['success', m.plan.undone, false],
  ]);
});
