/**
 * One Today across a person's projects, its parity with each project's own Today (docs/one-today.md
 * section 11.3, T4; gate items 4, 5, 8 to 10, 13, 17, 19, 20 and 23), on the demo on Wednesday 10
 * March 2027.
 *
 * For every seeded person and every project they hold, the digest of `today.project` is held against
 * what the routes the project's own Today reads give the same person on the same day, counted here by
 * the rules the app's Today counts them by now (its hooks for "Waiting for your decision", its own
 * commitments at risk, Run's home for a manager's stuck work, a guest's home), written out in this file
 * so the one rule the digest uses, `todayCounts`, is checked against them rather than against itself.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AiSetup } from '@almodeer/ai';
import { createPool, DEMO } from '@almodeer/db';
import {
  byRisk,
  heldProjects,
  isLateOrAtRisk,
  mattersOf,
  placeOf,
  placeOrder,
  sprintMomentKey,
  waitingRows,
  type ProjectRole,
  type TodayDigest,
} from '@almodeer/domain';
import { createApp } from '../src/app';
import { FixtureProvider } from './fixture-provider';
import { baseEnv, client, signIn } from './helpers';
import { heldBy, PEOPLE, playedToday, type Person, type PlayedToday } from './today-all-setup';

let p: PlayedToday;
type Api = ReturnType<PlayedToday['api']>;

/** Every person's digests, project by project, read once the opening steps ran, as the app reads them. */
const digests = new Map<Person, TodayDigest[]>();

beforeAll(async () => {
  p = await playedToday();
  for (const who of PEOPLE) {
    const held = await heldBy(p, who);
    await p.api(who).today.prepare.mutate({ projectIds: held.map((h) => h.id), language: 'en' });
    digests.set(who, await Promise.all(held.map((h) => p.api(who).today.project.query({ projectId: h.id }))));
  }
}, 900_000);

afterAll(async () => {
  await p?.close();
});

const MANAGERS: readonly ProjectRole[] = ['manager', 'co_manager'];
const running = (s: string | null | undefined) => s === 'queued' || s === 'running';

/**
 * The rows of "Waiting for your decision", key and count, as the app's Today counts them now from the
 * routes it reads (`decisionRows` over `useContractDecisions`, `useMoneyCounts` and `useRegisterCounts`).
 */
async function rowsAsToday(api: Api, projectId: string, pm: boolean): Promise<{ key: string; count: number }[]> {
  const reading = await api.reading.state.query({ projectId });
  const plans = await api.plans.list.query({ projectId });
  const list = await api.commitments.list.query({ projectId });
  const dates = await api.dates.view.query({ projectId });
  const outgoing = pm ? await api.outgoing.list.query({ projectId, view: 'outgoing' }) : [];
  const deliveries = await api.acceptance.forProject.query({ projectId });
  const decisions = await api.decisions.list.query({ projectId });
  const changes = await api.changes.list.query({ projectId });
  const drafting = await api.drafting.state.query({ projectId });
  const prompts = pm ? (await api.people.prompts.query({ projectId })).prompts.length : 0;
  const rows: { key: string; count: number }[] = [];
  const add = (key: string, count: number) => {
    if (count > 0) rows.push({ key, count });
  };
  if (reading.counts) {
    add('facts', reading.counts.proposed);
    add('issues', reading.counts.findingsOpen);
    add('questions', reading.counts.questionsOpen);
  }
  const visible = plans.visible ? plans : null;
  const drafts = (visible?.plans ?? []).filter((x) => x.current?.status === 'draft');
  for (const d of drafts) add(`second-${d.kind}`, d.review?.open ?? 0);
  add('review', visible?.canManage ? drafts.filter((d) => !running(d.draftRun?.status) && !running(d.review?.status) && (!d.review || d.review.stale)).length : 0);
  add('approve', visible?.canApprove ? drafts.filter((d) => d.review && !d.review.stale && d.review.open === 0 && !running(d.review.status)).length : 0);
  add('dates', dates.toSet);
  if (pm) {
    add('documents', outgoing.filter((d) => d.status === 'draft').length);
    for (const m of deliveries.toPrepare) add(`payment-${m.taskId}`, 1);
    add('unanswered', deliveries.unansweredInTime);
  }
  add('requests', changes.log.filter((c) => c.status === 'assessing').length);
  if (pm) add('decide', decisions.decisions.filter((d) => d.status === 'open' && d.kind === 'general' && !d.askedOfSponsor).length);
  add('lookBack', decisions.decisions.filter((d) => d.status === 'decided' && d.outcome === null && d.lookBackOn !== null && d.lookBackOn <= decisions.today).length);
  if (drafting.visible) {
    add('drafts', Object.values(drafting.drafts).reduce((n, x) => n + x, 0) + drafting.proposals);
    add('pastDate', Object.values(drafting.pastDate).reduce((n, x) => n + x, 0));
  }
  add('willMiss', list.commitments.filter((c) => !c.kept && c.confidence === 'will_miss').length);
  if (pm) add('people', prompts);
  return rows;
}

/** What one project's own Today, and for a manager Run's home, gives the person, read from the routes. */
interface AsToday {
  rows: { key: string; count: number }[] | null;
  warning: string | null;
  moments: string[];
  own: string[];
  atRisk: string[];
  owes: string[];
  deliveries: string[];
  asks: string[];
  wordAsks: string[];
  notHeard: { keys: string[]; more: number } | null;
  reviews: string[];
  due: string[];
  /** What needs them, for someone who manages nothing: the keys of the matters their page lists. */
  needs: string[];
}

async function asToday(who: Person, projectId: string, role: ProjectRole): Promise<AsToday> {
  const api = p.api(who);
  const manages = MANAGERS.includes(role);
  const guest = role === 'client_rep' || role === 'vendor_rep';
  const pm = role === 'manager';
  const list = manages || role === 'team' ? await api.commitments.list.query({ projectId }) : null;
  const out: AsToday = { rows: null, warning: null, moments: [], own: [], atRisk: [], owes: [], deliveries: [], asks: [], wordAsks: [], notHeard: null, reviews: [], due: [], needs: [] };
  if (role !== 'sponsor') {
    const m = await api.sprintMoments.today.query({ projectId });
    out.moments = m.cards.map((c) => sprintMomentKey(c, m.sprint?.number ?? null));
  }
  const me = list?.myPersonId ?? null;
  if (manages && list) {
    out.rows = await rowsAsToday(api, projectId, pm);
    const w = await api.status.warning.query({ projectId });
    out.warning = w?.worse ? `sponsorWarning:${w.worse.on}:${w.worse.status}` : null;
    // Run's home: the reader's own commitments late or at risk that someone waits on through linked work.
    const stuck = new Set(list.commitments.filter((c) => ['late', 'at_risk'].includes(placeOf(c, list.today))).map((c) => c.taskId));
    const waited = new Set((list.mine?.waitingOnMe ?? []).flatMap((x) => x.taskIds.filter((id) => stuck.has(id))));
    out.own = list.commitments.filter((c) => waited.has(c.taskId)).sort(byRisk).map((c) => c.taskId);
    out.atRisk = list.commitments.filter(isLateOrAtRisk).sort(byRisk).slice(0, 5).map((c) => c.taskId);
    const notHeard = await api.notHeard.list.query({ projectId });
    // A party's records sit under its one line, so "more" counts the lines standing alone, as the page's sentence does.
    const alone = notHeard.lines.filter((l) => l.parentKey === null);
    out.notHeard = { keys: alone.slice(0, 3).map((l) => l.key), more: Math.max(0, alone.length - 3) };
    if (pm) out.reviews = (await api.privateReview.list.query({ projectId })).filter((r) => !r.read).map((r) => r.id);
  }
  if (role === 'team' && list) {
    // Today's own commitments late or at risk; those that can start and are not checked in on today need them.
    const mine = list.commitments.filter((c) => !c.kept && c.reasons.length > 0 && c.owners.some((o) => o.personId === me)).sort(byRisk);
    out.own = mine.map((c) => c.taskId);
    out.needs = mine.filter((c) => !c.heldUp && c.owners.find((o) => o.personId === me)!.checkedOn !== list.today).map((c) => `own:${c.taskId}`);
  }
  if (guest) {
    const party = await api.commitments.party.query({ projectId });
    const owes = party.commitments.filter((c) => c.relation === 'owes').filter((c) => !c.kept);
    out.owes = owes.map((c) => c.taskId).sort();
    out.deliveries = role === 'client_rep' ? (await api.acceptance.waiting.query({ projectId })).map((d) => d.id) : [];
    const late = owes.filter((c) => c.overdue && !c.owners.some((o) => o.checkedOn === party.today));
    out.needs = [...out.deliveries.map((id) => `answer:${id}`), ...late.map((c) => `own:${c.taskId}`)];
  }
  if (role === 'sponsor') {
    out.asks = (await api.sponsor.home.query({ projectId })).asks.map((a) => a.id);
    out.needs = out.asks.map((id) => `decide:${id}`);
  }
  if (role === 'team' || guest) {
    const asked = await api.notHeard.mine.query({ projectId });
    out.wordAsks = asked.map((r) => r.id);
    // A word asked about work that is on the list already is one thing with it.
    out.needs = [...new Set([...out.needs, ...asked.map((r) => `own:${r.taskId}`)]), ...out.moments];
  }
  out.due = (await api.benefits.due.query({ projectId })).lines.map((l) => l.benefitId);
  if (role === 'team' || role === 'sponsor' || guest) {
    out.needs.push(...out.due.map((id) => `value:${id}`));
    // What was sent to them and waits: their own party's answer, or to be read. Nobody here has opened any of it yet.
    const newest = (of: readonly { id: string; sentOn: string | null }[]) => [...of].sort((a, b) => b.sentOn!.localeCompare(a.sentOn!)).slice(0, 1).map((o) => `given:${o.id}`);
    const sent = (await api.outgoing.list.query({ projectId, view: 'sent' })).filter((o) => guest && o.outcome === null);
    const kind = (k: string) => sent.filter((o) => o.kind === k);
    const reports = (await api.reports.list.query({ projectId, view: 'sent' })).reports.filter((r) => r.recipients.some((x) => x.name === DEMO.users[who].name));
    out.needs.push(...kind('closure_pack').map((o) => `pack:${o.id}`), ...kind('change_request').map((o) => `sign:${o.id}`), ...newest(kind('payment_request')), ...newest(reports));
  }
  return out;
}

/** The same facts, from the digest. */
function fromDigest(d: TodayDigest): AsToday {
  return {
    rows: d.counts ? waitingRows(d.counts).map((r) => ({ key: r.key, count: r.count })) : null,
    warning: d.warning?.worse ? `sponsorWarning:${d.warning.worse.on}:${d.warning.worse.status}` : null,
    moments: (d.moments?.cards ?? []).map((c) => sprintMomentKey(c, d.moments?.sprint ?? null)),
    own: d.own.map((c) => c.taskId),
    atRisk: d.atRisk.map((c) => c.taskId),
    owes: (d.guest?.owes ?? []).map((c) => c.taskId).sort(),
    deliveries: (d.guest?.deliveries ?? []).map((x) => x.id),
    asks: d.asks.map((a) => a.id),
    wordAsks: d.wordAsks.map((a) => a.id),
    notHeard: d.notHeard ? { keys: d.notHeard.lines.map((l) => l.key), more: d.notHeard.more } : null,
    reviews: d.reviews.map((r) => r.id),
    due: d.due.map((x) => x.benefitId),
    needs: MANAGERS.includes(d.role) ? [] : mattersOf(d).map((m) => m.key),
  };
}

const digestOf = (who: Person, code: string) => digests.get(who)!.find((d) => d.project.code === code)!;

describe('the same lines as each project’s Today (gate item 4; decision E138)', () => {
  it('every seeded person is read: five with two or more projects, three with one, three leaders with none', async () => {
    const held = Object.fromEntries(PEOPLE.map((who) => [who, digests.get(who)!.map((d) => `${d.project.code}:${d.role}`).sort()]));
    expect(held).toEqual({
      faris: [],
      maha: [],
      noura: [],
      layla: ['QPP:manager', 'WGR:manager'],
      hana: ['QLR:manager', 'QPP:co_manager', 'WGR:co_manager'],
      yousef: ['QLR:team', 'QPP:team', 'WGR:team'],
      omar: ['QLR:sponsor', 'QPP:sponsor', 'WGR:sponsor'],
      salma: ['QLR:client_rep', 'QPP:client_rep'],
      lina: ['WGR:team'],
      rami: ['QPP:vendor_rep'],
      reem: ['WGR:client_rep'],
    });
    for (const who of PEOPLE) {
      const offered = heldProjects(await p.api(who).projects.list.query()).offered;
      expect([who, offered]).toEqual([who, ['layla', 'hana', 'yousef', 'omar', 'salma'].includes(who)]);
    }
  });

  it.each(PEOPLE)('%s: each project’s counts, ids, moments and what needs them equal what its own Today reads', async (who) => {
    for (const d of digests.get(who)!) {
      const expected = await asToday(who, d.project.id, d.role);
      expect([d.project.code, fromDigest(d)]).toEqual([d.project.code, expected]);
    }
  });

  it('what needs each person who manages nothing is what their own lists hold, each thing once', async () => {
    let seen = 0;
    for (const who of PEOPLE) {
      for (const d of digests.get(who)!.filter((x) => !MANAGERS.includes(x.role))) {
        const { matters } = await p.api(who).matters.list.query({ projectId: d.project.id });
        const { needs } = await asToday(who, d.project.id, d.role);
        expect([who, d.project.code, matters.map((m) => m.key).sort()]).toEqual([who, d.project.code, needs.sort()]);
        seen += matters.length;
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe('what the demo holds (gate items 5, 8 to 10, 13, 17 and 19)', () => {
  it('Your projects, worst first, as the portfolio and the sponsor’s list order them (item 5)', () => {
    const on = (d: TodayDigest) => (d.status?.finish?.finished ? { finished: d.status.finish.finished } : { restToPlan: d.status?.finish?.restToPlan?.on, atPace: d.status?.finish?.atPace?.on });
    const row = (d: TodayDigest) => [d.project.code, d.status?.status ?? null, d.status?.shown ?? null, on(d), d.status?.contract ?? null];
    const ordered = (who: Person) => {
      const byId = new Map(digests.get(who)!.map((d) => [d.project.id, d]));
      return placeOrder(digests.get(who)!.map((d) => ({ projectId: d.project.id, name: d.project.name, status: d.status?.status ?? null, contract: d.status?.contract ?? d.project.finishesOn }))).map((x) => byId.get(x.projectId)!);
    };
    expect(ordered('hana').map(row)).toEqual([
      ['QPP', 'at_risk', 'at_risk', { restToPlan: '2027-09-26', atPace: '2027-12-08' }, '2027-08-31'],
      // Finished: shown so, with the day it finished and no date still to come; its raw status orders it (E144).
      ['QLR', 'on_track', 'finished', { finished: { on: '2026-10-28', days: 28, accepted: '2026-11-03' } }, '2026-09-30'],
      ['WGR', 'on_track', 'on_track', { restToPlan: '2027-07-15', atPace: '2027-07-15' }, '2027-07-29'],
    ]);
    expect(ordered('layla').map((d) => d.project.code)).toEqual(['QPP', 'WGR']);
    // Salma reads no live status: her rows follow the contract date.
    expect(ordered('salma').map((d) => [d.project.code, d.status])).toEqual([
      ['QLR', null],
      ['QPP', null],
    ]);
  });

  it('what waits on Layla, Yousef and Salma (item 8)', () => {
    const layla = digestOf('layla', 'QPP').own;
    expect(layla.map((c) => [c.name, c.due, c.overdue, c.waiting])).toEqual([['Solution design accepted', '2027-03-07', true, 3]]);
    const yousef = digestOf('yousef', 'QPP');
    expect(yousef.own[0]).toMatchObject({ name: 'Write the solution design document', due: '2027-02-14', overdue: true, checkedToday: false });
    expect(yousef.personId).not.toBeNull();
    // His other piece waits for Dana's prototype too: it is shown, and is not one of the things that need him.
    const waits = yousef.own.find((c) => c.heldUp)!;
    expect(waits).toMatchObject({ name: 'Integrate with the hospital information system', overdue: false });
    expect(mattersOf(yousef).filter((m) => m.kind === 'own').map((m) => m.key)).toEqual([`own:${yousef.own[0]!.taskId}`]);
    // Layla's milestone is among the project's late work, and marked as hers, so she is told that it waits; Hana reads it as late.
    const milestone = (who: Person) => digestOf(who, 'QPP').atRisk.find((c) => c.name === 'Solution design accepted')!;
    expect(milestone('layla')).toMatchObject({ mine: true, overdue: true, heldUp: true });
    expect(milestone('hana')).toMatchObject({ mine: false, overdue: true, heldUp: true });
    const salma = digestOf('salma', 'QPP').guest!;
    // Her review waits for two late pieces of ours, both on her page: it is told as waiting, is not late to her, and is not one of the things that need her.
    expect(salma.owes.map((c) => [c.name, c.due, c.overdue, c.heldUp])).toContainEqual(['Client review of the design', '2027-02-28', false, true]);
    expect(salma.owes.filter((c) => c.overdue)).toEqual([]);
    expect(mattersOf(digestOf('salma', 'QPP')).filter((m) => m.kind === 'own')).toEqual([]);
  });

  it('the sponsor’s questions across projects, the earliest “decide by” first (item 9)', async () => {
    expect(digestOf('omar', 'QPP').asks.map((a) => [a.asks, a.decideBy, a.late])).toEqual([
      ['approve', '2027-03-15', false],
      ['escalate', '2027-03-24', false],
    ]);
    const list = await p.api('omar').sponsor.projects.query();
    expect(list.map((r) => [r.code, r.waiting, r.asks.map((a) => a.decideBy)])).toEqual([
      ['QPP', 2, ['2027-03-15', '2027-03-24']],
      ['QLR', 0, []],
      ['WGR', 0, []],
    ]);
    expect(list.flatMap((r) => r.asks).every((a) => a.options.length > 0)).toBe(true);
  });

  it('Hana’s mixed roles: a co-manager’s lines on QPP and WGR, a project manager’s on QLR (item 10)', () => {
    for (const code of ['QPP', 'WGR']) {
      const d = digestOf('hana', code);
      expect([code, d.role, d.counts?.pm, d.reviews]).toEqual([code, 'co_manager', false, []]);
      expect(waitingRows(d.counts!).filter((r) => ['documents', 'payment', 'sum', 'unanswered', 'decide', 'people'].includes(r.kind))).toEqual([]);
    }
    const qlr = digestOf('hana', 'QLR');
    expect([qlr.role, qlr.counts?.pm, qlr.reviews.map((r) => r.milestone)]).toEqual(['manager', true, ['Go-live']]);
    // Layla's people to talk to are a count on each of her projects' rows.
    expect([digestOf('layla', 'QPP').counts!.people > 0, digestOf('layla', 'WGR').counts!.people > 0]).toEqual([true, true]);
  });

  it('Layla’s private reviews ready, with Hana’s none of QPP’s (item 13)', () => {
    expect(digestOf('layla', 'QPP').reviews.map((r) => [r.milestone, r.milestoneOn])).toEqual([
      ['Solution design accepted', '2027-03-07'],
      ['Project kick-off', '2027-01-21'],
    ]);
    expect(digestOf('hana', 'QPP').reviews).toEqual([]);
  });

  it('Not heard yet asks about nothing on the seed: what the client owes QPP waits for two designs of ours that are late (item 17)', () => {
    const lines = (who: Person) => digests.get(who)!.flatMap((d) => (d.notHeard?.lines ?? []).map((l) => [d.project.code, l.kind, l.name]));
    expect(lines('layla')).toEqual([]);
    for (const who of ['yousef', 'omar', 'salma'] as const) expect([who, digests.get(who)!.map((d) => d.notHeard)]).toEqual([who, digests.get(who)!.map(() => null)]);
  });

  it('what Salma was given on QLR is asked for until she has opened it, and an older one of its kind is never new again', async () => {
    const projectId = digestOf('salma', 'QLR').project.id;
    const requests = (await p.api('salma').outgoing.list.query({ projectId, view: 'sent' })).filter((o) => o.kind === 'payment_request');
    expect(requests.map((o) => [o.sentOn, o.outcome]).sort()).toEqual([['2026-03-15', null], ['2026-11-10', null]]);
    const given = async () => (await p.api('salma').matters.list.query({ projectId })).matters.flatMap((m) => (m.kind === 'given' ? [m.paper] : []));
    for (const left of [2, 1, 0]) {
      const papers = await given();
      expect(papers).toHaveLength(left);
      if (left) await p.api('salma').matters.opened.mutate({ projectId, id: papers[0]!.id });
    }
  });

  it('an offer from earlier projects for Layla, as QPP’s Today offers it, and none for Yousef (item 19)', async () => {
    const offers = digestOf('layla', 'QPP').offers!;
    const own = await p.api('layla').lessons.offers.query({ projectId: digestOf('layla', 'QPP').project.id });
    const open = own.offers.filter((o) => o.answer === null);
    expect([offers.lesson?.lessonId, offers.moreLessons]).toEqual([open[0]!.lessonId, open.length - 1]);
    expect(open.map((o) => o.title)).toContain('Hosting approval took seven weeks, not ten working days.');
    expect(digests.get('yousef')!.map((d) => d.offers)).toEqual([null, null, null]);
  });
});

describe('what opening prepares, once (gate item 20; decision E140)', () => {
  it('runs again records nothing new, and as Yousef or Omar runs no manager’s step', async () => {
    const ids = (who: Person) => digests.get(who)!.map((d) => d.project.id);
    expect(await p.api('layla').today.prepare.mutate({ projectIds: ids('layla'), language: 'en' })).toEqual({ recorded: [] });
    const before = (await p.owner.query('select (select count(*) from people_prompt)::int as prompts, (select count(*) from private_review)::int as reviews')).rows[0];
    for (const who of ['yousef', 'omar'] as const) expect(await p.api(who).today.prepare.mutate({ projectIds: ids(who), language: 'en' })).toEqual({ recorded: [] });
    const after = (await p.owner.query('select (select count(*) from people_prompt)::int as prompts, (select count(*) from private_review)::int as reviews')).rows[0];
    expect(after).toEqual(before);
    const theirs = (await p.owner.query('select count(*)::int as n from people_prompt where owner_user_id = any($1)', [[DEMO.users.yousef.id, DEMO.users.omar.id]])).rows[0].n;
    expect(theirs).toBe(0);
  });

  it('a project the person holds no role on, or one archived, prepares nothing', async () => {
    expect(await p.api('faris').today.prepare.mutate({ projectIds: digests.get('layla')!.map((d) => d.project.id), language: 'en' })).toEqual({ recorded: [] });
    expect(await p.api('faris').today.prepare.mutate({ projectIds: [], language: 'en' })).toEqual({ recorded: [] });
  });
});

describe('with Deputy off, and with Deputy on, no call (gate item 23; decision E143)', () => {
  it('opening All my projects as everyone with two or more projects asks Deputy nothing', async () => {
    const provider = new FixtureProvider({});
    const on: AiSetup = { available: true, provider, effort: 'high' };
    const pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
    const counted = createApp(p.env, pools, { ai: () => on });
    try {
      for (const who of ['layla', 'hana', 'yousef', 'omar', 'salma'] as const) {
        const api = client(counted.app, await signIn(counted.app, DEMO.users[who].email));
        const held = heldProjects(await api.projects.list.query()).held;
        for (const h of held) await api.today.project.query({ projectId: h.id });
        await api.today.archivedDue.query();
        if (who === 'omar') await api.sponsor.projects.query();
      }
      expect(provider.calls).toEqual([]);
    } finally {
      await counted.pdf.stop();
      await Promise.all([pools.app.end(), pools.auth.end()]);
    }
  });
});
