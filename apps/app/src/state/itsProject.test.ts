import { QueryCache, QueryClient, QueryObserver } from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lookFor, lookedFor, type Look } from '../lib/looked';
import { staysRead } from '../lib/reread';
import { asksWhere, stillNamed, told, wayTo, type Way } from './itsProject';

const failed = new TRPCClientError('internal', { result: { error: { message: 'internal', code: -32603, data: { httpStatus: 500 } } } } as never);
/** How long the server takes to answer. */
const TAKES = 200;
const NOW = 1_000_000;
beforeEach(() => void vi.useFakeTimers({ now: NOW }));
afterEach(() => void vi.useRealTimers());

interface Server {
  /** The projects that are shared with them now. */
  shares: string[];
  /** The project of the record, as this person may hear it. */
  says: string | null;
  fails: ('list' | 'where')[];
}
interface Address {
  named?: string;
  record?: string;
}

/** An address opened in the first of the projects that this device kept, with what it was told of the record `age` ago. */
async function opening({ named: name = '', record = '' }: Address, kept: { projects: string[] | null; where?: string | null; age?: number }, now: Partial<Server>, online = true) {
  const server: Server = { shares: kept.projects ?? [], says: null, fails: [], ...now };
  const asked = { list: 0, where: 0 };
  const qc = new QueryClient({ queryCache: new QueryCache({ onError: staysRead }) });
  const before = { updatedAt: NOW - (kept.age ?? 86_400_000) };
  if (kept.projects) qc.setQueryData(['list'], kept.projects.map((id) => ({ id })), before);
  if (kept.where !== undefined) qc.setQueryData(['where'], { projectId: kept.where }, before);
  const from = async <T>(what: 'list' | 'where', give: () => T): Promise<T> => {
    asked[what] += 1;
    await new Promise((done) => setTimeout(done, TAKES));
    if (server.fails.includes(what)) throw failed;
    return give();
  };
  const list = new QueryObserver(qc, { queryKey: ['list'], retry: false, staleTime: 30_000, queryFn: () => from('list', () => server.shares.map((id) => ({ id }))) });
  const whereOf = (enabled: boolean) => ({ queryKey: ['where'], retry: false, staleTime: 0, enabled, queryFn: () => from('where', () => ({ projectId: server.says })) });
  const opened = Date.now();
  let first = record || null;
  const where = new QueryObserver(qc, whereOf(asksWhere(first, online, () => list.getCurrentResult(), opened)));
  let open = kept.projects?.[0] ?? null;
  let look: Look | null = null;
  let done: string | null = null;
  let drawn = false;
  const ways: Way[] = [];
  /** As `InItsProject` puts the two together. The name never leaves the address here, so whatever holds, holds without that. */
  const draw = () => {
    if (!drawn) return;
    const reading = list.getCurrentResult();
    open ??= reading.data?.[0]?.id ?? null;
    const asks = asksWhere(first, online, () => reading, opened);
    const answer = where.getCurrentResult();
    const said = asks ? told(answer, opened) : 'here';
    const named = stillNamed(name || null, done);
    const target = named ?? (first && said === 'here' ? (answer.data?.projectId ?? null) : null);
    const has = reading.data ? reading.data.some((p) => p.id === target) : null;
    look = lookFor(target, has, look);
    const looked = lookedFor(look, has, reading);
    const way = wayTo({ named, target, open, said, looked: looked === 'again' ? 'coming' : looked });
    if (ways.at(-1) !== way) ways.push(way);
    if (looked === 'again') {
      look = { of: target, seen: false, asked: Date.now() };
      void list.refetch();
    }
    if (way === 'page') first = null;
    if (way === 'page' && named !== null) done = named;
    if (way === 'opens' && open !== target) {
      open = target;
      draw();
    }
  };
  const leave = [list.subscribe(draw), where.subscribe(draw)];
  // Both are on their way as the first page is drawn.
  drawn = true;
  draw();
  const after = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  return { server, ways, asked, after, open: () => open, choose: (id: string) => void ((open = id), draw()), again: (what: 'list' | 'where') => void (what === 'list' ? list : where).refetch(), stop: () => leave.forEach((it) => it()) };
}

describe('a link that names its project', () => {
  it('opens there at once where this device knows the project', async () => {
    const it = await opening({ named: 'b' }, { projects: ['a', 'b'] }, {});
    expect([it.ways, it.open()]).toEqual([['opens', 'page'], 'b']);
    it.stop();
  });

  it('is on its page from the start where the project is open already, whether or not the name leaves the address', async () => {
    const it = await opening({ named: 'a' }, { projects: ['a', 'b'] }, {});
    expect([it.ways, it.open()]).toEqual([['page'], 'a']);
    await it.after(TAKES + 10);
    expect([it.ways, it.open()]).toEqual([['page'], 'a']);
    it.stop();
  });

  it('leaves whoever chooses another project there, also while the name is still in the address', async () => {
    for (const [named, before] of [['a', ['page']], ['b', ['opens', 'page']]] as const) {
      const it = await opening({ named }, { projects: ['a', 'b', 'c'] }, {});
      it.choose('c');
      await it.after(TAKES + 10);
      expect([it.ways, it.open()]).toEqual([before, 'c']);
      it.stop();
    }
  });

  it('waits for a list read since the app opened before a project shared since the last visit is said not to be theirs', async () => {
    const it = await opening({ named: 'b' }, { projects: ['a'] }, { shares: ['a', 'b'] });
    expect([it.ways, it.open()]).toEqual([['coming'], 'a']);
    await it.after(TAKES + 10);
    expect([it.ways, it.open()]).toEqual([['coming', 'opens', 'page'], 'b']);
    it.stop();
  });

  it('says so where it isn’t among theirs in that list either', async () => {
    const it = await opening({ named: 'b' }, { projects: ['a'] }, {});
    await it.after(TAKES + 10);
    expect([it.ways, it.open()]).toEqual([['coming', 'notTheirs'], 'a']);
    it.stop();
  });

  it('didn’t load where the list couldn’t be read, kept or not, and opens once somebody tries again', async () => {
    for (const projects of [['a'], null]) {
      const it = await opening({ named: 'b' }, { projects }, { shares: ['a', 'b'], fails: ['list'] });
      await it.after(TAKES + 10);
      expect(it.ways).toEqual(['coming', 'unread']);
      it.server.fails = [];
      it.again('list');
      await it.after(TAKES + 10);
      expect([it.ways, it.open()]).toEqual([['coming', 'unread', 'coming', 'opens', 'page'], 'b']);
      it.stop();
    }
  });
});

describe('an address that names a record alone', () => {
  it('is asked about where this device knows of one project only: the record may be in one that was shared since', async () => {
    const it = await opening({ record: 'r' }, { projects: ['a'] }, { shares: ['a', 'b'], says: 'b' });
    expect(it.ways).toEqual(['coming']);
    await it.after(TAKES + 10);
    expect([it.ways, it.open()]).toEqual([['coming', 'opens', 'page'], 'b']);
    it.stop();
  });

  it('opens in their one project, asked once, whatever is said of it', async () => {
    for (const says of ['a', null]) {
      const it = await opening({ record: 'r' }, { projects: ['a'] }, { says });
      await it.after(TAKES + 10);
      expect([it.ways, it.open(), it.asked]).toEqual([['coming', 'page'], 'a', { list: 1, where: 1 }]);
      it.stop();
    }
  });

  it('opens the page where nothing is said of the record, as for whoever may not read it, and the page says the rest', async () => {
    const it = await opening({ record: 'r' }, { projects: ['a', 'b'] }, { says: null });
    await it.after(TAKES + 10);
    expect([it.ways, it.open()]).toEqual([['coming', 'page'], 'a']);
    it.stop();
  });

  it('asks again where nothing was said a moment ago, and doesn’t wait for ever', async () => {
    const it = await opening({ record: 'r' }, { projects: ['a', 'b'], where: null, age: 5_000 }, { says: 'b' });
    expect(it.ways).toEqual(['coming']);
    await it.after(TAKES + 10);
    expect([it.ways, it.open()]).toEqual([['coming', 'opens', 'page'], 'b']);
    it.stop();
  });

  it('opens at once in the project it was in on another day, also without a line', async () => {
    for (const online of [true, false]) {
      const it = await opening({ record: 'r' }, { projects: ['a', 'b'], where: 'b' }, { says: 'b' }, online);
      expect([it.ways, it.open()]).toEqual([['opens', 'page'], 'b']);
      it.stop();
    }
  });

  it('didn’t load where nobody could say which project it is in, and never opens in the one that stands open', async () => {
    for (const where of [undefined, null]) {
      const it = await opening({ record: 'r' }, { projects: ['a', 'b'], where }, { says: 'b', fails: ['where'] });
      await it.after(TAKES + 10);
      expect([it.ways, it.open()]).toEqual([['coming', 'unread'], 'a']);
      it.server.fails = [];
      it.again('where');
      await it.after(TAKES + 10);
      expect([it.ways, it.open()]).toEqual([['coming', 'unread', 'coming', 'opens', 'page'], 'b']);
      it.stop();
    }
  });

  it('didn’t load either where its project is known and the list that would have it couldn’t be read', async () => {
    const it = await opening({ record: 'r' }, { projects: ['a'] }, { shares: ['a', 'b'], says: 'b', fails: ['list'] });
    await it.after(2 * TAKES + 20);
    expect([it.ways, it.open()]).toEqual([['coming', 'unread'], 'a']);
    it.stop();
  });

  it('without a line opens where it stands: there is nobody to ask', async () => {
    const it = await opening({ record: 'r' }, { projects: ['a', 'b'] }, {}, false);
    expect([it.ways, it.asked.where]).toEqual([['page'], 0]);
    it.stop();
  });
});
