/**
 * The budget, the decision log and the change log on the server (docs/spaces-and-registers.md
 * sections 6.5, 6.6, 6.10, 9, 10, 14 and 16; docs/living-plans.md sections 8 and 10; migrations 0021
 * and 0022): the budget's figures computed from the Schedule's progress, the finance import with its
 * preview, its rows left out and its undo; decisions with options from code, the managers and Deputy,
 * decided by the project manager alone with a reason, and how they turned out; client requests from
 * receipt to a signed change request, with the change log's status read from the decision and the
 * document; the files each exports; and who may do each. Deputy answers from the HAND-WRITTEN
 * end-to-end fixtures (apps/e2e/fixtures), never a model.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { budgetForecastSvg } from '@almodeer/charts';
import { DEMO } from '@almodeer/db';
import { readDocxLayout, readXlsx } from '@almodeer/documents';
import { formatMoneyMinor, interpolate, messages } from '@almodeer/i18n';
import { budgetSentence, changeSentence, decisionSentence } from '../src/money/exports';
import { dayIn, decisionCounts, sponsorAsked } from '@almodeer/domain';
import { ORG_HEADER } from '../src/app';
import { DESIGN_REVIEW } from '../../../packages/db/seed/registers';
import { planId } from '../../../packages/db/seed/plan';
import { baseEnv, code, message } from './helpers';
import { confirmJ1Rules, fact, P, readAndConfirm, startLiving, stopLiving, TODAY, type Living, type Who } from './living-setup';

const here = path.dirname(fileURLToPath(import.meta.url));
const FINANCE = new Uint8Array(readFileSync(path.join(here, '../../e2e/fixtures/finance-costs.xlsx')));
const refused = (e: unknown) => code(e) === 'FORBIDDEN' || code(e) === 'NOT_FOUND';
const PEOPLE = DEMO.people;
let l: Living;
let cookies: Record<string, string>;

async function upload(who: Who, bytes: Uint8Array) {
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(bytes)]), 'finance-costs.xlsx');
  const res = await l.built.app.fetch(
    new Request(`http://localhost:8787/api/projects/${P}/budget/import`, {
      method: 'POST',
      body: form,
      headers: { cookie: cookies[who]!, [ORG_HEADER]: DEMO.org, origin: baseEnv.APP_ORIGIN },
    }),
  );
  return { status: res.status, body: (await res.json()) as { error?: string; file: { key: string; sha256: string; name: string }; headings: string[]; mapping: Record<string, number> } };
}

/** Without the isolates that keep names in their own direction. */
const plain = (s: string) => s.replace(/[\u2066-\u2069]/g, '');

const download = (url: string) => l.built.app.fetch(new Request(`http://localhost:8787${url}`));

beforeAll(async () => {
  l = await startLiving();
  cookies = {};
  for (const who of ['layla', 'hana', 'yousef', 'omar', 'salma'] as const) {
    const res = await l.built.app.fetch(
      new Request('http://localhost:8787/api/auth/dev/sign-in', { method: 'POST', headers: { 'content-type': 'application/json', origin: baseEnv.APP_ORIGIN }, body: JSON.stringify({ email: DEMO.users[who].email }) }),
    );
    cookies[who] = res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  }
  await readAndConfirm(l);
  await confirmJ1Rules(l);
}, 180_000);

afterAll(async () => {
  await stopLiving(l);
});

describe('the budget', () => {
  it('reads "SAR 406,500 spent of SAR 3,600,000, for work worth SAR 374,400 by the budget." on the seed, by the Schedule’s progress', async () => {
    const page = await l.api('layla').budget.page.query({ projectId: P });
    expect([page.plannedMinor, page.spentMinor, page.earnedMinor, page.overLines]).toEqual(['360000000', '40650000', '37440000', 0]);
    expect(page.lines.map((x) => [x.name, x.percent, x.earnedMinor])).toEqual([
      ['Start-up', 100, '12000000'],
      ['Design', 53, '25440000'],
      ['Build and integrate', 0, '0'],
      ['Hosting (Bayan Hosting)', 0, '0'],
      ['Testing', 0, '0'],
      ['Training and go-live', 0, '0'],
      ['Warranty and handover', 0, '0'],
    ]);
    expect(budgetSentence('en', page).replace(/ /g, ' ')).toBe('SAR 406,500 spent of SAR 3,600,000, for work worth SAR 374,400 by the budget.');
    expect(budgetSentence('ar', page)).toBe('أُنفق 406,500\u00a0ريال من أصل 3,600,000\u00a0ريال، مقابل عمل قيمته 374,400\u00a0ريال وفق الميزانية.');
    expect(page.costs.every((c) => c.typedBy === 'Hana Aziz')).toBe(true);
  });

  it('imports finance’s file: the Travel row matches no line and is left out, spent becomes SAR 470,500, and undoing it returns SAR 406,500', async () => {
    const read = await upload('hana', FINANCE);
    expect(read.status).toBe(200);
    expect(read.body.headings).toEqual(['Date', 'Cost line', 'Description', 'Amount (SAR)']);
    expect(read.body.mapping).toEqual({ date: 0, line: 1, description: 2, amount: 3 });
    const input = { projectId: P, file: read.body.file, mapping: read.body.mapping };
    const preview = await l.api('hana').budget.importPreview.query(input);
    expect(preview.rows.map((r) => [r.lineName, r.amountMinor, r.lineId !== null])).toEqual([
      ['Build and integrate', '6400000', true],
      ['Travel', '320000', false],
    ]);
    expect(preview.alreadyImported).toBeNull();
    // A row that matches no line must be given one or left out first.
    await expect(l.api('hana').budget.importApply.mutate({ ...input, choices: {} })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    const applied = await l.api('hana').budget.importApply.mutate({ ...input, choices: { '1': 'leave' } });
    expect([applied.rowsRead, applied.rowsKept]).toEqual([2, 1]);
    const after = await l.api('layla').budget.page.query({ projectId: P });
    expect([after.spentMinor, after.earnedMinor]).toEqual(['47050000', '37440000']);
    expect(budgetSentence('en', after).replace(/ /g, ' ')).toContain('SAR 470,500 spent');
    expect(after.imports).toMatchObject([{ fileName: 'finance-costs.xlsx', rowsRead: 2, rowsKept: 1, importedBy: 'Hana Aziz', totalMinor: '6400000' }]);
    const imported = after.costs.find((c) => c.source === 'import')!;
    expect(imported).toMatchObject({ description: 'Developer tools and licences', incurredOn: '2027-03-07', typedBy: null, importName: 'finance-costs.xlsx' });
    // An imported cost goes only with its import.
    await expect(l.api('hana').budget.removeCost.mutate({ id: imported.id, version: imported.version })).rejects.toSatisfy((e) => code(e) === 'CONFLICT');
    expect((await l.api('hana').budget.importPreview.query(input)).alreadyImported).toMatchObject({ by: 'Hana Aziz' });
    await l.api('hana').budget.undoImport.mutate({ id: applied.id });
    const undone = await l.api('layla').budget.page.query({ projectId: P });
    expect([undone.spentMinor, undone.imports.length, undone.costs.length]).toEqual(['40650000', 0, 3]);
  });

  it('is refused to everyone but the managers: the sponsor, a team member, the client’s representative and the owner without a project role', async () => {
    for (const who of ['omar', 'yousef', 'salma', 'faris'] as const) {
      await expect(l.api(who).budget.page.query({ projectId: P })).rejects.toSatisfy(refused);
      await expect(l.api(who).budget.exportLink.mutate({ projectId: P, format: 'xlsx', language: 'en' })).rejects.toSatisfy(refused);
    }
    for (const who of ['omar', 'yousef', 'salma'] as const) expect((await upload(who, FINANCE)).status).toBe(403);
    const read = await upload('hana', FINANCE);
    await expect(l.api('omar').budget.importApply.mutate({ projectId: P, file: read.body.file, mapping: read.body.mapping, choices: { '1': 'leave' } })).rejects.toSatisfy(refused);
  });

  it('exports to Excel, Word and PDF in both languages, the Excel with money as numbers and the files that open', async () => {
    for (const language of ['en', 'ar'] as const) {
      const xlsx = await download((await l.api('layla').budget.exportLink.mutate({ projectId: P, format: 'xlsx', language })).url);
      expect(xlsx.status).toBe(200);
      expect(decodeURIComponent(xlsx.headers.get('content-disposition') ?? '')).toContain(language === 'en' ? 'QPP Budget 2027-03-10 EN.xlsx' : 'QPP الميزانية 2027-03-10 AR.xlsx');
      const book = readXlsx(new Uint8Array(await xlsx.arrayBuffer()));
      expect(book.ok).toBe(true);
      if (!book.ok) return;
      const lines = book.sheets[0]!.rows.map((r) => r.map((c) => c.value));
      expect(lines[2]!.slice(3, 5)).toEqual([480000, 288000]);
      for (const format of ['docx', 'pdf'] as const) {
        const file = await download((await l.api('hana').budget.exportLink.mutate({ projectId: P, format, language })).url);
        expect(file.status, `${format} ${language}`).toBe(200);
        const bytes = new Uint8Array(await file.arrayBuffer());
        expect(String.fromCharCode(...bytes.slice(0, 4))).toBe(format === 'docx' ? 'PK\u0003\u0004' : '%PDF');
      }
    }
  }, 120_000);

  it('puts in Word, in both languages, the very SVG of budget against work done that packages/charts draws for the page’s figures in the page’s words', async () => {
    const page = await l.api('layla').budget.page.query({ projectId: P });
    // Within the budget, so no "Over budget by"; the page has no forecast to completion to draw.
    expect([page.plannedMinor, page.spentMinor, page.earnedMinor]).toEqual(['360000000', '40650000', '37440000']);
    for (const language of ['en', 'ar'] as const) {
      const b = messages(language).money.budget;
      const money = (minor: string) => formatMoneyMinor(language, minor, page.digits, page.currency);
      const sentence = budgetSentence(language, page);
      // Drawn straight by packages/charts, as Plan → Budget draws it, at an A4 page's width.
      const drawn = budgetForecastSvg({
        plannedMinor: page.plannedMinor,
        spentMinor: page.spentMinor,
        earnedMinor: page.earnedMinor,
        forecastMinor: null,
        width: 640,
        words: {
          spent: interpolate(b.spentLabel, { amount: money(page.spentMinor) }),
          earned: interpolate(b.earnedLabel, { amount: money(page.earnedMinor) }),
          budget: interpolate(b.budgetLabel, { amount: money(page.plannedMinor) }),
          forecast: null,
          over: null,
        },
        title: sentence,
        dir: language === 'ar' ? 'rtl' : 'ltr',
      });
      const file = await download((await l.api('layla').budget.exportLink.mutate({ projectId: P, format: 'docx', language })).url);
      expect(file.status).toBe(200);
      const chart = readDocxLayout(new Uint8Array(await file.arrayBuffer())).pictures[0]!;
      // In Arabic it is the drawing's picture alone (officeSvg in exports/render.ts).
      expect(chart.svg).toBe(language === 'ar' ? null : drawn.svg);
      expect(Buffer.from(chart.png!).equals(await l.built.pdf.png(drawn.svg, drawn.width, drawn.height))).toBe(true);
      expect(chart.alt).toBe(sentence);
    }
  }, 120_000);
});

describe('decisions', () => {
  it('the seeded decision is to look back on today, and the two questions asked of the sponsor (step 3c) are not the project manager’s to make; who reads it follows who is involved', async () => {
    const log = await l.api('layla').decisions.list.query({ projectId: P });
    expect(log.canDecide).toBe(true);
    const review = log.decisions.find((d) => d.id === DESIGN_REVIEW.id)!;
    expect(review).toMatchObject({ status: 'decided', toLookBack: true, chosen: { id: 'workshop', label: 'One review workshop with the client' }, decidedBy: 'Layla Haddad' });
    const counts = decisionCounts(log.decisions, log.today);
    expect(counts).toEqual({ toMake: 0, withSponsor: 2, toLookBack: 1, late: 0 });
    const reader = { decides: log.canDecide, sponsor: sponsorAsked(log.decisions) };
    expect(plain(decisionSentence('en', counts, reader, log.decisions.length))).toBe('No decision is yours to make. 2 wait for Omar Saleh’s answer. 1 to look back on.');
    expect(plain(decisionSentence('ar', counts, reader, log.decisions.length))).toBe('لا قرار بانتظارك. قراران بانتظار إجابة Omar Saleh. قرار واحد للمراجعة.');
    // The open ones first, by the day to decide by.
    expect(log.decisions.map((d) => [d.status, d.decideBy])).toEqual([['open', '2027-03-15'], ['open', '2027-03-24'], ['decided', review.decideBy]]);
    // What it rested on: the client's review was to finish on 28 February, has not begun, and waits for two late pieces.
    const page = await l.api('layla').decisions.get.query({ projectId: P, id: DESIGN_REVIEW.id });
    expect(page.task).toMatchObject({ finish: '2027-02-28', percent: 0, doneOn: null, status: 'not_started' });
    // And what that puts at stake: the first dated milestone that waits for it.
    expect(page.rests).toMatchObject({
      name: 'Client review of the design', started: false, due: '2027-02-28', days: { now: 10, first: 10 },
      next: { name: 'Solution design accepted', milestone: true, due: '2027-03-07', lands: expect.any(String), doneOn: null },
    });
    expect(page.changed).toEqual([
      {
        kind: 'passed',
        taskId: page.task!.id,
        field: 'finish',
        on: '2027-02-28',
        name: 'Client review of the design',
        heldUpBy: [
          { taskId: planId('sdd'), name: 'Write the solution design document', owners: ['Yousef Karim'], daysLate: 24 },
          { taskId: planId('ux'), name: 'UX design and clickable prototype', owners: ['Dana Yassin'], daysLate: 28 },
        ],
      },
    ]);
    // Somebody of the team reads the decision, and isn't asked to look back on it.
    expect((await l.api('yousef').decisions.list.query({ projectId: P })).decisions.find((d) => d.id === DESIGN_REVIEW.id)).toMatchObject({ status: 'decided', toLookBack: false });
    expect((await l.api('omar').decisions.list.query({ projectId: P })).decisions.map((d) => d.id)).not.toContain(DESIGN_REVIEW.id);
    for (const who of ['salma', 'rami', 'faris'] as const) expect((await l.api(who).decisions.list.query({ projectId: P })).decisions).toEqual([]);
  });

  it('the co-manager records a decision and asks Deputy for options; only the project manager decides, with a reason, and the evidence is kept', async () => {
    const created = await l.api('hana').decisions.create.mutate({
      projectId: P,
      question: 'Which company hosts the production environment?',
      context: null,
      decideBy: '2027-03-15',
      taskId: planId('hosting'),
      involved: [PEOPLE.yousef],
      options: [],
    });
    await l.api('hana').decisions.askDeputy.mutate({ id: created.id, language: 'en' });
    await l.built.worker.drain();
    const page = await l.api('hana').decisions.get.query({ projectId: P, id: created.id });
    expect(page.options.map((o) => [o.origin, o.label])).toEqual([
      ['deputy', 'Wait for Qamar’s written approval of Bayan Hosting'],
      ['deputy', 'Start the environment with Bayan Hosting now'],
      ['deputy', 'Line up a second hosting company'],
    ]);
    expect(page.options.every((o) => (o.cites ?? []).length > 0)).toBe(true);
    expect(page.deputy).toMatchObject({ questions: ['Has the Client already approved Bayan Hosting in writing?'], kept: 4, dropped: 0, handWritten: true });
    expect(page.canDecide).toBe(false);
    await l.api('hana').decisions.addOption.mutate({ id: created.id, version: page.decision.version, label: 'Host it in our own data centre', consequence: null });
    const ready = await l.api('layla').decisions.get.query({ projectId: P, id: created.id });
    expect(ready.canDecide).toBe(true);
    const option = ready.options[1]!;
    const decide = (who: Who, reason: string) =>
      l.api(who).decisions.decide.mutate({ id: created.id, version: ready.decision.version, optionId: option.id, reason, agreedWith: [PEOPLE.yousef], lookBackOn: '2027-04-15', language: 'en' });
    await expect(decide('hana', 'Keeps the date.')).rejects.toSatisfy(refused);
    await expect(decide('layla', '   ')).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    await decide('layla', 'The written approval is a formality for Qamar, and the deadline is close.');
    const decided = await l.api('layla').decisions.get.query({ projectId: P, id: created.id });
    expect(decided.decision).toMatchObject({ status: 'decided', chosen: { id: option.id }, decidedBy: 'Layla Haddad', decidedOn: TODAY, lookBackOn: '2027-04-15', agreed: [{ name: 'Yousef Karim' }] });
    expect(decided.changed).toEqual([]);
    expect(decided.task).toMatchObject({ name: 'Production environment ready', percent: 0 });
    // Yousef, who is involved, reads it; Omar and the client's representative do not.
    expect((await l.api('yousef').decisions.get.query({ projectId: P, id: created.id })).decision.question).toBe('Which company hosts the production environment?');
    await expect(l.api('omar').decisions.get.query({ projectId: P, id: created.id })).rejects.toSatisfy(refused);
    await expect(l.api('salma').decisions.get.query({ projectId: P, id: created.id })).rejects.toSatisfy(refused);
  });

  it('is recorded on the day it was made, between the day it was asked and today', async () => {
    const created = await l.api('layla').decisions.create.mutate({
      projectId: P, question: 'Do we train the clinic staff in groups of eight?', context: null, decideBy: null, taskId: null, involved: [], options: [{ label: 'Yes', consequence: null }, { label: 'No', consequence: null }],
    });
    // Asked on Friday 5 March, answered on the phone on Monday 8 March, and recorded on Wednesday 10 March.
    await l.owner.query("update decision set raised_on = '2027-03-05' where id = $1", [created.id]);
    const { decision, options } = await l.api('layla').decisions.get.query({ projectId: P, id: created.id });
    const on = (decidedOn: string | null) =>
      l.api('layla').decisions.decide.mutate({ id: created.id, version: decision.version, optionId: options[0]!.id, reason: 'Agreed on the phone.', agreedWith: [], lookBackOn: null, decidedOn, language: 'en' });
    await expect(on('2027-03-11')).rejects.toSatisfy((e) => message(e) === 'decidedAhead');
    await expect(on('2027-03-04')).rejects.toSatisfy((e) => message(e) === 'decidedBeforeRaised');
    await on('2027-03-08');
    expect((await l.api('layla').decisions.get.query({ projectId: P, id: created.id })).decision).toMatchObject({ status: 'decided', decidedOn: '2027-03-08', decidedBy: 'Layla Haddad' });
  });

  it('either manager sees Deputy at work on a decision whoever asked, and asking again while it works queues nothing more', async () => {
    const created = await l.api('layla').decisions.create.mutate({ projectId: P, question: 'Which hosting company do we name in the handbook?', context: null, decideBy: null, taskId: null, involved: [], options: [] });
    await l.api('layla').decisions.askDeputy.mutate({ id: created.id, language: 'en' });
    expect((await l.api('hana').decisions.get.query({ projectId: P, id: created.id })).deputy).toMatchObject({ running: true });
    await l.api('hana').decisions.askDeputy.mutate({ id: created.id, language: 'en' });
    const runs = async () => Number((await l.owner.query("select count(*)::int as n from job where subject_id = $1 and kind = 'decision_options'", [created.id])).rows[0].n);
    expect(await runs()).toBe(1);
    await l.built.worker.drain();
    expect((await l.api('hana').decisions.get.query({ projectId: P, id: created.id })).deputy).toMatchObject({ running: false });
    // Once it has answered, either may ask again.
    await l.api('hana').decisions.askDeputy.mutate({ id: created.id, language: 'en' });
    expect(await runs()).toBe(2);
    await l.built.worker.drain();
  });

  it('gives Deputy the contract’s next dates from the project’s own day, not the machine’s or the UTC day', async () => {
    // A time zone whose day is not the UTC day right now: fourteen hours ahead from 10:00 UTC, eleven behind before.
    const zone = new Date().getUTCHours() >= 10 ? 'Pacific/Kiritimati' : 'Pacific/Pago_Pago';
    const [local, utc] = [dayIn(zone, new Date()), dayIn('UTC', new Date())];
    expect(local).not.toBe(utc);
    const pinned = l.env.ALMODEER_TODAY;
    const was = (await l.owner.query('select time_zone from project where id = $1', [P])).rows[0].time_zone as string;
    await l.owner.query('update project set time_zone = $2 where id = $1', [P, zone]);
    l.setToday(undefined);
    let given = '';
    l.answering.set('decision_options', ({ documents }) => {
      given = documents;
      return { options: [], questions: [] };
    });
    try {
      // A date on the earlier of the two days: past where the project's day is the later one, and still to come where it is the earlier one.
      const label = 'Name the hosting company';
      const on = local < utc ? local : utc;
      const rule = await l.api('layla').dates.save.mutate({
        projectId: P,
        rule: { mode: 'once', label, owedBy: 'supplier', source: 'manager', factId: null, anchor: { kind: 'date', on }, offset: { n: 0, unit: 'calendar_days', direction: 'after' }, every: null, firstOn: null, untilOn: null, event: null, onSilence: 'nothing', silenceFactId: null, remindDays: 2 },
      });
      const created = await l.api('layla').decisions.create.mutate({ projectId: P, question: 'Which hosting company do we take?', context: null, decideBy: null, taskId: null, involved: [], options: [] });
      await l.api('layla').decisions.askDeputy.mutate({ id: created.id, language: 'en' });
      await l.built.worker.drain();
      expect(given).toContain('Which hosting company do we take?');
      expect(given.includes(`${label}: next date ${on}`)).toBe(local < utc);
      await l.api('layla').dates.stop.mutate({ id: rule.id, version: rule.version });
    } finally {
      l.answering.delete('decision_options');
      await l.owner.query('update project set time_zone = $2 where id = $1', [P, was]);
      l.setToday(pinned);
    }
  });

  it('a reader who is not a manager reads only the sources they may: facts and tasks, and entries and decisions they read; never the reading’s issues, its answers or the contract’s dates, on the page, in the log or in the export', async () => {
    const hidden = { finding: 'Hosting approval has no date', answer: 'Who approves the hosting company?', due: 'Progress report due date (6.2)', entry: 'Scope disputes because Annex A is missing.', decision: 'Who signs the hosting contract?' };
    const design = await fact(l, 'deliverable', 'Solution design document');
    const finding = (await l.api('layla').reading.findings.query({ projectId: P }))[0] as { id: string };
    const entry = async (title: string, owner: string) =>
      (
        await l.owner.query(
          `insert into register_entry (id, org_id, project_id, kind, title, owner_person_id, status, raised_on, fields, state, origin, created_by, confirmed_by)
           values (gen_random_uuid(), $1, $2, 'risk', $3, $4, 'open', $5, '{"likelihood": null, "impact": null, "cause": null, "effect": null, "response": null, "earlySign": null}', 'confirmed', 'manager', $6, $6) returning id`,
          [DEMO.org, P, title, owner, TODAY, DEMO.users.layla.id],
        )
      ).rows[0].id as string;
    const yours = await entry('The hosting company is not approved in time.', PEOPLE.yousef);
    const theirs = await entry(hidden.entry, PEOPLE.layla);
    const notInvolved = await l.api('hana').decisions.create.mutate({ projectId: P, question: hidden.decision, context: null, decideBy: null, taskId: null, involved: [], options: [] });
    const created = await l.api('hana').decisions.create.mutate({ projectId: P, question: 'Do we start the environment before the approval?', context: null, decideBy: null, taskId: planId('hosting'), involved: [PEOPLE.yousef], options: [] });
    const cites = [
      { kind: 'fact', id: design.id, label: 'Solution design document' },
      { kind: 'task', id: planId('hosting'), label: 'Production environment ready' },
      { kind: 'entry', id: yours, label: 'The hosting company is not approved in time.' },
      { kind: 'decision', id: DESIGN_REVIEW.id, label: DESIGN_REVIEW.question },
      { kind: 'finding', id: finding.id, label: hidden.finding },
      { kind: 'answer', id: '01a2309f-0000-7000-8000-0000000000b1', label: hidden.answer },
      { kind: 'due', id: '01a2309f-0000-7000-8000-0000000000b2', label: hidden.due },
      { kind: 'entry', id: theirs, label: hidden.entry },
      { kind: 'decision', id: notInvolved.id, label: hidden.decision },
    ];
    await l.owner.query('update decision set options = $2 where id = $1', [created.id, JSON.stringify([{ id: 'deputy-1', label: 'Start now', origin: 'deputy', consequence: 'The environment starts as planned.', why: 'The deadline is close.', cites }])]);
    const kinds = (o: { cites?: { kind: string; label: string }[] }) => (o.cites ?? []).map((c) => c.label);
    expect(kinds((await l.api('hana').decisions.get.query({ projectId: P, id: created.id })).options[0]!)).toEqual(cites.map((c) => c.label));
    const shown = ['Solution design document', 'Production environment ready', 'The hosting company is not approved in time.', DESIGN_REVIEW.question];
    const page = await l.api('yousef').decisions.get.query({ projectId: P, id: created.id });
    expect(kinds(page.options[0]!)).toEqual(shown);
    // Decided, its chosen option carries the same sources in the log.
    const ready = await l.api('layla').decisions.get.query({ projectId: P, id: created.id });
    await l.api('layla').decisions.decide.mutate({ id: created.id, version: ready.decision.version, optionId: 'deputy-1', reason: 'The deadline is close.', agreedWith: [], lookBackOn: null, language: 'en' });
    const logged = (await l.api('yousef').decisions.list.query({ projectId: P })).decisions.find((d) => d.id === created.id)!;
    expect(kinds(logged.chosen!)).toEqual(shown);
    expect(kinds((await l.api('layla').decisions.list.query({ projectId: P })).decisions.find((d) => d.id === created.id)!.chosen!)).toEqual(cites.map((c) => c.label));
    // The decision log's file follows the reader.
    const sources = async (who: Who) => {
      const book = readXlsx(new Uint8Array(await (await download((await l.api(who).decisions.exportLink.mutate({ projectId: P, format: 'xlsx', language: 'en' })).url)).arrayBuffer()));
      if (!book.ok) throw new Error('unreadable');
      return JSON.stringify(book.sheets.map((sh) => sh.rows.map((r) => r.map((c) => c.value))));
    };
    const yousefFile = await sources('yousef');
    for (const words of Object.values(hidden)) expect(yousefFile, words).not.toContain(words);
    for (const words of shown) expect(yousefFile, words).toContain(words);
    const laylaFile = await sources('layla');
    for (const words of Object.values(hidden)) expect(laylaFile, words).toContain(words);
  });

  it('records how the seeded decision turned out: worse than expected drafts a lesson, which a manager confirms', async () => {
    const before = await l.api('layla').decisions.get.query({ projectId: P, id: DESIGN_REVIEW.id });
    await expect(l.api('yousef').decisions.recordOutcome.mutate({ id: DESIGN_REVIEW.id, version: before.decision.version, outcome: 'worse', note: null })).rejects.toSatisfy(refused);
    const out = await l.api('hana').decisions.recordOutcome.mutate({
      id: DESIGN_REVIEW.id,
      version: before.decision.version,
      outcome: 'worse',
      note: 'The workshop ran over two days and comments kept arriving afterwards.',
    });
    expect(out.lessonId).not.toBeNull();
    const after = await l.api('layla').decisions.get.query({ projectId: P, id: DESIGN_REVIEW.id });
    expect(after.decision).toMatchObject({ outcome: 'worse', outcomeOn: TODAY, toLookBack: false });
    expect(after.lesson).toMatchObject({ id: out.lessonId, state: 'draft', title: DESIGN_REVIEW.question });
    // A draft counts nowhere until confirmed.
    expect((await l.api('layla').registers.entries.query({ projectId: P, view: 'lessons' })).entries).toEqual([]);
    await l.api('hana').registers.confirm.mutate({ table: 'register_entry', id: after.lesson!.id, version: after.lesson!.version });
    const lessons = (await l.api('layla').registers.entries.query({ projectId: P, view: 'lessons' })).entries;
    expect(lessons.map((e) => [e.label, e.raisedOn, (e.fields as { whatHappened: string }).whatHappened])).toEqual([['L1', TODAY, 'The workshop ran over two days and comments kept arriving afterwards.']]);
  });

  it('exports the decision log as each reader may read it, in both languages', async () => {
    for (const [who, language] of [['layla', 'en'], ['yousef', 'ar']] as const) {
      const xlsx = await download((await l.api(who).decisions.exportLink.mutate({ projectId: P, format: 'xlsx', language })).url);
      const book = readXlsx(new Uint8Array(await xlsx.arrayBuffer()));
      expect(book.ok).toBe(true);
      if (!book.ok) return;
      const questions = book.sheets[0]!.rows.slice(1).map((r) => r[0]!.value);
      expect(questions).toContain(DESIGN_REVIEW.question);
      if (who === 'yousef') expect(questions.every((q) => typeof q === 'string')).toBe(true);
    }
    await expect(l.api('salma').decisions.exportLink.mutate({ projectId: P, format: 'pdf', language: 'en' })).rejects.toSatisfy(refused);
  });
});

describe('issues decided with options worded by code, slips and risks raised from a consequence', () => {
  type Finding = { id: string; title: string; status: string; version: number };
  const finding = async (title: string) => (await l.api('layla').reading.findings.query({ projectId: P })).find((f: Finding) => f.title === title) as Finding;
  const reopen = async (title: string) => {
    const f = await finding(title);
    if (f.status !== 'open') await l.api('layla').reading.setFinding.mutate({ findingId: f.id, version: f.version, status: 'open' });
    return finding(title);
  };

  it('"Decide this issue" words the two rhythms and the two dates from the quotes, each option citing both clauses; any other issue is the managers’ or Deputy’s to give options', async () => {
    const rhythms = await reopen('Two reporting rhythms');
    const opened = await l.api('hana').decisions.fromIssue.mutate({ projectId: P, findingId: rhythms.id, language: 'en' });
    // Asked again, the decision already open on it is the one returned.
    expect((await l.api('layla').decisions.fromIssue.mutate({ projectId: P, findingId: rhythms.id, language: 'ar' })).id).toBe(opened.id);
    const page = await l.api('layla').decisions.get.query({ projectId: P, id: opened.id });
    expect(page.decision).toMatchObject({ kind: 'general', question: 'Two reporting rhythms', status: 'open' });
    expect(page.issue).toMatchObject({ kind: 'finding', id: rhythms.id, title: 'Two reporting rhythms', open: true });
    expect(page.options.map((o) => [o.id, o.origin, o.coded, o.words])).toEqual(
      ['keep_both', 'two_weekly', 'monthly'].map((id) => [id, 'code', true, { twoWeekly: '6.2', monthly: 'B.3', client: 'Qamar Health Cluster' }]),
    );
    for (const o of page.options) expect(o.cites!.map((c) => [c.kind, c.label])).toEqual([['clause', '6.2'], ['clause', 'B.3']]);
    expect(page.options[1]!.consequence).toBe('Clause B.3 asks for monthly progress to the steering committee. Using the two-weekly report for it means asking Qamar Health Cluster to agree.'.replace('B.3', '\u2068B.3\u2069').replace('Qamar Health Cluster', '\u2068Qamar Health Cluster\u2069'));
    // Options worded by code are code's alone to change.
    await expect(l.api('hana').decisions.removeOption.mutate({ id: opened.id, version: page.decision.version, optionId: 'keep_both' })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');

    const dates = await reopen('Two dates for the testing release');
    const datesPage = await l.api('layla').decisions.get.query({ projectId: P, id: (await l.api('layla').decisions.fromIssue.mutate({ projectId: P, findingId: dates.id, language: 'en' })).id });
    expect(datesPage.options.map((o) => [o.id, o.words?.date ?? null, o.words?.clause ?? null])).toEqual([
      ['first_date', '2027-06-15', '4.3'],
      ['second_date', '2027-06-22', 'B.2'],
      ['confirm_date', null, null],
    ]);

    // A gap is no contradiction for code to word: its options come from the managers or Deputy.
    const gap = await reopen('Annex A is missing');
    const gapPage = await l.api('layla').decisions.get.query({ projectId: P, id: (await l.api('layla').decisions.fromIssue.mutate({ projectId: P, findingId: gap.id, language: 'en' })).id });
    expect(gapPage.options).toEqual([]);
    await expect(l.api('yousef').decisions.fromIssue.mutate({ projectId: P, findingId: gap.id, language: 'en' })).rejects.toSatisfy(refused);

    // Deciding fills nothing in the reading by itself; the manager settles the issue with the decision's words.
    await l.api('layla').decisions.decide.mutate({ id: opened.id, version: page.decision.version, optionId: 'two_weekly', reason: 'One report serves both, if Qamar agrees.', agreedWith: [], lookBackOn: null, language: 'en' });
    expect((await finding('Two reporting rhythms')).status).toBe('open');
    await l.api('layla').reading.setFinding.mutate({ findingId: rhythms.id, version: (await finding('Two reporting rhythms')).version, status: 'resolved', note: 'Decided: one report every two weeks.' });
    expect((await l.api('layla').decisions.get.query({ projectId: P, id: opened.id })).issue).toMatchObject({ open: false });
    // A settled issue is decided no more until it is reopened.
    await expect(l.api('layla').decisions.fromIssue.mutate({ projectId: P, findingId: rhythms.id, language: 'en' })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
  });

  it('a will-miss check-in opens a slip decision once, involving its owner, with what code reads beside it; moving the date takes the new date and looks back the day after', async () => {
    await l.api('yousef').commitments.checkIn.mutate({ projectId: P, taskId: planId('m3'), personId: PEOPLE.yousef, confidence: 'will_miss' });
    // A team member's step opens nothing; the managers' does, once.
    await expect(l.api('yousef').dates.prepare.mutate({ projectId: P })).rejects.toSatisfy(refused);
    expect((await l.api('hana').dates.prepare.mutate({ projectId: P })).slips).toBe(1);
    expect((await l.api('layla').dates.prepare.mutate({ projectId: P })).slips).toBe(0);
    const missing = async () => (await l.api('layla').matters.list.query({ projectId: P })).matters.filter((m) => m.kind === 'will_miss').map((m) => ({ said: m.said, decisionId: m.decisionId }));
    const slip = (await l.api('layla').decisions.list.query({ projectId: P })).decisions.find((d) => d.kind === 'slip')!;
    expect(await missing()).toEqual([{ said: { name: 'Yousef Karim', on: TODAY }, decisionId: slip.id }]);
    expect(slip).toMatchObject({ question: 'Integration complete', status: 'open', involved: [{ name: 'Yousef Karim' }] });
    const page = await l.api('layla').decisions.get.query({ projectId: P, id: slip.id });
    expect(page.options.map((o) => [o.id, o.coded])).toEqual([
      ['move_date', true],
      ['change_plan', true],
      ['accept_slip', true],
    ]);
    expect(page.slip).toMatchObject({ saidBy: 'Yousef Karim', saidOn: TODAY, deadline: { on: '2027-04-30', source: 'Annex B, M3' } });
    // Who waits on it and the critical path are the commitments' own figures.
    const m3 = (await l.api('layla').commitments.list.query({ projectId: P })).commitments.find((c: { taskId: string }) => c.taskId === planId('m3'))!;
    expect([page.slip!.waiting, page.slip!.critical]).toEqual([m3.downstream, m3.critical]);
    // Its owner reads it; the sponsor, not involved, does not.
    expect((await l.api('yousef').decisions.get.query({ projectId: P, id: slip.id })).slip).toMatchObject({ saidBy: 'Yousef Karim' });
    await expect(l.api('omar').decisions.get.query({ projectId: P, id: slip.id })).rejects.toSatisfy(refused);
    await expect(l.api('hana').decisions.addOption.mutate({ id: slip.id, version: page.decision.version, label: 'Ask for help', consequence: null })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    // The sponsor is never named on a slip: the refusal is one the app words.
    const sponsorOnSlip = (e: unknown) => code(e) === 'BAD_REQUEST' && message(e) === 'sponsorOnSlip';
    await expect(
      l.api('layla').decisions.update.mutate({ id: slip.id, version: page.decision.version, question: slip.question, context: null, decideBy: null, taskId: planId('m3'), involved: [PEOPLE.yousef, PEOPLE.omar] }),
    ).rejects.toSatisfy(sponsorOnSlip);
    await expect(
      l.api('layla').decisions.decide.mutate({ id: slip.id, version: page.decision.version, optionId: 'accept_slip', reason: 'It lands late.', agreedWith: [PEOPLE.omar], lookBackOn: null, language: 'en' }),
    ).rejects.toSatisfy(sponsorOnSlip);
    const move = (newDueOn: string | null) =>
      l.api('layla').decisions.decide.mutate({ id: slip.id, version: page.decision.version, optionId: 'move_date', reason: 'The interface specification of the hospital information system is late.', agreedWith: [], lookBackOn: null, newDueOn, language: 'en' });
    await expect(move(null)).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    await move('2027-05-14');
    const decided = await l.api('layla').decisions.get.query({ projectId: P, id: slip.id });
    expect(decided.decision).toMatchObject({ status: 'decided', newDueOn: '2027-05-14', lookBackOn: '2027-05-15' });
    // Today asks no more about what has been decided, and the same check-in opens no second slip.
    expect(await missing()).toEqual([]);
    expect((await l.api('layla').dates.prepare.mutate({ projectId: P })).slips).toBe(0);
    // The sponsor's own will-miss opens a slip that involves no one: the sponsor reads no slip, not even that one.
    await l.owner.query('insert into task_assignment (id, org_id, project_id, task_id, person_id) values (gen_random_uuid(), $1, $2, $3, $4)', [DEMO.org, P, planId('handover'), PEOPLE.omar]);
    await l.api('omar').commitments.checkIn.mutate({ projectId: P, taskId: planId('handover'), personId: PEOPLE.omar, confidence: 'will_miss' });
    expect((await l.api('layla').dates.prepare.mutate({ projectId: P })).slips).toBe(1);
    const own = (await l.api('layla').decisions.list.query({ projectId: P })).decisions.find((d) => d.kind === 'slip' && d.taskId === planId('handover'))!;
    expect(own.involved).toEqual([]);
    expect((await l.api('omar').decisions.list.query({ projectId: P })).decisions.filter((d) => d.kind === 'slip')).toEqual([]);

    // The late work is done: the question closes by itself with the day it was done, nobody decides it, and it is open again where the work isn't done after all.
    const layla = l.api('layla');
    const found = async () => (await layla.decisions.list.query({ projectId: P })).decisions.find((d) => d.id === own.id)!;
    const tell = async (status: 'done' | 'not_started') => {
      const task = (await layla.plan.get.query({ projectId: P })).tasks.find((t) => t.id === own.taskId)!;
      await layla.tasks.updateProgress.mutate({ taskId: task.id, version: task.version, status });
    };
    await tell('done');
    expect(await found()).toMatchObject({ status: 'closed', closedOn: TODAY, decidedOn: null, late: false });
    const shut = await layla.decisions.get.query({ projectId: P, id: own.id });
    expect([shut.decision.status, shut.canDecide]).toEqual(['closed', false]);
    await expect(layla.decisions.decide.mutate({ id: own.id, version: shut.decision.version, optionId: 'accept_slip', reason: 'It lands late.', agreedWith: [], lookBackOn: null, language: 'en' })).rejects.toSatisfy((e) => message(e) === 'workDone');
    expect((await layla.dates.prepare.mutate({ projectId: P })).slips).toBe(0);
    await tell('not_started');
    expect(await found()).toMatchObject({ status: 'open', closedOn: null });
  });

  it('"Raise a risk from this consequence" drafts a risk linked to the decision, which a manager confirms', async () => {
    const hosting = (await l.api('layla').decisions.list.query({ projectId: P })).decisions.find((d) => d.question === 'Which company hosts the production environment?')!;
    const page = await l.api('hana').decisions.get.query({ projectId: P, id: hosting.id });
    expect(page.canRaiseRisk).toBe(true);
    const option = page.options.find((o) => o.consequence)!;
    await expect(l.api('yousef').decisions.raiseRisk.mutate({ id: hosting.id, optionId: option.id, title: 'A risk', language: 'en' })).rejects.toSatisfy(refused);
    const raised = await l.api('hana').decisions.raiseRisk.mutate({ id: hosting.id, optionId: option.id, title: option.consequence!.slice(0, 300), language: 'en' });
    const after = await l.api('layla').decisions.get.query({ projectId: P, id: hosting.id });
    expect(after.risks).toEqual([expect.objectContaining({ id: raised.id, state: 'draft', title: option.consequence!.slice(0, 300), label: null })]);
    const risks = await l.api('layla').registers.entries.query({ projectId: P, view: 'risks' });
    const draft = risks.drafts.find((e) => e.id === raised.id)!;
    expect((draft.fields as { effect: string }).effect).toBe(option.consequence);
    expect(risks.entries.some((e) => e.id === raised.id)).toBe(false);
    await l.api('layla').registers.confirm.mutate({ table: 'register_entry', id: raised.id, version: after.risks[0]!.version });
    expect((await l.api('layla').decisions.get.query({ projectId: P, id: hosting.id })).risks[0]).toMatchObject({ state: 'confirmed', label: expect.stringMatching(/^R\d+$/) });
    // An open decision raises none.
    const open = await l.api('layla').decisions.create.mutate({ projectId: P, question: 'Who chairs the steering committee?', context: null, decideBy: null, taskId: null, involved: [], options: [{ label: 'Our sponsor', consequence: 'The client sees our sponsor at every meeting.' }] });
    await expect(l.api('layla').decisions.raiseRisk.mutate({ id: open.id, optionId: 'manager-1', title: 'A risk', language: 'en' })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
  });
});

describe('client requests and change requests', () => {
  let training: string;

  it('the co-manager records the training request: assess by 24 March 2027 by clause 10.1; Deputy reads it as a change, quoting 2.3 and 2.4', async () => {
    const recorded = await l.api('hana').changes.record.mutate({
      projectId: P,
      request: 'Please train 60 of our staff as trainers before go-live.',
      receivedOn: TODAY,
      fromPersonId: PEOPLE.salma,
      origin: 'client',
      language: 'en',
    });
    training = recorded.id;
    expect([recorded.number, recorded.assessBy]).toEqual([1, '2027-03-24']);
    await l.built.worker.drain();
    const page = await l.api('hana').changes.get.query({ projectId: P, id: training });
    expect(page.request).toMatchObject({ label: 'CR-1', status: 'assessing', assessBy: '2027-03-24', assessRule: { clause: '10.1' }, from: { name: 'Salma Rahman' } });
    // The clause counts working days, so what is left is counted on them too.
    expect(page.daysLeft).toEqual({ n: 10, unit: 'working_days' });
    expect(page.reading).toMatchObject({ reading: 'change', handWritten: true, dropped: 0 });
    expect(page.reading!.relied.map((q) => q.clauseRef)).toEqual(['2.3', '2.4']);
    expect(page.reading!.procedure.map((q) => q.clauseRef)).toEqual(['10.1', '10.2']);
    expect(page.decisions[0]!.options.map((o) => [o.id, o.coded])).toEqual([
      ['in_scope', true],
      ['change', true],
      ['ask_client', true],
    ]);
    expect(page.scope.length).toBeGreaterThan(0);
    expect(page.canDecide).toBe(false);
  });

  it('the project manager treats it as a change: its change request is composed, approved once its three effects are written, sent and signed', async () => {
    const page = await l.api('layla').changes.get.query({ projectId: P, id: training });
    const decision = page.decisions[0]!;
    await expect(
      l.api('hana').decisions.decide.mutate({ id: decision.id, version: decision.version, optionId: 'change', reason: 'x', agreedWith: [], lookBackOn: null, language: 'en' }),
    ).rejects.toSatisfy(refused);
    const decided = await l.api('layla').decisions.decide.mutate({
      id: decision.id,
      version: decision.version,
      optionId: 'change',
      reason: 'Clause 2.3 covers forty trainers; twenty more is added work.',
      agreedWith: [],
      lookBackOn: null,
      language: 'en',
    });
    expect(decided.documentId).not.toBeNull();
    let doc = (await l.api('hana').changes.get.query({ projectId: P, id: training })).document!;
    expect(doc).toMatchObject({ status: 'draft', gaps: ['scope', 'dates', 'fee'], actions: { approve: false } });
    expect(doc.change).toBe('Training 60 Client staff as trainers before go-live, in place of the forty (40) in clause 2.3.');
    expect(doc.doc.sections.map((s) => s.heading)).toEqual(['The request', 'Why it is a change', 'The change', 'Effect on scope, dates and fee', 'How changes are agreed', 'Signature']);
    await expect(l.api('layla').changes.approve.mutate({ id: doc.id, version: doc.version })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    await l.api('hana').changes.editDocument.mutate({
      id: doc.id,
      version: doc.version,
      change: doc.change,
      effects: { scope: 'Twenty more Client staff trained as trainers.', dates: 'None: the training fits before go-live.', fee: 'SAR 48,000.00' },
    });
    doc = (await l.api('layla').changes.get.query({ projectId: P, id: training })).document!;
    await expect(l.api('hana').changes.approve.mutate({ id: doc.id, version: doc.version })).rejects.toSatisfy(refused);
    const approved = await l.api('layla').changes.approve.mutate({ id: doc.id, version: doc.version });
    for (const format of ['docx', 'pdf'] as const) {
      const file = await download((await l.api('layla').changes.documentLink.mutate({ id: doc.id, format, language: 'ar' })).url);
      expect(file.status).toBe(200);
    }
    const copied = (await l.api('layla').changes.documentText.mutate({ id: doc.id, language: 'en' })).text;
    // The project manager's own copy carries the quotes, isolated so each keeps its own direction.
    expect(copied).toContain('Clause 2.3: “\u2068train up to forty (40) Client staff as trainers before Go-live\u2069”');
    expect(copied).toContain('Fee: SAR 48,000.00');
    const sent = await l.api('layla').changes.markSent.mutate({ id: doc.id, version: approved.version, sentOn: TODAY, share: [] });
    expect((await l.api('layla').changes.list.query({ projectId: P })).log.find((x) => x.id === training)!.status).toBe('sent');
    // It needs Salma on her Today until she has signed it, and nobody else.
    const toSign = async (who: 'salma' | 'omar') => (await l.api(who).matters.list.query({ projectId: P })).matters.flatMap((m) => (m.kind === 'sign' ? [m.paper] : []));
    expect([await toSign('salma'), await toSign('omar')]).toEqual([[{ id: doc.id, title: expect.any(String), sentOn: TODAY }], []]);
    await l.api('layla').changes.outcome.mutate({ id: doc.id, version: sent.version, outcome: 'signed', on: TODAY });
    expect(await toSign('salma')).toEqual([]);
    // Salma, of the party it is addressed to, reads it under Sent with each quote as its clause number only.
    const shared = (await l.api('salma').outgoing.list.query({ projectId: P, view: 'sent' })).find((x) => x.id === doc.id)!;
    expect(shared).toMatchObject({ kind: 'change_request', amount: null });
    const view = await l.api('salma').outgoing.get.query({ projectId: P, id: doc.id });
    const text = JSON.stringify(view.doc);
    expect(text).toContain('Clause 2.3');
    expect(text).not.toContain('train up to forty');
  });

  it('the pharmacy request waits for the client and is decided again; the renewals request is in scope; the log reads "3 client requests: 1 in scope, 1 waiting for the client, 1 change signed."', async () => {
    const pharmacy = await l.api('hana').changes.record.mutate({
      projectId: P,
      request: 'Connect the portal to our pharmacy stock system so patients can see if a medicine is available.',
      receivedOn: TODAY,
      fromPersonId: PEOPLE.salma,
      origin: 'client',
      language: 'en',
    });
    const renewals = await l.api('hana').changes.record.mutate({
      projectId: P,
      request: 'Patients should be able to request prescription renewals from the app.',
      receivedOn: TODAY,
      fromPersonId: null,
      origin: 'client',
      language: 'en',
    });
    await l.built.worker.drain();
    const decideAs = async (id: string, option: string, reason: string) => {
      const page = await l.api('layla').changes.get.query({ projectId: P, id });
      const d = page.decisions.at(-1)!;
      await l.api('layla').decisions.decide.mutate({ id: d.id, version: d.version, optionId: option, reason, agreedWith: [], lookBackOn: null, language: 'en' });
      return page;
    };
    const pharmacyPage = await decideAs(pharmacy.id, 'ask_client', 'Annex A, which lists the interfaces, is missing.');
    expect(pharmacyPage.reading).toMatchObject({ reading: 'unclear' });
    expect((await decideAs(renewals.id, 'in_scope', 'Clause 2.1 includes prescription renewal requests.')).reading).toMatchObject({ reading: 'in_scope' });
    const log = await l.api('layla').changes.list.query({ projectId: P });
    expect(log.log.map((x) => [x.label, x.status])).toEqual([
      ['CR-1', 'signed'],
      ['CR-2', 'waiting'],
      ['CR-3', 'in_scope'],
    ]);
    expect(changeSentence('en', log.log.map((x) => x.status))).toBe('3 client requests: 1 in scope, 1 waiting for the client, 1 change signed.');
    expect(changeSentence('ar', log.log.map((x) => x.status))).toBe('3 طلبات من العميل، منها طلب واحد ضمن النطاق، وطلب واحد بانتظار ردّ العميل، وتغيير واحد موقّع.');
    // The client answered: deciding again opens a new decision that replaces the first, and the request is being assessed again.
    const again = await l.api('hana').changes.decideAgain.mutate({ id: pharmacy.id, language: 'en' });
    const reopened = await l.api('layla').changes.get.query({ projectId: P, id: pharmacy.id });
    expect(reopened.request.status).toBe('assessing');
    expect(reopened.decisions.map((d) => [d.status, d.replacesId])).toEqual([
      ['decided', null],
      ['open', reopened.decisions[0]!.id],
    ]);
    expect(reopened.currentDecisionId).toBe(again.decisionId);
    // A request decision is never deleted, and its page is the request's.
    await expect(l.api('layla').decisions.remove.mutate({ id: again.decisionId, version: 1 })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
  });

  it('the change log is the managers’ alone, and exports with its visual', async () => {
    for (const who of ['yousef', 'omar', 'salma', 'faris'] as const) {
      await expect(l.api(who).changes.list.query({ projectId: P })).rejects.toSatisfy(refused);
      await expect(l.api(who).changes.get.query({ projectId: P, id: training })).rejects.toSatisfy(refused);
      await expect(
        l.api(who).changes.record.mutate({ projectId: P, request: 'More reports.', receivedOn: TODAY, fromPersonId: null, origin: 'client', language: 'en' }),
      ).rejects.toSatisfy(refused);
    }
    // A request decision is never read by a team member or the sponsor, even one named in it.
    expect((await l.api('yousef').decisions.list.query({ projectId: P })).decisions.every((d) => d.kind !== 'request')).toBe(true);
    const xlsx = await download((await l.api('hana').changes.exportLink.mutate({ projectId: P, format: 'xlsx', language: 'en' })).url);
    const book = readXlsx(new Uint8Array(await xlsx.arrayBuffer()));
    expect(book.ok && book.sheets[0]!.rows.slice(1).map((r) => [r[0]!.value, r[6]!.value])).toEqual([
      ['CR-1', 'Change signed'],
      ['CR-2', 'Being assessed'],
      ['CR-3', 'In scope'],
    ]);
    const pdf = await download((await l.api('hana').changes.exportLink.mutate({ projectId: P, format: 'pdf', language: 'ar' })).url);
    expect(pdf.status).toBe(200);
  }, 60_000);

  const no = (what: Promise<unknown>) => what.then(() => 'taken', (e: unknown) => [code(e), message(e)]);

  it('records as the client’s only what a person of the client’s asked, or nobody named', async () => {
    const words = 'Two more weeks for the second data centre.';
    const record = (fromPersonId: string | null, origin: 'client' | 'our_side') => l.api('hana').changes.record.mutate({ projectId: P, request: words, receivedOn: TODAY, fromPersonId, origin, language: 'en' });
    const logged = async () => (await l.api('hana').changes.list.query({ projectId: P })).log;
    const before = await logged();
    for (const who of ['rami', 'omar', 'layla'] as const) expect([who, await no(record(PEOPLE[who], 'client'))]).toEqual([who, ['BAD_REQUEST', 'notFromClient']]);
    expect(await logged()).toEqual(before);
    // What we want to change ourselves can have been anyone's idea.
    expect(await record(PEOPLE.rami, 'our_side')).toMatchObject({ number: before.length + 1 });
  });

  it('changes who asked for a client’s request to a person of the client’s or nobody, and keeps whom an older one names', async () => {
    const open = (await l.api('hana').changes.list.query({ projectId: P })).log.find((x) => x.label === 'CR-2')!;
    const read = async () => (await l.api('hana').changes.get.query({ projectId: P, id: open.id })).request;
    const change = async (fromPersonId: string | null, request: string, version?: number) => l.api('hana').changes.edit.mutate({ id: open.id, version: version ?? (await read()).version, request, receivedOn: TODAY, fromPersonId });
    await change(PEOPLE.khalid, 'Khalid asked');
    expect(await no(change(PEOPLE.rami, 'Rami asked'))).toEqual(['BAD_REQUEST', 'notFromClient']);
    expect(await read()).toMatchObject({ request: 'Khalid asked', from: { id: PEOPLE.khalid } });
    await change(null, 'Nobody is named');
    expect(await read()).toMatchObject({ request: 'Nobody is named', from: null });

    // One recorded before this was asked of it: its words change and who asked stays, until somebody of the client's is named.
    await l.owner.query('update change_request set from_person_id = $1 where id = $2', [PEOPLE.rami, open.id]);
    await change(PEOPLE.rami, 'The words alone');
    expect(await read()).toMatchObject({ request: 'The words alone', from: { id: PEOPLE.rami } });
    expect(await no(change(PEOPLE.layla, 'Layla asked'))).toEqual(['BAD_REQUEST', 'notFromClient']);
    const { version } = await read();
    await change(PEOPLE.salma, 'Salma asked');
    // Whoever still reads the page of before is told that it moved on, and not that a name they never touched is refused.
    expect((await no(change(PEOPLE.rami, 'Late words', version)))[0]).toBe('CONFLICT');
  });

  it('decided against Deputy’s reading, the paper gives the manager’s reason and the client’s words, and none of the reading', async () => {
    const request = 'Patients should be able to request prescription renewals for their children.';
    const asked = await l.api('hana').changes.record.mutate({ projectId: P, request, receivedOn: TODAY, fromPersonId: null, origin: 'client', language: 'en' });
    await l.built.worker.drain();
    const page = await l.api('layla').changes.get.query({ projectId: P, id: asked.id });
    // Read as in scope, by a clause that says so: on a paper that asks for a fee, it would speak for the client.
    expect(page.reading).toMatchObject({ reading: 'in_scope' });
    const d = page.decisions[0]!;
    await l.api('layla').decisions.decide.mutate({ id: d.id, version: d.version, optionId: 'change', reason: 'Renewals for a child need a guardian’s account, which no clause describes.', agreedWith: [], lookBackOn: null, language: 'en' });
    const doc = (await l.api('layla').changes.get.query({ projectId: P, id: asked.id })).document!;
    expect(doc.change).toBe(request);
    const why = doc.doc.sections.find((s) => s.heading === 'Why it is a change')!;
    expect(why.blocks).toEqual([{ type: 'paragraph', text: 'Renewals for a child need a guardian’s account, which no clause describes.', sources: null }]);
  });
});
