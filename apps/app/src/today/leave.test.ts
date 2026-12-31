import { describe, expect, it } from 'vitest';
import type { Matter } from '@almodeer/domain';
import { dayWords } from '@almodeer/i18n';
import { leaving } from './leave';

const say = dayWords('en', '2027-03-10');
const matter = (of: object): Matter => ({ key: 'm', parts: ['p'], state: 'open', on: null, ...of }) as unknown as Matter;

describe('leaving a matter for now', () => {
  /** What it says, how many days it is put off for (none given is a week), and what stands in its place. */
  async function left(of: Matter) {
    const put: unknown[] = [];
    const leave = leaving(of, { acts: { putOff: async (...by: unknown[]) => (put.push(...by), async () => ({})) } as never, say });
    return leave && { words: leave.words, stands: (await leave.does())?.words, put };
  }

  it('is for the week, and for today alone where tomorrow asks for it again', async () => {
    expect(await left(matter({ kind: 'own' }))).toEqual({ words: 'Not this week', stands: 'Not this week', put: [['p'], undefined] });
    for (const kind of ['standup', 'standup_summary']) expect(await left(matter({ kind: 'sprint', card: { kind } }))).toEqual({ words: 'Not today', stands: 'Not today', put: [['p'], 1] });
    expect(await left(matter({ kind: 'sprint', card: { kind: 'review' } }))).toMatchObject({ words: 'Not this week' });
  });

  it('isn’t offered where there is nothing of it to leave', async () => {
    expect(await left(matter({ kind: 'own', parts: [] }))).toBeNull();
  });
});
