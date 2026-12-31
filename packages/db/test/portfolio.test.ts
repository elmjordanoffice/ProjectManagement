/**
 * The portfolio at the database (migrations 0110 and the join's 0111; docs/closure-and-portfolio.md
 * sections 6.4, 6.6 and 9; gate items 28 and 30): `portfolio_figures` admits only fixed keys of whole
 * numbers, the join's closure keys among them, written only through `app.record_portfolio_figures` by a
 * manager of the project, and read by the organisation's owners, admins and portfolio leads and the
 * project's own managers, no one else; `app.portfolio_benefits` gives the leaders each project's benefits
 * as counts by state, archived projects included, and no one else anything; `app.project_status` gives
 * the leaders the likely finish and still nothing more; an archived project's figures are read-only; and
 * the catalogue's proof that recording the figures and counting the benefits read no private review,
 * people prompt, check-in, stakeholder assessment, reading mark, Ask question, stand-up answer or
 * retrospective note.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PORTFOLIO_FIGURE_KEYS } from '@almodeer/domain';
import pg from 'pg';
import { roleUrl } from '../scripts/env';
import { Conn, DEMO, OTHER, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { OBSERVER, addObserver } from './registers-fixture';
import { TEAM_BENEFIT, insertTeamBenefit } from './benefits-fixture';

let app: Conn;
let owner: Conn;

beforeAll(async () => {
  await prepareTestDatabase();
  const c = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await c.connect();
  await addObserver(c);
  // One confirmed benefit on the demo project, not measured yet, for the counts across the organisation.
  await insertTeamBenefit(c);
  await c.end();
  app = await Conn.open('app');
  owner = await Conn.open('owner');
}, 60_000);

afterAll(async () => {
  await app?.close();
  await owner?.close();
});

const P = DEMO.project;
const ORG = DEMO.org;
const KEY = 'c'.repeat(64);
const FIGURES = { commitmentsOpen: 24, commitmentsDone: 4, commitmentsOverdue: 5, decisionsOpen: 2, budgetSpentMinor: 40_650_000 };

/** Runs one statement in a savepoint and gives its refusal's message, or null when it was allowed. */
async function attempt(q: Query, text: string, params: unknown[] = []): Promise<string | null> {
  await q('savepoint attempt');
  try {
    await q(text, params);
    await q('release savepoint attempt');
    return null;
  } catch (e) {
    await q('rollback to savepoint attempt');
    return (e as Error).message;
  }
}

const record = (q: Query, figures: unknown, opts: { day?: string; key?: string; doneOn?: string | null } = {}) =>
  attempt(q, 'select app.record_portfolio_figures($1, $2::date, $3::jsonb, $4, $5::date)', [P, opts.day ?? '2027-03-10', JSON.stringify(figures), opts.key ?? KEY, opts.doneOn ?? null]);

describe('the figures’ check: fixed keys of whole numbers', () => {
  it('holds the same keys as packages/domain', async () => {
    const keys = (await owner.as(null, null, (q) => q('select app.portfolio_figure_keys() as k')))[0]!.k as string[];
    expect([...keys].sort()).toEqual([...PORTFOLIO_FIGURE_KEYS].sort());
  });

  it('refuses a key outside the set, a string, a negative or fractional number, a nested object, an array, a null, and anything but an object', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      for (const bad of [
        { owner: 1 },
        { risksOpen: '1' },
        { risksOpen: -1 },
        { risksOpen: 1.5 },
        { risksOpen: { byPerson: 1 } },
        { risksOpen: [1] },
        { risksOpen: null },
        { risksOpen: true },
        [1],
        'counts',
        7,
      ]) {
        expect([bad, await record(q, bad)]).toEqual([bad, 'badFigures']);
      }
      expect(await record(q, FIGURES, { key: 'not a fingerprint' })).toBe('badFigures');
      expect(await record(q, FIGURES, { doneOn: '2027-03-11' })).toBe('badFigures');
      expect(await record(q, FIGURES)).toBeNull();
      // Not even the table's owner writes a figure outside the set.
      expect(await attempt(q, "update portfolio_figures set figures = '{\"owner\": 1}' where project_id = $1", [P])).toMatch(/permission denied/);
    });
    await owner.as(null, null, async (q) => {
      expect(
        await attempt(q, "insert into portfolio_figures (id, org_id, project_id, computed_on, figures, evidence_key) values (app.uuidv7(), $1, $2, '2027-03-10', '{\"name\": 1}', $3)", [ORG, P, KEY]),
      ).toMatch(/check constraint/);
    });
  });

  it('keeps one row per project, never a day before the one it holds', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      expect(await record(q, FIGURES)).toBeNull();
      expect(await record(q, { ...FIGURES, risksOpen: 3 }, { day: '2027-03-11', doneOn: '2027-03-01' })).toBeNull();
      expect((await q('select app.record_portfolio_figures($1, $2::date, $3::jsonb, $4, null) as kept', [P, '2027-03-09', JSON.stringify(FIGURES), KEY]))[0]!.kept).toBe(false);
      const rows = await q('select computed_on::text as on, figures, key_done_on::text as done from portfolio_figures where project_id = $1', [P]);
      expect(rows).toEqual([{ on: '2027-03-11', figures: { ...FIGURES, risksOpen: 3 }, done: '2027-03-01' }]);
    });
  });
});

describe('who records and who reads, role by role', () => {
  it('only the project’s managers record; the leaders, the team, the sponsor, guests and observers are refused', async () => {
    for (const who of [U.layla, U.hana]) await app.as(who.id, ORG, async (q) => expect([who.name, await record(q, FIGURES)]).toEqual([who.name, null]));
    for (const who of [U.faris, U.maha, U.noura, U.yousef, U.omar, U.salma, U.rami, U.lina, OBSERVER]) {
      await app.as(who.id, ORG, async (q) => expect([who.name, await record(q, FIGURES)]).toEqual([who.name, 'notAllowed']));
    }
    // The app role writes the table no other way.
    await app.as(U.layla.id, ORG, async (q) => {
      expect(await attempt(q, "insert into portfolio_figures (id, org_id, project_id, computed_on, figures, evidence_key) values (app.uuidv7(), $1, $2, '2027-03-10', '{}', $3)", [ORG, P, KEY])).toMatch(/permission denied/);
      expect(await attempt(q, 'delete from portfolio_figures where project_id = $1', [P])).toMatch(/permission denied/);
    });
  });

  it('the owner, the admin, the portfolio lead and the project’s managers read the row; no one else does', async () => {
    await app.commitAs(U.layla.id, ORG, (q) => record(q, FIGURES));
    try {
      for (const who of [U.faris, U.maha, U.noura, U.layla, U.hana]) {
        await app.as(who.id, ORG, async (q) => {
          expect([who.name, (await q('select figures from portfolio_figures where project_id = $1', [P])).map((r) => r.figures)]).toEqual([who.name, [FIGURES]]);
        });
      }
      for (const who of [U.yousef, U.omar, U.salma, U.rami, U.lina, OBSERVER]) {
        await app.as(who.id, ORG, async (q) => expect([who.name, await q('select * from portfolio_figures')]).toEqual([who.name, []]));
      }
      // Another organisation's people, and anyone pointing the context at the demo from outside it, read nothing of it.
      await app.as(OTHER.pm.id, OTHER.org, async (q) => expect(await q('select * from portfolio_figures where project_id = $1', [P])).toEqual([]));
      await app.as(OTHER.pm.id, ORG, async (q) => expect(await q('select * from portfolio_figures')).toEqual([]));
    } finally {
      await owner.commitAs(null, null, (q) => q('delete from portfolio_figures where project_id = $1', [P]));
    }
  });
});

describe('the join’s closure keys', () => {
  it('admits closure work and the packs sent, answered and accepted, each a whole number', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      expect(await record(q, { ...FIGURES, closureDone: 3, closureTotal: 4, packsSent: 1, packsAnswered: 1, packsAccepted: 1 })).toBeNull();
      expect(await record(q, { closureDone: 'three' })).toBe('badFigures');
      expect(await record(q, { packsSent: -1 })).toBe('badFigures');
      expect(await record(q, { packParty: 1 })).toBe('badFigures');
    });
  });
});

describe('benefits across the organisation, for the leaders (E130; gate item 30)', () => {
  const benefits = (q: Query) => q('select project_id, state, benefits from app.portfolio_benefits()');

  it('gives the owner, the admin and the portfolio lead each project’s benefits counted by state, and no one else anything', async () => {
    for (const who of [U.faris, U.maha, U.noura]) {
      await app.as(who.id, ORG, async (q) => expect([who.name, await benefits(q)]).toEqual([who.name, [{ project_id: P, state: 'not_started', benefits: 1 }]]));
    }
    // The project's own managers read the benefits themselves; the counts are the leaders'. No other role, and no guest, gets a row.
    for (const who of [U.layla, U.hana, U.yousef, U.omar, U.salma, U.rami, U.lina, OBSERVER]) {
      await app.as(who.id, ORG, async (q) => expect([who.name, await benefits(q)]).toEqual([who.name, []]));
    }
  });

  it('counts an archived project’s benefits too, and the count moves as its benefits are measured after archiving', async () => {
    await owner.commitAs(null, null, (q) => q("update project set phase = 'closing' where id = $1", [P]));
    await app.commitAs(U.layla.id, ORG, (q) => q("select app.archive_project($1, 'Closed early for the test.', '{\"items_open\": 2}'::jsonb)", [P]));
    try {
      await app.as(U.noura.id, ORG, async (q) => expect(await benefits(q)).toEqual([{ project_id: P, state: 'not_started', benefits: 1 }]));
      // A verdict recorded on the archived project, by its manager, moves the count (benefit_verdict is exempt from the read-only guard).
      await app.as(U.layla.id, ORG, async (q) => {
        await q("select app.record_benefit_verdict($1, 'stopped', 'No longer reported by the clinics.')", [TEAM_BENEFIT]);
        await q("select set_config('app.user_id', $1, true)", [U.noura.id]);
        expect(await benefits(q)).toEqual([{ project_id: P, state: 'stopped', benefits: 1 }]);
      });
    } finally {
      await app.commitAs(U.layla.id, ORG, (q) => q("select app.restore_project($1, 'Back for the test.', '{}'::uuid[], null)", [P]));
    }
  });

  it('returns counts alone: a project, a state and a number, never a title, value, owner or date', async () => {
    const columns = await owner.as(null, null, (q) =>
      q("select unnest(p.proargnames) as name, unnest(p.proargmodes) as mode from pg_proc p where p.pronamespace = 'app'::regnamespace and p.proname = 'portfolio_benefits'"),
    );
    expect(columns.filter((c) => c.mode === 't').map((c) => c.name)).toEqual(['project_id', 'state', 'benefits']);
  });
});

describe('a project’s identity colour (Phase 5’s screen review; docs/design-system.md section 3.5)', () => {
  it('is kept with the project: each one made takes the colour fewest of its organisation’s projects hold, so the first six never share one', async () => {
    await owner.as(null, null, async (q) => {
      const org = '01a2309f-0000-7000-8000-00000000c010';
      await q("insert into organisation (id, name, kind) values ($1, 'Colours Co', 'company')", [org]);
      const made: number[] = [];
      for (let i = 0; i < 7; i++) {
        const id = (await q("insert into project (id, org_id, name, code) values (app.uuidv7(), $1, $2, $3) returning identity", [org, `Project ${i}`, `PC${'ABCDEFG'[i]}`]))[0]!;
        made.push(id.identity as number);
      }
      expect(made).toEqual([0, 1, 2, 3, 4, 5, 0]);
      // A colour freed by a deletion is the next one taken.
      await q("delete from project where org_id = $1 and code = 'PCD'", [org]);
      expect((await q("insert into project (id, org_id, name, code) values (app.uuidv7(), $1, 'Project 7', 'PCH') returning identity", [org]))[0]!.identity).toBe(3);
      // The demo's projects hold distinct colours.
      const demo = (await q('select identity from project where org_id = $1', [ORG])).map((r) => r.identity as number);
      expect(new Set(demo).size).toBe(demo.length);
    });
  });
});

describe('the status, for the leaders: the likely finish and nothing more (E127)', () => {
  it('gives the owner, admin and portfolio lead the word, since, updated and likely finish; never the reasons, earliest or latest date, rule or note', async () => {
    await owner.commitAs(null, null, async (q) => {
      await q(
        `insert into status_snapshot (id, org_id, project_id, status, since_on, computed_on, likely_on, earliest_on, latest_on, reasons, evidence_key, rule_version)
         values (app.uuidv7(), $1, $2, 'at_risk', '2027-03-08', '2027-03-10', '2027-12-08', '2027-09-26', '2027-12-08',
                 '[{"key": "likely_after_contract", "count": 1, "counting": true, "from": "2027-03-08"}]', repeat('0', 64), 1)`,
        [ORG, P],
      );
    });
    for (const who of [U.faris, U.maha, U.noura]) {
      await app.as(who.id, ORG, async (q) => {
        const row = (await q('select snapshot_id, status, since_on::text as since, likely_on::text as likely, earliest_on, latest_on, reasons, rule_version, note from app.project_status($1)', [P]))[0]!;
        expect([who.name, row]).toEqual([who.name, { snapshot_id: null, status: 'at_risk', since: '2027-03-08', likely: '2027-12-08', earliest_on: null, latest_on: null, reasons: null, rule_version: null, note: null }]);
      });
    }
    // The managers still read it all; a guest reads nothing.
    await app.as(U.layla.id, ORG, async (q) => expect((await q('select earliest_on::text as e from app.project_status($1)', [P]))[0]!.e).toBe('2027-09-26'));
    await app.as(U.salma.id, ORG, async (q) => expect(await q('select * from app.project_status($1)', [P])).toEqual([]));
  });
});

describe('an archived project’s figures are read-only', () => {
  it('refuses recording them once the project is archived', async () => {
    await owner.commitAs(null, null, (q) => q("update project set phase = 'closing' where id = $1", [P]));
    await app.commitAs(U.layla.id, ORG, (q) => q("select app.archive_project($1, 'Closed early for the test.', '{\"items_open\": 2}'::jsonb)", [P]));
    try {
      await app.as(U.layla.id, ORG, async (q) => expect(await record(q, FIGURES)).toBe('projectArchived'));
    } finally {
      await app.commitAs(U.layla.id, ORG, (q) => q("select app.restore_project($1, 'Back for the test.', '{}'::uuid[], null)", [P]));
    }
  });
});

/** What recording and reading the figures must never read (section 9). */
const NEVER = ['private_review', 'people_prompt', 'commitment_checkin', 'stakeholder_assessment', 'last_seen', 'ask_question', 'standup_answer', 'retro_note'];

describe('what the portfolio’s functions read, from the catalogue', () => {
  it('app.record_portfolio_figures, and every function it calls in turn, reads none of the private or personal tables', async () => {
    const sources = new Map<string, string>();
    await owner.as(null, null, async (q) => {
      const queue = ['record_portfolio_figures', 'leads_organisation', 'valid_portfolio_figures', 'portfolio_figure_keys'];
      while (queue.length > 0) {
        const name = queue.shift()!;
        if (sources.has(name)) continue;
        const rows = await q("select p.prosrc as src from pg_proc p where p.pronamespace = 'app'::regnamespace and p.proname = $1", [name]);
        expect([name, rows.length > 0]).toEqual([name, true]);
        const src = rows.map((r) => r.src as string).join('\n');
        sources.set(name, src);
        for (const m of src.matchAll(/app\.(\w+)\s*\(/g)) queue.push(m[1]!);
      }
    });
    // What recording reads in turn: the role checks, the check, the project's organisation and the row it replaces.
    expect([...sources.keys()].sort()).toEqual(
      ['leads_organisation', 'manages_project', 'org_id', 'org_role', 'portfolio_figure_keys', 'project_role', 'record_portfolio_figures', 'user_id', 'uuidv7', 'valid_portfolio_figures'].sort(),
    );
    for (const [name, src] of sources) for (const table of NEVER) expect([name, table, new RegExp(`\\b${table}\\b`).test(src)]).toEqual([name, table, false]);
  });

  it('app.portfolio_benefits, and every function it calls in turn, reads none of the private or personal tables', async () => {
    const sources = new Map<string, string>();
    await owner.as(null, null, async (q) => {
      const queue = ['portfolio_benefits'];
      while (queue.length > 0) {
        const name = queue.shift()!;
        if (sources.has(name)) continue;
        const rows = await q("select p.prosrc as src from pg_proc p where p.pronamespace = 'app'::regnamespace and p.proname = $1", [name]);
        expect([name, rows.length > 0]).toEqual([name, true]);
        const src = rows.map((r) => r.src as string).join('\n');
        sources.set(name, src);
        for (const m of src.matchAll(/app\.(\w+)\s*\(/g)) queue.push(m[1]!);
      }
    });
    // What counting reads in turn: the leaders' check, each project's today, and when each benefit's measuring started,
    // from the day its milestone was done, which is the day it was delivered where it was (0142), a milestone its party has accepted among them (0127);
    // and the end of the period a value is asked for, since a target waits for its value until then (0202).
    expect([...sources.keys()].sort()).toEqual(['benefit_key_milestone', 'benefit_measured_from', 'benefit_period_end', 'benefit_start_day', 'leads_organisation', 'milestone_delivered_day', 'milestone_done_day', 'milestone_met', 'org_id', 'org_role', 'portfolio_benefits', 'project_day', 'user_id'].sort());
    for (const [name, src] of sources) for (const table of NEVER) expect([name, table, new RegExp(`\\b${table}\\b`).test(src)]).toEqual([name, table, false]);
  });

  it('reads the table through a policy that names the leaders and the managers alone', async () => {
    const rows = await owner.as(null, null, (q) => q("select policyname, cmd, qual from pg_policies where tablename = 'portfolio_figures'"));
    expect(rows.map((r) => [r.policyname, r.cmd])).toEqual([['portfolio_figures_select', 'SELECT']]);
    expect(String(rows[0]!.qual)).toMatch(/leads_organisation\(\)/);
    expect(String(rows[0]!.qual)).toMatch(/manages_project\(project_id\)/);
    for (const table of NEVER) expect(String(rows[0]!.qual)).not.toMatch(new RegExp(`\\b${table}\\b`));
  });
});
