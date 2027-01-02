import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryObserver, type QueryKey } from '@tanstack/react-query';
import { CatchUp, type Around } from './catchUp';

const QPP = 'project-qpp';
const WGR = 'project-wgr';
const asks = (path: string, input?: object): QueryKey => [path.split('.'), ...(input ? [{ input, type: 'query' }] : [])];

let qc: QueryClient;
let catchUp: CatchUp;
let asked: string[];
let hand = 0;
let seen = true;
let changedHere: number | null = null;
let takes = 0;
const ends: (() => void)[] = [];

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000 });
  [asked, hand, seen, changedHere, takes] = [[], 0, true, null, 0];
  qc = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: false } } });
  const around: Around = { qc, landed: () => Promise.resolve(), hand: () => hand, seen: () => seen, changedHere: () => changedHere, steadily: (read) => read() };
  catchUp = new CatchUp(around);
});
afterEach(() => {
  catchUp.stop();
  ends.splice(0).forEach((end) => end());
  qc.clear();
  vi.useRealTimers();
});

/** A page comes on screen that asks each of these. */
function draw(...keys: QueryKey[]): void {
  for (const queryKey of keys) {
    const name = [queryKey[0]].flat().join('.');
    const queryFn = async () => {
      asked.push(name);
      if (takes) await new Promise((come) => setTimeout(come, takes));
      return { asked: asked.length };
    };
    ends.push(new QueryObserver(qc, { queryKey, queryFn }).subscribe(() => undefined));
  }
}
/** And has its answers. */
async function open(...keys: QueryKey[]): Promise<void> {
  draw(...keys);
  await vi.advanceTimersByTimeAsync(takes);
  asked.length = 0;
}
const after = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms);
  return asked.splice(0);
};

describe('a change elsewhere', () => {
  it('asks again what the page on screen shows of that project, or of all of them, and nothing of another', async () => {
    await open(asks('matters.list', { projectId: QPP }), asks('decisions.get', { projectId: WGR }), asks('today.all'), asks('tasks.activity', { taskId: 'one' }));
    await after(5_000);
    catchUp.hear({ project: QPP });
    expect(await after(1_000)).toEqual(['matters.list', 'today.all', 'tasks.activity']);
    expect(await after(60_000)).toEqual([]);
  });

  it('asks again everything for a change of the organisation’s own, and never who is signed in for a project’s', async () => {
    await open(asks('me.get'), asks('matters.list', { projectId: QPP }));
    await after(5_000);
    catchUp.hear({ project: QPP });
    expect(await after(3_000)).toEqual(['matters.list']);
    catchUp.hear({ project: null });
    expect(await after(3_000)).toEqual(['me.get', 'matters.list']);
  });

  it('leaves what the person is choosing from, one’s own review, links that only last a while, and the conversation that is joined to', async () => {
    await open(asks('search.everything', { projectId: QPP }), asks('privateReview.get', { id: 'one' }), asks('archive.thumbnails', { projectId: QPP }), asks('conversation.page', { projectId: QPP }), ['serverConfig']);
    await after(5_000);
    catchUp.hear({ project: null });
    expect(await after(5_000)).toEqual([]);
  });

  it('marks what isn’t on screen, which is asked again as its page opens, and asks nothing for it until then', async () => {
    const key = asks('decisions.list', { projectId: QPP });
    qc.setQueryData(key, { kept: true });
    catchUp.hear({ project: QPP });
    expect(await after(5_000)).toEqual([]);
    expect(qc.getQueryState(key)?.isInvalidated).toBe(true);
  });

  it('asks nothing twice: an answer that was asked for after the word came is the newest there is', async () => {
    const key = asks('matters.list', { projectId: QPP });
    await open(key);
    await after(5_000);
    catchUp.hear({ project: QPP });
    void qc.refetchQueries({ queryKey: key });
    expect(await after(5_000)).toEqual(['matters.list']);
  });

  it('asks once more for an answer that was on its way for the first time as the word came', async () => {
    takes = 400;
    draw(asks('matters.list', { projectId: QPP }));
    expect(await after(10)).toEqual(['matters.list']);
    catchUp.hear({ project: QPP });
    expect(await after(390)).toEqual([]);
    expect(await after(5_000)).toEqual(['matters.list']);
    expect(await after(60_000)).toEqual([]);
  });
});

describe('it goes gently', () => {
  beforeEach(async () => {
    await open(asks('matters.list', { projectId: QPP }), asks('plans.page', { projectId: QPP }), asks('conversation.marks', { projectId: QPP }));
    await after(5_000);
  });
  const ALL = ['matters.list', 'plans.page', 'conversation.marks'];

  it('reads what changes together once', async () => {
    for (let i = 0; i < 5; i++) catchUp.hear({ project: QPP });
    expect(await after(5_000)).toEqual(ALL);
  });

  it('rests after each reading, the longer the longer it took', async () => {
    takes = 1_000;
    const started: number[] = [];
    const began = Date.now();
    for (let i = 0; i < 60; i++) {
      catchUp.hear({ project: QPP });
      if ((await after(500)).length) started.push(Date.now() - began);
    }
    // One second of reading, four of rest: whoever changes things all the while keeps nobody's page reading all the while.
    expect(started).toEqual([500, 5_500, 10_500, 15_500, 20_500, 25_500]);
  });

  it('rests no longer than ten seconds, however slow the answer was', async () => {
    takes = 9_000;
    catchUp.hear({ project: QPP });
    await after(9_500);
    catchUp.hear({ project: QPP });
    expect(await after(9_000)).toEqual([]);
    expect(await after(1_500)).toEqual(ALL);
  });

  it('waits for a hand that types, scrolls or presses, and not for ever', async () => {
    hand = 300;
    catchUp.hear({ project: QPP });
    expect(await after(3_000)).toEqual([]);
    hand = 0;
    expect(await after(300)).toEqual(ALL);
    await after(5_000);
    hand = 300;
    catchUp.hear({ project: QPP });
    expect(await after(5_000)).toEqual(ALL);
  });

  it('asks nothing while the page is out of sight, and once as it comes back', async () => {
    seen = false;
    for (let i = 0; i < 10; i++) {
      catchUp.hear({ project: QPP });
      expect(await after(10_000)).toEqual([]);
    }
    seen = true;
    catchUp.seen();
    expect(await after(0)).toEqual(ALL);
  });

  it('leaves the person’s own change to the page they made it on, and soon reads what that page didn’t', async () => {
    changedHere = Date.now();
    await after(100);
    // The page knows that its plan is another now, and asks for it before the word comes.
    void qc.refetchQueries({ queryKey: [['plans', 'page']] });
    await after(100);
    catchUp.hear({ project: QPP, mine: true });
    expect(await after(1_000)).toEqual(['matters.list', 'conversation.marks']);
    // What it read itself is read once more, a few seconds later: the word may be of what they did in their other tab.
    expect(await after(1_000)).toEqual([]);
    expect(await after(2_000)).toEqual(['plans.page']);
    // Where nothing was changed in this tab, it is as anybody's.
    await after(5_000);
    changedHere = null;
    catchUp.hear({ project: QPP, mine: true });
    expect(await after(1_000)).toEqual(ALL);
  });

  it('asks nothing for the words that the person is writing until much later, and then once for many', async () => {
    for (let i = 0; i < 10; i++) {
      changedHere = Date.now();
      catchUp.hear({ project: QPP, mine: true, words: true });
      expect(await after(2_000)).toEqual([]);
    }
    expect(await after(10_000)).toEqual(ALL);
  });

  it('reads what somebody is writing at once where it is shown, and the rest later', async () => {
    catchUp.hear({ project: QPP, words: true });
    expect(await after(1_000)).toEqual(['plans.page']);
    expect(await after(30_000)).toEqual(['matters.list', 'conversation.marks']);
  });

  it('reads of a conversation only what is shown of it', async () => {
    catchUp.hear({ project: QPP, talk: true });
    expect(await after(60_000)).toEqual(['conversation.marks']);
  });
});

describe('the line to the server came back', () => {
  it('asks again only what may have changed since it was asked', async () => {
    await open(asks('matters.list', { projectId: QPP }));
    await after(5_000);
    catchUp.hear({ project: null }, 60_000);
    expect(await after(5_000)).toEqual([]);
    catchUp.hear({ project: null }, 3_000);
    expect(await after(5_000)).toEqual(['matters.list']);
  });

  it('asks nothing more while it is asked what they may still open, and everything after', async () => {
    await open(asks('matters.list', { projectId: QPP }));
    await after(5_000);
    catchUp.hear({ project: QPP });
    catchUp.hold(true);
    expect(await after(5_000)).toEqual([]);
    catchUp.hold(false);
    expect(await after(1_000)).toEqual(['matters.list']);
  });
});
