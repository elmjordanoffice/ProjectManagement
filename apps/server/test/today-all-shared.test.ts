/**
 * What one digest, and one list of matters, reads once (apps/server/src/today/shared.ts; docs/architecture.md
 * section 3.18), on the demo on Wednesday 10 March 2027. Every seeded person's All my projects, and what
 * needs them on each project they hold, is read twice: once with every load made afresh by each route, in a
 * transaction of its own, as before the bench called for sharing, and once with the loads shared, in one
 * reading that asks each question once, and everything handed on frozen, so a route that changed what it was
 * handed would fail. The two reads are the same, line for line. A digest that shares the status's run reads
 * the status that run recorded.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createDb, createPool, DEMO, sql, withReading } from '@almodeer/db';
import type * as Db from '@almodeer/db';
import type { TodayDigest } from '@almodeer/domain';
import type * as Shared from '../src/today/shared';
import { baseEnv } from './helpers';
import { heldBy, PEOPLE, playedToday, type Person, type PlayedToday } from './today-all-setup';

/** Whether loads are shared, how many times each kind of load was made, and how many readings were opened. */
const loads = { sharing: true, made: new Map<string, number>(), readings: 0 };

/** Freezes a value and everything it holds, so any change to it throws. */
function deepFreeze<T>(value: T, seen = new Set<unknown>()): T {
  if (value === null || typeof value !== 'object' || seen.has(value) || ArrayBuffer.isView(value)) return value;
  seen.add(value);
  if (value instanceof Map) {
    for (const [k, v] of value) {
      deepFreeze(k, seen);
      deepFreeze(v, seen);
    }
  }
  if (value instanceof Set) for (const v of value) deepFreeze(v, seen);
  for (const v of Object.values(value)) deepFreeze(v, seen);
  return Object.freeze(value);
}

vi.mock('@almodeer/db', async (original) => {
  const real = await original<typeof Db>();
  return {
    ...real,
    withReading: <T,>(db: Db.Db, ctx: Db.RequestContext, fn: (tx: Db.Tx) => Promise<T>): Promise<T> => {
      loads.readings += 1;
      return real.withReading(db, ctx, (tx) => {
        const execute = async (query: Parameters<Db.Tx['execute']>[0]) => {
          const answer = await tx.execute(query);
          deepFreeze(answer.rows);
          return answer;
        };
        return fn(Object.create(tx, { execute: { value: execute } }) as Db.Tx);
      });
    },
  };
});

vi.mock('../src/today/shared', async (original) => {
  const real = await original<typeof Shared>();
  return {
    ...real,
    sharedLoad: <T,>(as: Shared.ReadAs, key: string, load: () => Promise<T>): Promise<T> => {
      const kind = key.split(':')[0]!;
      const counted = async () => {
        loads.made.set(kind, (loads.made.get(kind) ?? 0) + 1);
        return load();
      };
      if (!loads.sharing) return counted();
      return real.sharedLoad(as, key, async () => deepFreeze(await counted()));
    },
    inOneReading: <T,>(who: Shared.Reader, fn: () => Promise<T>): Promise<T> => (loads.sharing ? real.inOneReading(who, fn) : real.withSharedLoads(who, fn)),
  };
});

let p: PlayedToday;

beforeAll(async () => {
  p = await playedToday();
}, 900_000);

afterAll(async () => {
  await p?.close();
});

const json = (x: unknown) => JSON.stringify(x, (_, v) => (typeof v === 'bigint' ? String(v) : v));

type Matters = Awaited<ReturnType<ReturnType<PlayedToday['api']>['matters']['list']['query']>>;
interface Read {
  digests: TodayDigest[];
  matters: { code: string; myRole: string; list: Matters }[];
}

/** Every person's prepare and digests, and what needs them on each project, read as the app reads them. */
async function readAll(): Promise<Map<Person, Read>> {
  const out = new Map<Person, Read>();
  for (const who of PEOPLE) {
    const held = await heldBy(p, who);
    await p.api(who).today.prepare.mutate({ projectIds: held.map((h) => h.id), language: 'en' });
    const digests = await Promise.all(held.map((h) => p.api(who).today.project.query({ projectId: h.id })));
    const matters: Read['matters'] = [];
    for (const h of held) matters.push({ code: h.code, myRole: h.myRole, list: await p.api(who).matters.list.query({ projectId: h.id }) });
    out.set(who, { digests, matters });
  }
  return out;
}

describe('loads shared within a digest, and within a list of matters', () => {
  it('give every seeded person the same answers as loads made afresh, though everything handed on is frozen', async () => {
    loads.sharing = false;
    await readAll();
    // A second read, with every opening step already run, is the one to compare: nothing in it moves.
    loads.readings = 0;
    const afresh = await readAll();
    expect(loads.readings).toBe(0);
    loads.sharing = true;
    const shared = await readAll();
    expect(loads.readings).toBeGreaterThan(0);
    for (const who of PEOPLE) {
      expect([who, json(shared.get(who)!.digests)]).toEqual([who, json(afresh.get(who)!.digests)]);
      expect([who, shared.get(who)!.matters]).toEqual([who, afresh.get(who)!.matters]);
    }
    // Every role the demo's projects have is among them, and the lists compared are not empty ones.
    const lists = [...shared.values()].flatMap((r) => r.matters);
    expect([...new Set(lists.map((l) => l.myRole))].sort()).toEqual(['client_rep', 'manager', 'co_manager', 'sponsor', 'team', 'vendor_rep'].sort());
    for (const role of ['manager', 'co_manager', 'team', 'sponsor']) expect([role, lists.some((l) => l.myRole === role && l.list.matters.length > 0)]).toEqual([role, true]);
    // Everyone's Today three times over. Cut short, it would go on reading while the next test counts its loads.
  }, 180_000);

  it('are frozen while they are compared: a sort in place, a row added or a changed field throws', async () => {
    const pool = createPool(baseEnv.DATABASE_URL, 1);
    try {
      await withReading(createDb(pool), { userId: DEMO.users.layla.id, orgId: DEMO.org }, async (tx) => {
        const ask = () => tx.execute<{ id: string; made: { by: string } }>(sql`select id, jsonb_build_object('by', name) as made from project order by code`);
        const { rows } = await ask();
        expect(rows.length).toBeGreaterThan(1);
        expect(() => rows.sort((a, b) => b.id.localeCompare(a.id))).toThrow(TypeError);
        expect(() => rows.push(rows[0]!)).toThrow(TypeError);
        expect(() => (rows[0]!.id = 'another')).toThrow(TypeError);
        expect(() => (rows[0]!.made.by = 'another')).toThrow(TypeError);
        // Whoever asks next is handed the very same rows.
        expect((await ask()).rows).toBe(rows);
      });
    } finally {
      await pool.end();
    }
  });

  it('a project manager’s list of matters reads the plan, its commitments, the contract calendar and the status once each', async () => {
    loads.sharing = true;
    loads.made.clear();
    loads.readings = 0;
    await p.api('layla').matters.list.query({ projectId: p.ids.qpp });
    // The status is worked out before the reading opens, as the manager of record, and reads the plan's dates for itself when a duty needs them.
    expect(loads.made.get('commitments')).toBe(1);
    expect(loads.made.get('due')).toBe(1);
    expect(loads.made.get('status')).toBe(1);
    expect(loads.made.get('plan')).toBe(1);
    expect(loads.readings).toBe(1);
  });

  it('read the plan, the contract calendar and the status once for a project manager’s digest, where each route alone reads them several times', async () => {
    const count = async (sharing: boolean) => {
      loads.sharing = sharing;
      loads.made.clear();
      await p.api('layla').today.project.query({ projectId: p.ids.qpp });
      return Object.fromEntries(loads.made);
    };
    const afresh = await count(false);
    const shared = await count(true);
    expect(shared).toEqual({ orgRole: 1, plan: 1, commitments: 1, due: 1, status: 1 });
    expect(afresh.plan).toBeGreaterThan(3);
    expect(afresh.due).toBeGreaterThan(1);
    // The run the digest starts with, the status's own route and the warning's.
    expect(afresh.status).toBe(3);
  });

  it('a digest that shares the status’s run reads the status that run recorded', async () => {
    loads.sharing = true;
    const latest = async () =>
      (await p.owner.query<{ status: string; since: string; at: Date }>('select status, since_on::text as since, computed_at as at from status_snapshot where project_id = $1 order by computed_at desc, id desc limit 1', [p.ids.qpp]))
        .rows[0]!;
    const before = await latest();
    // A change made in the database runs nothing: the digest's own run records the next snapshot.
    await p.owner.query(
      'update plan_task set percent_complete = percent_complete + 1 where id = (select id from plan_task where project_id = $1 and percent_complete between 1 and 98 order by position limit 1)',
      [p.ids.qpp],
    );
    const d = await p.api('layla').today.project.query({ projectId: p.ids.qpp });
    const recorded = await latest();
    expect(recorded.at.getTime()).toBeGreaterThan(before.at.getTime());
    expect([d.status!.status, d.status!.since, d.status!.updated.at]).toEqual([recorded.status, recorded.since, recorded.at.toISOString()]);
    expect(d.warning!.status).toBe(recorded.status);
    // What the project's own status route reads now is the same snapshot.
    const own = await p.api('layla').status.read.query({ projectId: p.ids.qpp });
    expect([own.status, own.since, own.updated.at]).toEqual([d.status!.status, d.status!.since, d.status!.updated.at]);
  });
});
