/**
 * One Today with the day moved (docs/one-today.md section 11.3, T6; gate items 11, 12 and 18): the
 * row's "Since you last looked" mark on 10 March 2027, which no reading of All my projects starts,
 * moves or clears; the sponsor-change warning on Wednesday 17 March 2027; and the values due on 2 April
 * 2027, which stay after Qamar lab results app is archived until they are recorded.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { heldProjects, ringKeys, type StatusReasonView } from '@almodeer/domain';
import { benefitDueCaption, benefitDueLine, warningLine, type ReasonForWords } from '@almodeer/i18n';
import { code, message } from './helpers';
import { heldBy, PEOPLE, playedToday, type Person, type PlayedToday } from './today-all-setup';

let p: PlayedToday;

beforeAll(async () => {
  p = await playedToday();
}, 900_000);

afterAll(async () => {
  await p?.close();
});

const digestOf = async (who: Person, projectId: string) => p.api(who).today.project.query({ projectId });

/** A reason as the warning's words read it, as the app's Today reads it (apps/app/src/status/words.ts). */
function forWords(r: StatusReasonView): ReasonForWords {
  switch (r.key) {
    case 'key_date_missed':
    case 'contract_date_missed':
    case 'duty_missed':
      return { key: r.key, items: r.items } as ReasonForWords;
    case 'payment_overdue':
      return { key: r.key, items: r.items.map((i) => ({ label: i.label ?? '', due: i.due, amountMinor: i.amountMinor ?? 0n })) };
    case 'spent_over_budget':
      return { key: r.key, spentMinor: r.spentMinor ?? 0n, plannedMinor: r.plannedMinor ?? 0n, currency: r.currency, digits: r.digits };
    case 'likely_after_contract':
      return { key: r.key, firstOn: r.firstOn, likely: r.likely, contract: r.contract, back: r.back };
    case 'cost_forecast_over':
      return { key: r.key, firstOn: r.firstOn, forecastMinor: r.forecastMinor, plannedMinor: r.plannedMinor ?? 0n, currency: r.currency, digits: r.digits, back: r.back };
    case 'owed_work_at_risk':
      return { key: r.key, firstOn: r.firstOn, count: r.count, back: r.back };
  }
}

const lastSeen = async (userId: string, projectId: string) =>
  (await p.owner.query('select seen_at, opened::text[] as opened from last_seen where user_id = $1 and project_id = $2 and space = $3', [userId, projectId, 'today'])).rows;

describe('Since you last looked, as a mark only (gate item 18; decision E140)', () => {
  it('a change on WGR marks its row for Layla once she has visited it; reading All my projects starts, moves and clears nothing', async () => {
    const layla = p.api('layla');
    // Layla has opened WGR's Today before: her list there has started.
    expect((await layla.since.list.query({ projectId: p.ids.wgr, space: 'today' })).firstVisit).toBe(true);
    expect((await digestOf('layla', p.ids.wgr)).since).toBe(false);
    const before = await lastSeen(DEMO.users.layla.id, p.ids.wgr);
    expect(before).toHaveLength(1);

    // Hana changes the date of a task on WGR.
    const plan = await p.api('hana').plan.get.query({ projectId: p.ids.wgr });
    const task = plan.tasks.find((t) => !t.summary && !t.milestone && t.status !== 'done' && t.deadline === null)!;
    await p.api('hana').plan.updateTask.mutate({ taskId: task.id, version: task.version, deadline: '2027-06-30' });

    expect((await digestOf('layla', p.ids.wgr)).since).toBe(true);
    // Reading it again changes nothing of her list: the same row, its moment and its lines opened as they were.
    expect((await digestOf('layla', p.ids.wgr)).since).toBe(true);
    expect(await lastSeen(DEMO.users.layla.id, p.ids.wgr)).toEqual(before);
    const list = await layla.since.list.query({ projectId: p.ids.wgr, space: 'today' });
    expect([list.firstVisit, list.lines.some((l) => l.kind === 'task_changed')]).toEqual([false, true]);
  });

  it('a project Layla has never opened has no mark, gains no row, and its first visit still starts the list', async () => {
    expect(await lastSeen(DEMO.users.layla.id, p.ids.qpp)).toEqual([]);
    expect((await digestOf('layla', p.ids.qpp)).since).toBe(false);
    expect(await lastSeen(DEMO.users.layla.id, p.ids.qpp)).toEqual([]);
    const first = await p.api('layla').since.list.query({ projectId: p.ids.qpp, space: 'today' });
    expect([first.firstVisit, first.lines]).toEqual([true, []]);
  });
});

describe('the warning, across projects (gate item 11)', () => {
  it('on 17 March 2027 Layla’s and Hana’s QPP open with the warning, counted once; Yousef and Omar hold none', async () => {
    p.day('2027-03-17');
    for (const who of ['layla', 'hana'] as const) {
      const d = await digestOf(who, p.ids.qpp);
      const w = d.warning!;
      expect([who, w.worse?.on, w.worse?.status]).toEqual([who, '2027-03-24', 'off_track']);
      const words = warningLine('en', { on: w.worse!.on, status: w.worse!.status, reasons: w.worse!.reasons.map(forWords) }, w.sponsorName, { money: w.money, owedNames: w.owedNames });
      expect(`QPP · ${words}`).toBe('QPP · From Wednesday 24 March 2027, Omar Saleh will see Off track unless the likely finish comes back to 31 August 2027 or earlier.');
      expect(ringKeys(d).filter((k) => k.startsWith('sponsorWarning:'))).toEqual(['sponsorWarning:2027-03-24:off_track']);
    }
    for (const who of ['yousef', 'omar'] as const) {
      for (const h of await heldBy(p, who)) expect([who, h.code, (await digestOf(who, h.id)).warning]).toEqual([who, h.code, null]);
    }
  });
});

describe('values due, archived projects included (gate item 12; decision E142)', () => {
  it('on 2 April 2027 Hana’s QLR and Omar’s short list hold their values due; once QLR is archived they stay until recorded', async () => {
    p.day('2027-04-02');
    const hana = await digestOf('hana', p.ids.qlr);
    expect(hana.due.map((l) => `QLR · ${benefitDueLine('en', l.title, l.every, l.period)}`)).toEqual(['QLR · Clinic staff print fewer results: the value for March 2027 is due.']);
    const sponsorQlr = async () => (await p.api('omar').sponsor.projects.query()).find((r) => r.id === p.ids.qlr)!;
    expect((await sponsorQlr()).due.map((l) => [l.title, `QLR · ${benefitDueCaption('en', l.since)}`])).toEqual([['Fewer calls to clinics asking for results.', 'QLR · Record a value · Due since 1 April 2027']]);

    await p.api('hana').archive.archive.mutate({ projectId: p.ids.qlr, note: 'CR-2’s signed copy is on its way from Qamar.' });

    // QLR leaves Your projects for everyone, and its digest is refused.
    for (const who of PEOPLE) {
      expect([who, (await heldBy(p, who)).some((h) => h.id === p.ids.qlr)]).toEqual([who, false]);
    }
    const e = await digestOf('hana', p.ids.qlr).catch((x: unknown) => x);
    expect([code(e), message(e)]).toEqual(['BAD_REQUEST', 'projectArchived']);
    // Salma, with QPP alone now, is offered All my projects no more.
    expect(heldProjects(await p.api('salma').projects.list.query()).offered).toBe(false);

    // The two values due stay, each to its own owner.
    const archived = await p.api('hana').today.archivedDue.query();
    expect(archived.map((a) => [a.project.code, a.archivedOn, a.due.map((l) => l.title)])).toEqual([['QLR', '2027-04-02', ['Clinic staff print fewer results.']]]);
    expect(await p.api('layla').today.archivedDue.query()).toEqual([]);
    const row = await sponsorQlr();
    expect([row.archivedOn, row.due.map((l) => l.title)]).toEqual(['2027-04-02', ['Fewer calls to clinics asking for results.']]);

    // Recorded on the archived project, they leave; then nothing of QLR is left on All my projects.
    await p.api('hana').benefits.recordValue.mutate({ id: archived[0]!.due[0]!.benefitId, kind: 'value', for: archived[0]!.due[0]!.period, value: '300', fromWords: 'The clinics’ print counts for March 2027' });
    await p.api('omar').benefits.recordValue.mutate({ id: row.due[0]!.benefitId, kind: 'value', for: row.due[0]!.period, value: '2100', fromWords: 'Qamar’s call centre report for March 2027' });
    expect(await p.api('hana').today.archivedDue.query()).toEqual([]);
    expect((await sponsorQlr()).due).toEqual([]);
  });
});
