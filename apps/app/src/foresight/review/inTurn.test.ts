import { describe, expect, it } from 'vitest';
import { inTurn } from './inTurn';

interface Kept {
  words: string;
  habit: string;
}

/** A page and a server that hold the same review, and the answers the server gives in turn. */
function review(...answers: ('kept' | 'refused')[]) {
  const page: Kept = { words: 'kept words', habit: 'kept habit' };
  const server: Kept = { ...page };
  const send = inTurn<Kept, null>({
    now: () => ({ ...page }),
    put: (values) => void Object.assign(page, values),
    save: async (all) => {
      await Promise.resolve();
      if (answers.shift() === 'refused') throw new Error('refused');
      Object.assign(server, all);
    },
  });
  return { page, server, send: (change: Partial<Kept>) => send(change, null).catch(() => 'refused') };
}

describe('what a person keeps on their review', () => {
  it('is on the page at once, and goes back when it is refused', async () => {
    const { page, server, send } = review('refused');
    const sent = send({ words: 'one' });
    expect(page.words).toBe('one');
    await sent;
    expect([page, server]).toEqual([{ words: 'kept words', habit: 'kept habit' }, { words: 'kept words', habit: 'kept habit' }]);
  });

  it('leaves what was written since where an earlier one is refused, and never sends the refused one after it', async () => {
    const { page, server, send } = review('refused', 'kept', 'kept');
    const first = send({ words: 'one' });
    await Promise.all([first, send({ words: 'two' })]);
    expect(page.words).toBe('two');
    await send({ habit: 'another habit' });
    expect([page, server]).toEqual([{ words: 'two', habit: 'another habit' }, { words: 'two', habit: 'another habit' }]);
  });

  it('goes back to what the server has where both are refused, or only the last', async () => {
    const both = review('refused', 'refused');
    await Promise.all([both.send({ words: 'one' }), both.send({ words: 'two' })]);
    expect(both.page.words).toBe('kept words');
    const last = review('kept', 'refused');
    await Promise.all([last.send({ words: 'one' }), last.send({ words: 'two' })]);
    expect([last.page.words, last.server.words]).toEqual(['one', 'one']);
  });
});
