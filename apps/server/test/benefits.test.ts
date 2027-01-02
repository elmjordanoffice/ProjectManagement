/**
 * Benefits after go-live on Qamar lab results app through the server's routes (docs/closure-and-portfolio.md
 * gate items 13 to 19, 21 and 22; sections 5.2 to 5.10), as QLR's own fixture, its knowledge and its
 * benefits (scripts/benefits.ts) play them, on Wednesday 10 March 2027: how B1 is measured and who set
 * it; values with their date, who and where from; too early, met and realised; the Benefits page's
 * states; the import with its preview, undo and import again; values due on 2 April 2027; who records
 * and reads; and the reports' benefits block.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { benefitsStatesSentence, benefitSentence, benefitStateLine } from '@almodeer/i18n';
import { stateCounts } from '@almodeer/domain';
import { ORG_HEADER } from '../src/app';
import { benefitLine } from '../src/benefits/report';
import { playBenefits, QLR_BENEFIT_VALUES, type BenefitIds } from '../scripts/benefits';
import { code, message, signIn } from './helpers';
import { playedQamarLab, type PlayedQlr } from './qamar-lab-setup';

let p: PlayedQlr;
let ids: BenefitIds;
const here = path.dirname(fileURLToPath(import.meta.url));
const VALUES = readFileSync(path.resolve(here, '../../e2e/fixtures', QLR_BENEFIT_VALUES));

beforeAll(async () => {
  p = await playedQamarLab();
  ids = await playBenefits({ app: p.built.app, env: p.env });
  p.day('2027-03-10');
}, 240_000);
afterAll(async () => p?.close());

const P = () => ids.project;
const list = (who: Parameters<PlayedQlr['api']>[0] = 'hana') => p.api(who).benefits.list.query({ projectId: P() });
const byLabel = async (label: string, who: Parameters<PlayedQlr['api']>[0] = 'hana') => (await list(who)).benefits.find((b) => b.label === label)!;

/** Uploads the values file as Hana, as the import sheet does, and gives the stored file. */
async function upload(): Promise<{ key: string; sha256: string; name: string }> {
  const form = new FormData();
  form.set('file', new Blob([new Uint8Array(VALUES)]), QLR_BENEFIT_VALUES);
  const res = await p.built.app.fetch(
    new Request(`http://localhost:8787/api/projects/${P()}/benefits/import`, {
      method: 'POST',
      headers: { cookie: await signIn(p.built.app, DEMO.users.hana.email), [ORG_HEADER]: DEMO.org, origin: 'http://localhost:8787' },
      body: form,
    }),
  );
  expect(res.status).toBe(200);
  return ((await res.json()) as { file: { key: string; sha256: string; name: string } }).file;
}

describe('how it is measured (gate item 13)', () => {
  it('B1 reads its unit, direction, target, start, frequency and source, each set on 20 October 2026 by Hana Aziz', async () => {
    const b1 = await p.api('hana').benefits.get.query({ id: ids.benefits.B1 });
    expect(b1.benefit.measure).toEqual({ unit: 'calls a month', better: 'down', decimals: 0, targetValue: 1500, measureFrom: expect.objectContaining({ milestone: expect.any(String) }), every: 'month', valuesFrom: 'Qamar’s monthly call centre report' });
    // It went live on the day it was delivered, for everyone who reads it, and is measured from the day that was accepted (E164).
    expect([b1.benefit.start, b1.benefit.startedOn]).toEqual([{ kind: 'go_live', on: '2026-10-28' }, '2026-11-03']);
    expect((await p.api('omar').benefits.get.query({ id: ids.benefits.B1 })).benefit.start).toEqual({ kind: 'go_live', on: '2026-10-28' });
    expect(b1.measureSet.map((s) => [s.field, s.on, s.by])).toEqual(
      ['unit', 'better', 'decimals', 'targetValue', 'measureFrom', 'every', 'valuesFrom'].map((f) => [f, '2026-10-20', 'Hana Aziz']),
    );
  });

  it('names the project’s go-live among its milestones, and not the first that has a day', async () => {
    const goLive = (await p.api('hana').plan.get.query({ projectId: P() })).tasks.find((t) => t.name === 'Go-live')!.id;
    const { id, version } = await p.api('hana').plan.addTask.mutate({ projectId: P(), name: 'Design approved', milestone: true, deadline: '2026-08-13', afterTaskId: p.qlr.tasks.design });
    const seen = await p.api('hana').benefits.get.query({ id: ids.benefits.B1 });
    expect(seen.milestones.map((m) => m.name)).toEqual(['Design approved', 'Go-live']);
    expect(seen.goLiveId).toBe(goLive);
    expect((await p.api('omar').benefits.get.query({ id: ids.benefits.B1 })).goLiveId).toBeNull();
    await p.api('hana').plan.deleteTasks.mutate({ projectId: P(), tasks: [{ taskId: id, version }] });
  });

  it('Hana changes where the values come from, which then reads the day and her name; Yousef and Omar are refused', async () => {
    const b1 = await p.api('hana').benefits.get.query({ id: ids.benefits.B1 });
    await p.api('hana').benefits.setMeasure.mutate({ id: ids.benefits.B1, version: b1.benefit.version, change: { valuesFrom: 'Qamar’s call centre dashboard' } });
    const after = await p.api('hana').benefits.get.query({ id: ids.benefits.B1 });
    expect(after.measureSet.find((s) => s.field === 'valuesFrom')).toEqual({ field: 'valuesFrom', on: '2027-03-10', by: 'Hana Aziz' });
    expect(after.measureSet.find((s) => s.field === 'unit')).toEqual({ field: 'unit', on: '2026-10-20', by: 'Hana Aziz' });
    for (const who of ['omar', 'yousef'] as const) {
      const e = await p.api(who).benefits.setMeasure.mutate({ id: ids.benefits.B1, version: after.benefit.version, change: { unit: 'calls' } }).catch((x) => x);
      expect([who, code(e)]).toEqual([who, who === 'yousef' ? 'NOT_FOUND' : 'FORBIDDEN']);
    }
    await p.api('hana').benefits.setMeasure.mutate({ id: ids.benefits.B1, version: after.benefit.version, change: { valuesFrom: 'Qamar’s monthly call centre report' } });
  });
});

describe('values (gate item 14)', () => {
  it('B1 reads 4,200 before go-live and 2,350 for February 2027 over four values since go-live, each with who recorded it and how', async () => {
    const b1 = await p.api('omar').benefits.get.query({ id: ids.benefits.B1 });
    const b = b1.benefit;
    expect(b.measured.map((v) => [v.for, v.value])).toEqual([
      ['2026-11-30', '3900.00'],
      ['2026-12-31', '3100.00'],
      ['2027-01-31', '2600.00'],
      ['2027-02-28', '2350.00'],
    ]);
    expect(benefitSentence('en', { measure: b.words.measure!, baseline: b.baseline, latest: b.latest, targetDate: b.targetDate, m: b.measure, start: b.start })).toBe(
      'Calls to Qamar’s clinics asking for lab results, a month: 4,200 before go-live, 2,350 for February 2027; the target is 1,500 by 30 April 2027.',
    );
    const values = b1.history.filter((h) => h.type === 'value');
    expect(values.map((h) => [h.type === 'value' && h.for, h.type === 'value' && h.source, h.on, h.by])).toEqual([
      ['2027-02-28', 'import', '2027-03-04', 'Hana Aziz'],
      ['2027-01-31', 'typed', '2027-02-04', 'Omar Saleh'],
      ['2026-12-31', 'typed', '2027-01-05', 'Omar Saleh'],
      ['2026-11-30', 'typed', '2026-12-03', 'Omar Saleh'],
      ['2026-09-30', 'typed', '2026-10-21', 'Omar Saleh'],
    ]);
    expect(values[0]).toMatchObject({ fromWords: 'Qamar’s call centre report for February 2027' });
    expect(benefitStateLine('en', b.reading, b.measure, b.start, b.targetDate)).toBe('Down from 4,200 to 2,350 since go-live; the target is 1,500 by 30 April 2027.');
  });

  it('refuses a value for March 2027, a month not yet ended, and offers November’s second value only as a correction with a reason, both kept', async () => {
    const omar = p.api('omar');
    expect(message(await omar.benefits.recordValue.mutate({ id: ids.benefits.B1, kind: 'value', for: '2027-03-31', value: '2200' }).catch((e) => e))).toBe('periodNotEnded');
    expect(message(await omar.benefits.recordValue.mutate({ id: ids.benefits.B1, kind: 'value', for: '2026-11-30', value: '3850' }).catch((e) => e))).toBe('periodHasValue');
    expect(code(await omar.benefits.correctValue.mutate({ id: ids.benefits.B1, kind: 'value', for: '2026-11-30', value: '3850', reason: '' }).catch((e) => e))).toBe('BAD_REQUEST');
    await omar.benefits.correctValue.mutate({ id: ids.benefits.B1, kind: 'value', for: '2026-11-30', value: '3850', reason: 'Qamar revised November’s report.' });
    const history = (await omar.benefits.get.query({ id: ids.benefits.B1 })).history.filter((h) => h.type === 'value' && h.for === '2026-11-30');
    expect(history.map((h) => h.type === 'value' && [h.value, h.replaced, h.reason, h.replaces?.value ?? null])).toEqual([
      ['3850.00', false, 'Qamar revised November’s report.', '3900.00'],
      ['3900.00', true, null, null],
    ]);
    // Put back as the fixture had it, through another correction, so the later tests read B1 as designed.
    await omar.benefits.correctValue.mutate({ id: ids.benefits.B1, kind: 'value', for: '2026-11-30', value: '3900', reason: 'Back to the report as first sent.' });
  });
});

describe('what the values show (gate items 15, 16 and 17)', () => {
  it('B3 is too early to say with one value since 1 February 2027; B2 met its target on 31 December 2026 and is realised', async () => {
    const b3 = await byLabel('B3');
    expect(b3.state).toBe('too_early');
    expect(benefitStateLine('en', b3.reading, b3.measure, b3.start)).toBe('Too early to say which way it is moving: 1 value since measuring started on 1 February 2027; 3 are needed.');
    const b2 = await p.api('hana').benefits.get.query({ id: ids.benefits.B2 });
    expect(b2.benefit.state).toBe('realised');
    expect(benefitStateLine('en', b2.benefit.reading, b2.benefit.measure, b2.benefit.start)).toBe('Reached its target on 31 December 2026: 2.0 days against 2.0.');
    expect([b2.benefit.verdict, b2.verdictBy]).toEqual([{ verdict: 'realised', on: '2027-02-08', reason: 'Met its target in December and held in January.' }, 'Hana Aziz']);
  });

  it('refuses "Not realised" and "Stop measuring" without a reason, and "Mark as realised" before the target is met', async () => {
    const hana = p.api('hana');
    for (const verdict of ['not_realised', 'stopped'] as const) {
      expect(message(await hana.benefits.verdict.mutate({ id: ids.benefits.B1, verdict, reason: null }).catch((e) => e))).toBe('reasonRequired');
    }
    expect(message(await hana.benefits.verdict.mutate({ id: ids.benefits.B1, verdict: 'realised', reason: null }).catch((e) => e))).toBe('notMet');
  });

  it('the Benefits page counts 3 benefits: 1 met, 1 short of its target, 1 too early to say', async () => {
    const l = await list();
    expect(benefitsStatesSentence('en', stateCounts(l.benefits.map((b) => b.state)))).toBe('3 benefits: 1 met, 1 short of its target, 1 too early to say.');
  });
});

describe('who records and reads (gate item 21)', () => {
  it('Omar, the sponsor and B1’s owner, records B1’s values and is refused on B3, which Hana owns', async () => {
    expect((await byLabel('B1', 'omar')).canRecord).toBe(true);
    expect((await byLabel('B3', 'omar')).canRecord).toBe(false);
    expect(code(await p.api('omar').benefits.recordValue.mutate({ id: ids.benefits.B3, kind: 'starting', for: '2026-12-31', value: '9100' }).catch((e) => e))).toBe('FORBIDDEN');
    expect(code(await p.api('omar').benefits.verdict.mutate({ id: ids.benefits.B3, verdict: 'stopped', reason: 'x' }).catch((e) => e))).toBe('FORBIDDEN');
  });

  it('Yousef, who owns none and is named in none, reads no benefit; Salma and Noura read none and no value', async () => {
    for (const who of ['yousef', 'salma', 'noura'] as const) {
      expect([who, (await list(who)).benefits]).toEqual([who, []]);
      expect([who, code(await p.api(who).benefits.get.query({ id: ids.benefits.B1 }).catch((e) => e))]).toEqual([who, 'NOT_FOUND']);
      expect([who, code(await p.api(who).benefits.recordValue.mutate({ id: ids.benefits.B1, kind: 'value', for: '2027-02-28', value: '1' }).catch((e) => e))]).toEqual([who, 'NOT_FOUND']);
    }
  });
});

describe('the import (gate item 18)', () => {
  it('undoing the fixture’s import withdraws both values, kept in the history marked withdrawn; importing again reads 4 rows and 2 to keep, and adds them once', async () => {
    const hana = p.api('hana');
    const imports = await hana.benefits.imports.query({ projectId: P() });
    expect(imports.map((i) => [i.fileName, i.read, i.kept, i.on, i.by, i.undone])).toEqual([[QLR_BENEFIT_VALUES, 4, 2, '2027-03-04', 'Hana Aziz', null]]);
    expect(await hana.benefits.undoImport.mutate({ id: imports[0]!.id })).toEqual({ withdrawn: 2 });
    expect(code(await hana.benefits.undoImport.mutate({ id: imports[0]!.id }).catch((e) => e))).toBe('BAD_REQUEST');
    const b1 = await hana.benefits.get.query({ id: ids.benefits.B1 });
    expect(b1.history.find((h) => h.type === 'value' && h.for === '2027-02-28')).toMatchObject({ withdrawn: { on: '2027-03-10', by: 'Hana Aziz' } });
    expect(b1.benefit.latest).toEqual({ for: '2027-01-31', value: '2600.00' });

    const file = await upload();
    const preview = await hana.benefits.importPreview.query({ projectId: P(), file });
    expect([preview.read, preview.keep]).toEqual([4, 2]);
    expect(preview.rows.map((r) => [r.benefitText, r.outcome])).toEqual([
      ['B1', 'keep'],
      ['B3', 'keep'],
      ['B4', 'unknownBenefit'],
      ['B2', 'notEnded'],
    ]);
    expect(await hana.benefits.importApply.mutate({ projectId: P(), file, correct: false, reason: null })).toMatchObject({ kept: 2 });
    const again = await hana.benefits.importPreview.query({ projectId: P(), file });
    expect([again.keep, again.rows.map((r) => r.outcome), again.alreadyImported]).toEqual([0, ['same', 'same', 'unknownBenefit', 'notEnded'], { on: '2027-03-10', by: 'Hana Aziz' }]);
    expect(message(await hana.benefits.importApply.mutate({ projectId: P(), file, correct: false, reason: null }).catch((e) => e))).toBe('nothingToImport');
    expect((await hana.benefits.get.query({ id: ids.benefits.B1 })).benefit.measured.filter((v) => v.for === '2027-02-28')).toHaveLength(1);
    // Only the managers import: Omar is refused the preview and the file.
    expect(code(await p.api('omar').benefits.importPreview.query({ projectId: P(), file }).catch((e) => e))).toBe('FORBIDDEN');
  });
});

describe('in reports (gate item 22)', () => {
  const lines = async (id: string) => {
    const page = await p.api('hana').reports.get.query({ projectId: P(), id, locale: 'en' });
    return page.laid[0]!.blocks.find((b) => b.key === 'benefits')?.lines ?? [];
  };
  it('the closure report’s benefits block carries each benefit’s latest value and state, as the Benefits page words them', async () => {
    const report = await p.api('hana').reports.create.mutate({ projectId: P(), kind: 'milestone_closure', language: 'en', milestoneTaskId: null });
    expect((await lines(report.id)).map((l) => l.text)).toEqual([
      'Fewer calls to clinics asking for results. Down from 4,200 to 2,350 since go-live; the target is 1,500 by 30 April 2027.',
      'Patients see their results sooner. Reached its target on 31 December 2026: 2.0 days against 2.0.',
      'Clinic staff print fewer results. Too early to say which way it is moving: 1 value since measuring started on 1 February 2027; 3 are needed.',
    ]);
    // Each figure is named by what it is, its number as the benefit keeps it.
    const page = await p.api('hana').reports.get.query({ projectId: P(), id: report.id, locale: 'en' });
    const figures = page.laid[0]!.blocks.find((b) => b.key === 'benefits')!.figures.map((f) => [f.label, f.value]);
    expect(figures.filter(([label]) => label!.startsWith('Fewer calls')).map(([label, value]) => `${label!.split(': ')[1]}: ${value}`).sort()).toEqual([
      'latest value: 2350',
      'latest value’s period: 28 February 2027',
      'starting value: 4200',
      'target date: 30 April 2027',
      'target value: 1500',
      'unit: calls a month',
    ]);
    expect(figures.filter(([label]) => label!.startsWith('Patients see')).map(([label, value]) => `${label!.split(': ')[1]} ${value}`)).toContain('value that reached its target 2.0');
  });

  it('a report that was approved before a target waited for its own month keeps what it said', () => {
    const said: Record<string, string> = { latest: '2350', period: '2027-02-28', target: '1500', target_date: '2027-04-30', unit: 'calls a month' };
    const kept = { name: 'Fewer calls.', figures: Object.fromEntries(Object.keys(said).map((k) => [k, k])), tags: ['state_missed', 'reading_missed', 'decimals_0', 'every_month', 'start_go_live'] };
    expect(benefitLine('en', kept, (key) => said[key!] ?? null)).toBe('Fewer calls. Short of its target at its date, 30 April 2027: 2,350 calls a month against 1,500.');
  });

  it('one marked as met whose values fall short says both: what somebody decided, and what was measured', () => {
    const said: Record<string, string> = { latest: '2350', period: '2027-02-28', starting: '4200', target: '1500', unit: 'calls a month' };
    const kept = { name: 'Fewer calls.', figures: Object.fromEntries(Object.keys(said).map((k) => [k, k])), tags: ['state_realised', 'reading_short', 'decimals_0', 'every_month', 'start_go_live'] };
    expect(benefitLine('en', kept, (key) => said[key!] ?? null)).toBe('Fewer calls. Met. Down from 4,200 to 2,350 since go-live; the target is 1,500.');
  });

  it('a report addressed to Qamar holds only B2, marked safe to share outside, and adding B1 flags it', async () => {
    const hana = p.api('hana');
    const report = await hana.reports.create.mutate({ projectId: P(), kind: 'milestone_closure', audience: 'client', language: 'en', milestoneTaskId: null });
    expect((await lines(report.id)).map((l) => [l.text.split('.')[0], l.flagged])).toEqual([['Patients see their results sooner', false]]);
    const draft = await hana.reports.get.query({ projectId: P(), id: report.id, locale: 'en' });
    await hana.reports.setEntries.mutate({ id: report.id, version: draft.version!, add: [ids.benefits.B1], remove: [] });
    expect((await lines(report.id)).map((l) => [l.text.split('.')[0], l.flagged])).toEqual([
      ['Fewer calls to clinics asking for results', true],
      ['Patients see their results sooner', false],
    ]);
  });
});

// Last, since it moves the day on to 2 April 2027 and records March's value.
describe('values due (gate item 19)', () => {
  it('on 2 April 2027, Omar is due B1’s March value and Hana B3’s; recording clears each; B2, realised, asks for nothing', async () => {
    p.day('2027-04-02');
    try {
      const omar = await p.api('omar').benefits.due.query({ projectId: P() });
      expect(omar.lines.map((l) => [l.label, l.period, l.since])).toEqual([['B1', '2027-03-31', '2027-04-01']]);
      const hana = await p.api('hana').benefits.due.query({ projectId: P() });
      expect(hana.lines.map((l) => [l.label, l.period, l.since])).toEqual([['B3', '2027-03-31', '2027-04-01']]);
      expect((await p.api('yousef').benefits.due.query({ projectId: P() })).lines).toEqual([]);
      await p.api('omar').benefits.recordValue.mutate({ id: ids.benefits.B1, kind: 'value', for: '2027-03-31', value: '2100', fromWords: 'Qamar’s call centre report for March 2027' });
      expect((await p.api('omar').benefits.due.query({ projectId: P() })).lines).toEqual([]);
      expect((await p.api('hana').benefits.due.query({ projectId: P() })).lines).toHaveLength(1);
    } finally {
      p.day('2027-03-10');
    }
  });
});

describe('a target whose date has passed', () => {
  it('waits for that month’s value: nobody reads that B1 missed it by March’s, whoever records it is still asked, and April’s tells', async () => {
    p.day('2027-05-03');
    try {
      const b1 = await byLabel('B1');
      expect([b1.state, b1.latest, b1.due]).toEqual(['awaited', { for: '2027-03-31', value: '2100.00' }, ['2027-04-30']]);
      expect((await p.api('omar').benefits.due.query({ projectId: P() })).lines.map((l) => [l.label, l.period])).toEqual([['B1', '2027-04-30']]);
      const { benefits } = await list();
      expect(benefitsStatesSentence('en', stateCounts(benefits.map((b) => b.state)))).toBe('3 benefits: 1 met, 1 waiting for its value, 1 too early to say.');
      // A report made that day says it with the same words, and counts it as neither fine nor missed.
      const report = await p.api('hana').reports.create.mutate({ projectId: P(), kind: 'milestone_closure', language: 'en', milestoneTaskId: null });
      const page = await p.api('hana').reports.get.query({ projectId: P(), id: report.id, locale: 'en' });
      expect(page.laid[0]!.blocks.find((b) => b.key === 'benefits')!.lines[0]!.text).toBe(
        'Fewer calls to clinics asking for results. 2,100 calls a month for March 2027, the last value recorded. The target was 1,500 by 30 April 2027, and April 2027 is not recorded yet.',
      );
      await p.api('omar').benefits.recordValue.mutate({ id: ids.benefits.B1, kind: 'value', for: '2027-04-30', value: '1700', fromWords: 'Qamar’s call centre report for April 2027' });
      const after = await byLabel('B1');
      expect([after.state, after.due]).toEqual(['missed', []]);
      expect(benefitStateLine('en', after.reading, after.measure, after.start, after.targetDate)).toBe('Short of its target at its date, 30 April 2027: 1,700 calls a month against 1,500.');
    } finally {
      p.day('2027-03-10');
    }
  });
});

describe('"Since you last looked" (section 5.10)', () => {
  it('gains a benefit’s verdict for those who read the benefit: the sponsor reads it, and Yousef, who reads no benefit, does not', async () => {
    const look = (who: 'omar' | 'yousef' | 'hana') => p.api(who).since.list.query({ projectId: P(), space: 'today' });
    // Each reader's list starts with their first visit, a day ago.
    for (const who of ['omar', 'yousef']) {
      await p.owner.query(
        `insert into last_seen (org_id, project_id, user_id, space, seen_at) values ($1, $2, $3, 'today', now() - interval '1 day')
         on conflict (user_id, project_id, space) do update set seen_at = now() - interval '1 day', opened = '{}'`,
        [DEMO.org, P(), DEMO.users[who as 'omar'].id],
      );
    }
    await p.api('hana').benefits.verdict.mutate({ id: ids.benefits.B3, verdict: 'stopped', reason: 'The clinics no longer count prints.' });
    // The fixture's own verdict on B2 was recorded moments ago too, so it is listed beside the one on B3.
    const omar = (await look('omar')).lines.filter((l) => l.kind === 'benefit');
    expect(omar).toEqual([
      expect.objectContaining({ kind: 'benefit', benefit: 'Clinic staff print fewer results.', verdict: 'stopped', who: 'Hana Aziz', opens: { benefit: ids.benefits.B3 } }),
      expect.objectContaining({ kind: 'benefit', benefit: 'Patients see their results sooner.', verdict: 'realised', who: 'Hana Aziz', opens: { benefit: ids.benefits.B2 } }),
    ]);
    expect((await look('yousef')).lines.filter((l) => l.kind === 'benefit')).toEqual([]);
  });
});
