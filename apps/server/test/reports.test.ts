/**
 * Reports composed from the project's data (docs/reports-and-sponsor.md sections 12.1 to 12.5, 12.8
 * and 14; section 1, items 1 and 3): each of the six ready-made reports for each audience it allows,
 * every figure with its source, no ring in any report, the same figures worded for the client and the
 * team, hand edits kept through "Compose again", the audience's flags and the approval that needs them
 * included on purpose, Deputy's words checked and counted, every report without Deputy, and the
 * internal live view. Deputy's words come from the HAND-WRITTEN end-to-end answers.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { FrozenReportContent, REPORT_KIND_INFO, REPORT_KINDS } from '@almodeer/domain';
import { planId } from '../../../packages/db/seed/plan';
import { FIXTURE, OBSERVER, addObserver, insertRegisterFixture } from '../../../packages/db/test/registers-fixture';
import { audienceMayCarry } from '../src/exports/reportFields';
import { MAX_CLAIMS } from '../src/worker';
import { client as clientFor, code, message, signIn, toldAtWork, whileReading } from './helpers';
import { confirmProposed, fact, P, readAndConfirm, startLiving, stopLiving, TODAY, type Living } from './living-setup';

let l: Living;
let observer: ReturnType<typeof clientFor>;

beforeAll(async () => {
  l = await startLiving();
  await addObserver(l.owner);
  await insertRegisterFixture(l.owner);
  observer = clientFor(l.built.app, await signIn(l.built.app, OBSERVER.email));
}, 120_000);

afterAll(() => stopLiving(l));

type Get = Awaited<ReturnType<ReturnType<Living['api']>['reports']['get']['query']>>;
type Managed = Extract<Get, { view: 'manager' }>;

async function create(input: { kind: (typeof REPORT_KINDS)[number]; audience?: 'client' | 'sponsor' | 'team'; language?: 'en' | 'ar' | 'both'; milestoneTaskId?: string | null }, who: 'layla' | 'hana' = 'layla') {
  return l.api(who).reports.create.mutate({ projectId: P, language: input.language ?? 'en', kind: input.kind, audience: input.audience, milestoneTaskId: input.milestoneTaskId ?? null });
}

async function get(id: string, locale: 'en' | 'ar' = 'en', who: 'layla' | 'hana' = 'layla'): Promise<Managed> {
  const page = await l.api(who).reports.get.query({ projectId: P, id, locale });
  if (page.view !== 'manager') throw new Error('Expected the managers’ page');
  return page;
}

const keys = (page: Managed) => page.laid[0]!.blocks.map((b) => b.key);

describe('the six reports, for each audience they allow (section 12.2)', { timeout: 120_000 }, () => {
  const cases = REPORT_KINDS.flatMap((kind) => REPORT_KIND_INFO[kind].audiences.map((audience) => ({ kind, audience })));

  it.each(cases)('composes the $kind for the $audience, each figure with its source, and no ring', async ({ kind, audience }) => {
    const milestoneTaskId = kind === 'milestone_closure' && audience === 'client' ? planId('m2') : null;
    const { id } = await create({ kind, audience, milestoneTaskId });
    const page = await get(id);
    const blocks = keys(page);
    expect(blocks[0]).toBe('heading');
    // What the audience never gets is never composed; what is flagged is left out until a manager adds it.
    if (audience === 'team') expect(blocks).not.toContain('budget');
    if (audience === 'team') expect(blocks).not.toContain('needs_from_sponsor');
    if (audience === 'client') for (const k of ['status', 'milestones_expected', 'budget', 'work', 'decisions', 'needs_from_sponsor', 'changed_since']) expect(blocks).not.toContain(k);
    for (const figure of page.laid[0]!.blocks.flatMap((b) => b.figures)) expect(figure.source?.measure).toMatch(/^[a-z_]+$/);
    // No ring is in any report: none in what it holds, and none in the files made from it.
    const text = JSON.stringify(page);
    expect(text).not.toMatch(/\brings?\b|"ring/i);
    // What it says is stored in its content in the shape its files and live link page read, with no field its audience may not carry.
    const stored = FrozenReportContent.parse((await l.owner.query('select content from outgoing where id = $1', [id])).rows[0].content);
    const parts = stored.blocks.flatMap((b) => b.parts);
    for (const part of parts) if ('field' in part && part.field) expect(audienceMayCarry(audience, part.field), part.field).toBe(true);
    for (const part of parts) if (part.type === 'figures') for (const key of part.keys) expect(stored.figures[key]?.shown.en).toBeTruthy();
    expect(parts.every((p) => p.type !== 'chart' || ['forecast', 'budget', 'milestones'].includes(p.chart.en!.kind))).toBe(true);
    for (const figure of Object.values(stored.figures)) expect(figure.label.en && figure.shown.en && figure.source?.en).toBeTruthy();
    // A report with the status words the sentences a template fills beside its figures: the status with the likely finish, and its time.
    if (blocks.includes('status')) {
      expect(stored.fields?.['status.sentence']?.en).toMatch(/^At risk\. Likely to finish on /);
      expect(stored.fields?.['status.updated']?.en).toMatch(/^Last changed 10 March 2027, \d\d:\d\d$/);
    } else expect(stored.fields ?? {}).toEqual({});
    // Each figure as shown is written into the content as its row has it, so approval's figure check holds.
    const rows = (await l.owner.query('select key from report_figure where report_id = $1 order by key', [id])).rows.map((r) => r.key);
    const shown = Object.keys((await l.owner.query('select content from outgoing where id = $1', [id])).rows[0].content.figures).sort();
    expect(shown).toEqual(rows);
  });

  it('gives a client report the milestones owed to the client by the day each was done or is due, and tells only the manager when one is now expected', async () => {
    const { id } = await create({ kind: 'client_progress' });
    const page = await get(id);
    const milestones = page.laid[0]!.blocks.find((b) => b.key === 'milestones')!;
    // Kick-off is done on the day it was done, 21 January, not the 17 January it was planned for; an open one has its due date alone.
    expect(milestones.lines.map((x) => x.text)).toEqual([
      'Project kick-off: done on 21 January 2027.',
      // Its day has passed: the client is told that it isn't done, and neither by how much nor when it is now expected.
      'Solution design accepted: due 7 March 2027 (Annex B, M2). Not done yet.',
      'Integration complete: due 30 April 2027 (Annex B, M3).',
      // The paper's dates reach go-live, so that whoever reads it has the whole contract before them.
      'Release for user acceptance testing: due 15 June 2027 (Clause 4.3) or 22 June 2027 (Annex B, M4); the contract gives two dates.',
      'User acceptance testing complete: due 3 August 2027 (Annex B, M5).',
      'Go-live: due 31 August 2027 (Clause 4.4).',
    ]);
    // Neither the planned 25 April nor the expected 30 May is in what the client gets: what is laid out, what is stored and what its words read.
    const stored = JSON.stringify((await l.owner.query('select content from outgoing where id = $1', [id])).rows[0].content);
    // Nor is anything of ours called late: not in words, and not as the mark a milestone's drawing takes.
    for (const text of [JSON.stringify(page.laid), stored]) expect(text.replaceAll('"late":false', '')).not.toMatch(/25 April|30 May|2027-04-25|2027-05-30|expected|planned|\blate\b/i);
    expect(page.party).toBe('Qamar Health Cluster');
    // The manager reads beside the draft that it is now expected after its due date, in the interface's language, and that the client does not.
    const beside = page.notes.blocks.find((n) => n.block === 'milestones')!.notes;
    expect(beside.map((n) => n.is)).toEqual(['later', 'later', 'later', 'dates', 'later', 'later', 'outside']);
    expect(beside.map((n) => n.text)).toEqual([
      'Solution design accepted is due 7 March 2027 and now comes 4 April 2027 if the rest goes to plan.',
      'Integration complete is due 30 April 2027 and now comes 30 May 2027 if the rest goes to plan.',
      'Release for user acceptance testing is due 15 June 2027 and now comes 11 July 2027 if the rest goes to plan.',
      'The contract gives two dates for Release for user acceptance testing, 15 June 2027 and 22 June 2027, and the report gives both.',
      'User acceptance testing complete is due 3 August 2027 and now comes 29 August 2027 if the rest goes to plan.',
      'Go-live is due 31 August 2027 and now comes 26 September 2027 if the rest goes to plan.',
      'This note is not in the report.',
    ]);
    expect((await get(id, 'ar')).notes.blocks.find((n) => n.block === 'milestones')!.notes.at(-1)!.text).toBe('هذه الملاحظة ليست في التقرير.');
  });

  it('says of our own work past its day that it isn’t done yet, in both lists and languages, and asks the manager about an opening that is silent on it', async () => {
    const { id } = await create({ kind: 'client_progress', language: 'both' });
    let page = await get(id);
    const line = (language: number, key: string) => page.laid[language]!.blocks.find((b) => b.key === key)!.lines.map((x) => x.text.replace(/[\u2066-\u2069]/g, '')).find((x) => x.startsWith('Solution design accepted'));
    for (const key of ['milestones', 'we_owe']) {
      expect(line(0, key)).toBe('Solution design accepted: due 7 March 2027 (Annex B, M2). Not done yet.');
      expect(line(1, key)).toMatch(/^Solution design accepted: .*7 مارس 2027.* لم يُنجَز بعد\.$/);
    }
    // With no opening words there is nothing that is silent.
    expect(page.notes.unsaid).toEqual({ en: [], ar: [] });
    const design = { id: planId('m2'), name: 'Solution design accepted', due: '2027-03-07' };
    const say = async (language: 'en' | 'ar', summary: string, points: string[] = []) => {
      await l.api('layla').reports.editWords.mutate({ id, version: page.version, language, summary, points });
      page = await get(id);
    };
    await say('en', 'Kick-off is done, and integration is next, on 30 April 2027. The review took until 17 March.');
    await say('ar', 'اكتمل الانطلاق، والتكامل هو التالي في 30 أبريل 2027.');
    expect(page.notes.unsaid).toEqual({ en: [design], ar: [design] });
    // Its name says it in one language, and its day in the other.
    await say('en', 'Solution design accepted is with you for review.');
    await say('ar', 'كان موعد التصميم 7 مارس، ولم يكتمل بعد.');
    expect(page.notes.unsaid).toEqual({ en: [], ar: [] });
    // Words with no first sentence of their own stand under the records', which says it first of all.
    await say('en', '', ['Integration complete is next, on 30 April 2027.']);
    expect(page.papers[0]!.head).toMatch(/^Solution design accepted was due on 7\sMarch/);
    expect(page.notes.unsaid.en).toEqual([]);
    // A report for our own side says Late, and asks nothing.
    const { id: weekly } = await create({ kind: 'weekly_status', audience: 'team' });
    expect((await get(weekly)).notes.unsaid).toEqual({ en: [] });
  });

  it('tells a client that their work waits, never that it is late, and names nothing of ours that holds it up', async () => {
    const { id } = await create({ kind: 'client_progress', language: 'both' });
    const [en, ar] = (await get(id)).laid.map((laid) => laid.blocks.find((b) => b.key === 'you_owe')!.lines.map((x) => x.text).find((x) => x.includes('Client review of the design'))!);
    // The contract sets no date for it, so it is never "due" to the client: the date is the one first agreed, as on their page.
    expect(en).toBe('Client review of the design: nothing to do yet, our part comes first. First agreed for 28 February 2027.');
    expect(ar!.replace(/[\u2066-\u2069]/g, '')).toBe('Client review of the design: لا يلزم شيء بعد، فما علينا يأتي أولًا. الموعد المتفق عليه أولًا 28 فبراير 2027.');
    const figures = (await get(id)).laid[0]!.blocks.find((b) => b.key === 'you_owe')!.figures.map((f) => f.label);
    expect(figures).toContain('Client review of the design: first agreed for');
  });

  it('says where the lists of what each side owes stop, and how many of the client’s open commitments come after', async () => {
    const { id } = await create({ kind: 'client_progress', language: 'both' });
    const [en, ar] = (await get(id)).laid;
    const lines = (laid: typeof en, key: string) => laid!.blocks.find((b) => b.key === key)!.lines.map((x) => x.text);
    const ours = lines(en, 'we_owe');
    const theirs = lines(en, 'you_owe');
    // Salma's own page counts the same: seven open that we owe her, and what she owes us.
    const page = await l.api('salma').commitments.party.query({ projectId: P });
    const open = (relation: 'owed' | 'owes') => page.commitments.filter((r) => !r.kept && r.relation === relation).length;
    expect(ours.at(-1)).toBe('This is what is due by 11 May 2027. 5 more commitments are due later.');
    expect(ours.length - 1 + 5).toBe(open('owed'));
    expect(theirs.at(-1)).toMatch(/^This is what is due by 11 May 2027\. \d more commitments? (is|are) due later\.$/);
    expect(theirs.length - 1 + Number(/(\d) more/.exec(theirs.at(-1)!)![1])).toBe(open('owes'));
    expect(lines(ar, 'we_owe').at(-1)).toBe('هذا ما يُستحق حتى 11 مايو 2027. وتُستحق 5 التزامات أخرى بعد ذلك.');
  });

  it('gives both dates of the testing release while the contract gives two, to the client and in the manager’s note', async () => {
    const { id } = await create({ kind: 'milestone_closure', audience: 'client', milestoneTaskId: planId('m4') });
    const page = await get(id);
    const [line] = page.laid[0]!.blocks.find((b) => b.key === 'milestone')!.lines;
    expect(line!.text).toContain('Due 15 June 2027 (Clause 4.3) or 22 June 2027 (Annex B, M4); the contract gives two dates.');
    expect(page.notes.blocks.find((n) => n.block === 'milestone')!.notes.map((n) => n.text)).toContain('The contract gives two dates for Release for user acceptance testing, 15 June 2027 and 22 June 2027, and the report gives both.');
  });

  it('gives our own side and the sponsor when each open milestone is expected, with what the date rests on', async () => {
    const { id } = await create({ kind: 'milestone_closure', audience: 'sponsor' });
    const lines = (await get(id)).laid[0]!.blocks.find((b) => b.key === 'milestones')!.lines.map((x) => x.text);
    expect(lines).toContain('Integration complete: due 30 April 2027 (Annex B, M3). Now 30 May 2027 if the rest goes to plan.');
    expect(lines).toContain('Go-live: due 31 August 2027 (Clause 4.4). Now 26 September 2027 if the rest goes to plan, or 8 December 2027 at the pace so far.');
  });

  it('reads the same a month after it was composed, words and drawings alike, for the manager and for whoever it was shared with', async () => {
    const { id } = await create({ kind: 'weekly_status', audience: 'sponsor' });
    const version = (await l.api('layla').reports.approve.mutate({ id, version: (await get(id)).version, includeOnPurpose: true })).version;
    await l.owner.query('begin');
    await l.owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.layla.id, DEMO.org]);
    await l.owner.query("select app.mark_outgoing_sent($1, $2, '2027-03-10', array['sponsor']::project_role[], null, null, $3)", [id, version, JSON.stringify([{ name: 'Omar Saleh', party: 'Sarab Systems' }])]);
    await l.owner.query('commit');
    const read = async () => [(await get(id)).laid, (await l.api('omar').reports.get.query({ projectId: P, id, locale: 'en' })).laid];
    const now = await read();
    const charts = now.flatMap((laid) => laid[0]!.blocks.flatMap((b) => (b.chart ? [b.chart] : [])));
    expect(charts.length).toBeGreaterThan(0);
    // A drawing marks the day it speaks from by its date: "Today" would be another day whenever it is read.
    expect(charts.map((c) => ('words' in c && 'today' in c.words ? c.words.today : null)).filter((x) => x !== null)).toEqual(charts.filter((c) => 'words' in c && 'today' in c.words).map(() => '10 March 2027'));
    l.setToday('2027-04-10');
    try {
      expect(await read()).toEqual(now);
    } finally {
      l.setToday(TODAY);
    }
  });

  it('names a date’s clause and its annex in the report’s own language, with the numbers as the contract has them', async () => {
    const { id } = await create({ kind: 'monthly', language: 'both' });
    const [en, ar] = (await get(id)).laid;
    const text = (laid: typeof en) => laid!.blocks.flatMap((b) => b.lines.map((x) => x.text.replace(/[\u2066-\u2069]/g, ''))).join('\n');
    expect(text(en)).toContain('(Clause 4.4)');
    expect(text(en)).toContain('(Annex B, M2)');
    expect(text(ar)).toContain('(البند 4.4)');
    expect(text(ar)).toContain('(الملحق ب، M2)');
    // A risk's own name stays as it was written, with the annex it speaks of.
    expect(text(ar)).not.toMatch(/Clause|Annex B/);
  });

  it('opens each figure’s source: a milestone its task, the status its reasons, the budget the budget summary', async () => {
    const { id } = await create({ kind: 'monthly' });
    const figures = (await get(id)).laid[0]!.blocks.flatMap((b) => b.figures);
    expect(figures.find((f) => f.key === `milestones.${planId('m2').replace(/-/g, '_')}.due`)?.source).toEqual({ measure: 'task', taskId: planId('m2') });
    expect(figures.find((f) => f.key === 'status.word')?.source).toMatchObject({ measure: 'status' });
    expect(figures.find((f) => f.key === 'budget.total')?.source).toEqual({ measure: 'budget_summary' });
    const status = (await get(id)).laid[0]!.blocks.find((b) => b.key === 'status')!;
    // No status is recorded on this branch's test database yet: code worked it out from the records, read-only.
    expect(status.lines[0]!.text).toBe('At risk, since 8 March 2027.');
    expect(status.lines.map((x) => x.text)).toContain('Solution design accepted is past its date in the contract and is not done or accepted.');
    const budget = (await get(id)).laid[0]!.blocks.find((b) => b.key === 'budget')!;
    expect(budget.lines[0]!.text).toBe('SAR\u00a0406,500 spent for work worth SAR\u00a0374,400. If costs carry on as they have so far, the work will cost SAR\u00a03,908,653.85, against a budget of SAR\u00a03,600,000.');
  });

  it('gives each date of a milestone once: when it is due under Milestones, when it is expected under its own heading, and its name alone in the status', async () => {
    const { id } = await create({ kind: 'steering_pack' });
    const linesOf = async () => new Map((await get(id)).laid[0]!.blocks.map((b) => [b.key as string, b.lines.map((x) => x.text)]));
    const both = await linesOf();
    expect(both.get('status')).toContain('Solution design accepted is past its date in the contract and is not done or accepted.');
    expect(both.get('milestones')![0]).toBe('Solution design accepted: due 7 March 2027 (Annex B, M2). Late.');
    expect(both.get('milestones_expected')![0]).toBe('Solution design accepted: now 4 April 2027 if the rest goes to plan.');
    // Its Milestones reach go-live, so no other heading gives a due date again.
    for (const clause of ['Annex B, M2', 'Annex B, M3', 'Annex B, M5']) expect([...both.values()].flat().filter((x) => x.includes(clause)), clause).toHaveLength(1);
    // The team's reach the next two: one that comes after them keeps its due date beside the day it is expected.
    const team = await create({ kind: 'weekly_status', audience: 'team' });
    const next = new Map((await get(team.id)).laid[0]!.blocks.map((b) => [b.key as string, b.lines.map((x) => x.text)]));
    expect(next.get('milestones')!.join(' ')).not.toContain('Annex B, M5');
    expect(next.get('milestones_expected')!.at(-1)).toContain('(Annex B, M5)');
    // Without Milestones the dates stand where they are left.
    const { version } = await get(id);
    await l.api('layla').reports.setBlocks.mutate({ id, version, add: [], remove: ['milestones'] });
    const left = await linesOf();
    expect(left.get('status')).toContain('Solution design accepted was due on 7 March 2027 (Annex B, M2) and is not done or accepted.');
    expect(left.get('milestones_expected')![0]).toBe('Solution design accepted: now 4 April 2027 if the rest goes to plan. Due 7 March 2027 (Annex B, M2).');
  });

  it('carries the same figures for the client and for the team, worded for each', async () => {
    const client = await create({ kind: 'client_progress' });
    const team = await create({ kind: 'weekly_status', audience: 'team' });
    await l.built.worker.drain();
    const figuresOf = async (id: string) => Object.fromEntries((await get(id)).laid[0]!.blocks.flatMap((b) => b.figures).map((f) => [f.key, f.value]));
    const a = await figuresOf(client.id);
    const b = await figuresOf(team.id);
    const shared = Object.keys(a).filter((k) => k in b);
    expect(shared).toContain(`milestones.${planId('m2').replace(/-/g, '_')}.due`);
    for (const k of shared) expect(a[k]).toBe(b[k]);
    const points = async (id: string) => (await get(id)).words.en!.points.map((p) => p.text);
    const owes = 'This report sets out what each side owes the other.';
    expect(await points(client.id)).toContain(owes);
    expect(await points(team.id)).toContain('Integration complete is the next milestone, due on 30 April 2027.');
    expect(await points(team.id)).not.toContain(owes);
  });
});

describe('hand edits (section 12.4)', { timeout: 60_000 }, () => {
  it('shows a figure Hana changes as edited by hand, with the value Almodeer computed, and keeps it through Compose again', async () => {
    const { id } = await create({ kind: 'client_progress' }, 'hana');
    let page = await get(id, 'en', 'hana');
    const key = `milestones.${planId('kickoff').replace(/-/g, '_')}.done_on`;
    const before = page.laid[0]!.blocks.flatMap((b) => b.figures).find((f) => f.key === key)!;
    const version = (await l.api('hana').reports.editFigure.mutate({ id, version: page.version, key, value: '2027-01-24' })).version;
    page = await get(id, 'en', 'hana');
    const edited = page.laid[0]!.blocks.flatMap((b) => b.figures).find((f) => f.key === key)!;
    expect(edited).toMatchObject({ value: '24 January 2027', edited: { by: 'Hana Aziz' }, computedText: before.value });
    expect(page.laid[0]!.blocks.find((b) => b.key === 'milestones')!.lines.some((x) => x.text.includes('done on 24 January 2027'))).toBe(true);
    const again = await l.api('hana').reports.composeAgain.mutate({ id, version });
    page = await get(id, 'en', 'hana');
    expect(page.laid[0]!.blocks.flatMap((b) => b.figures).find((f) => f.key === key)).toMatchObject({ value: '24 January 2027', edited: { by: 'Hana Aziz' } });
    // A value that does not fit the figure is refused; the computed value taken back clears the mark.
    await expect(l.api('hana').reports.editFigure.mutate({ id, version: again.version, key, value: 'soon' })).rejects.toSatisfy((e) => message(e) === 'badValue');
    await l.api('hana').reports.editFigure.mutate({ id, version: again.version, key, value: null });
    expect((await get(id, 'en', 'hana')).laid[0]!.blocks.flatMap((b) => b.figures).find((f) => f.key === key)).toMatchObject({ value: before.value, edited: null });
  });

  it('takes no hand edit of a date the contract gives, wherever the report gives it, and one changed before that names no clause', async () => {
    const { id } = await create({ kind: 'monthly' }, 'hana');
    let page = await get(id, 'en', 'hana');
    const key = `milestones.${planId('m3').replace(/-/g, '_')}.due`;
    const dated = page.laid[0]!.blocks.flatMap((b) => b.figures.filter((f) => f.contracts));
    expect(dated.map((f) => f.key)).toContain(key);
    for (const f of dated) {
      expect(f.editable, f.key).toBe(false);
      await expect(l.api('hana').reports.editFigure.mutate({ id, version: page.version, key: f.key, value: '2027-05-20' }), f.key).rejects.toSatisfy((e) => message(e) === 'notEditable');
    }
    const line = () => page.laid[0]!.blocks.find((b) => b.key === 'milestones')!.lines.find((x) => x.text.startsWith('Integration complete'))!.text;
    expect(line()).toContain('due 30 April 2027 (Annex B, M3)');
    // One changed by hand before the contract's dates were kept from it: the line gives the day without the clause that gives another, and it can go back.
    await l.owner.query("update report_figure set edited = '\"2027-05-20\"', edited_by = $2, edited_at = now() where report_id = $1 and key = $3", [id, DEMO.users.hana.id, key]);
    const content = (await l.owner.query('select content from outgoing where id = $1', [id])).rows[0].content;
    content.figures[key] = { ...content.figures[key], value: '2027-05-20', edited: true, editedBy: 'Hana Aziz' };
    await l.owner.query('update outgoing set content = $2 where id = $1', [id, JSON.stringify(content)]);
    page = await get(id, 'en', 'hana');
    expect(line()).toContain('due 20 May 2027');
    expect(line()).not.toContain('Annex B');
    await l.api('hana').reports.editFigure.mutate({ id, version: page.version, key, value: null });
    page = await get(id, 'en', 'hana');
    expect(line()).toContain('due 30 April 2027 (Annex B, M3)');
  });

  it('takes no hand edit of the status, its day or the finish forecast, so a client’s copy states the status the rule gives', async () => {
    const { id } = await create({ kind: 'steering_pack', audience: 'client' }, 'hana');
    let page = await get(id, 'en', 'hana');
    await l.api('hana').reports.setBlocks.mutate({ id, version: page.version, add: ['status'], remove: [] });
    page = await get(id, 'en', 'hana');
    const status = page.laid[0]!.blocks.find((b) => b.key === 'status')!;
    expect(status.figures.map((f) => f.key).sort()).toEqual(['forecast.contract_date', 'forecast.earliest', 'forecast.likely', 'status.since', 'status.word']);
    expect(status.figures.every((f) => !f.editable)).toBe(true);
    for (const f of status.figures) {
      const value = f.unit === 'status' ? 'on_track' : '2027-03-01';
      await expect(l.api('hana').reports.editFigure.mutate({ id, version: page.version, key: f.key, value }), f.key).rejects.toSatisfy((e) => message(e) === 'notEditable');
    }
    // Any other figure still takes a hand edit, but for the dates the contract gives.
    const others = page.laid[0]!.blocks.filter((b) => b.key !== 'status').flatMap((b) => b.figures);
    expect(others.filter((f) => f.contracts).length).toBeGreaterThan(0);
    expect(others.some((f) => f.editable)).toBe(true);
    expect(others.every((f) => f.editable !== (f.contracts ?? false))).toBe(true);
    const approved = await l.api('layla').reports.approve.mutate({ id, version: page.version, includeOnPurpose: true });
    expect(approved.version).toBeGreaterThan(page.version);
    const stored = FrozenReportContent.parse((await l.owner.query('select content from outgoing where id = $1', [id])).rows[0].content);
    expect(stored.figures['status.word']).toMatchObject({ value: 'at_risk', edited: false, shown: { en: 'At risk' } });
  });

  it('approves a report with a figure edited by hand, and the approval covers the edit, the words in both languages and the logo', async () => {
    const logo = { key: 'org/logo-test.png', sha256: 'a'.repeat(64), type: 'image/png' };
    await l.owner.query('update organisation set logo_key = $1, logo_sha256 = $2, logo_type = $3 where id = $4', [logo.key, logo.sha256, logo.type, DEMO.org]);
    const { id } = await create({ kind: 'monthly', language: 'both' });
    await l.built.worker.drain();
    const page = await get(id);
    const v = (await l.api('layla').reports.editFigure.mutate({ id, version: page.version, key: 'budget.spent', value: '41000000' })).version;
    await l.api('layla').reports.approve.mutate({ id, version: v, includeOnPurpose: false });
    await l.owner.query('update organisation set logo_key = null, logo_sha256 = null, logo_type = null where id = $1', [DEMO.org]);
    const row = (await l.owner.query('select content, content_hash from outgoing where id = $1', [id])).rows[0];
    const stored = FrozenReportContent.parse(row.content);
    expect(stored.figures['budget.spent']).toMatchObject({
      value: '41000000',
      edited: true,
      computedValue: '40650000',
      editedBy: 'Layla Haddad',
      label: { en: 'Spent', ar: expect.any(String) },
      shown: { en: 'SAR\u00a0410,000', ar: expect.stringContaining('410,000\u00a0ريال') },
      computed: { en: 'SAR\u00a0406,500', ar: expect.stringContaining('406,500\u00a0ريال') },
      source: { en: 'Budget lines and the costs entered', ar: 'بنود الميزانية والتكاليف المسجّلة' },
    });
    expect(stored.title).toEqual({ en: expect.stringMatching(/^Monthly report, /), ar: expect.stringMatching(/^التقرير الشهري، /) });
    expect(stored.logo).toEqual(logo);
    const summary = stored.blocks.find((b) => b.key === 'summary')!;
    expect(summary.parts[0]).toMatchObject({ type: 'paragraph', field: 'summary', text: { en: expect.any(String), ar: expect.any(String) } });
    expect(stored.blocks.find((b) => b.key === 'budget')!.parts).toContainEqual(expect.objectContaining({ type: 'chart', chart: { en: expect.objectContaining({ kind: 'budget' }), ar: expect.objectContaining({ kind: 'budget' }) } }));
    // The approval's fingerprint is of this content, words and logo included.
    const approval = (await l.owner.query('select content_hash from outgoing_approval where outgoing_id = $1', [id])).rows[0];
    expect(approval.content_hash).toBe(row.content_hash);
    // Once approved it changes no more: a figure edited now is refused.
    const now = await get(id);
    await expect(l.api('layla').reports.editFigure.mutate({ id, version: now.version, key: 'budget.spent', value: null })).rejects.toSatisfy((e) => message(e) === 'notDraft');
  });
});

describe('the audience’s flags and approval (section 12.5)', { timeout: 60_000 }, () => {
  it('flags an internal risk Hana adds to a client progress report, and Layla approves only by including it on purpose', async () => {
    const { id } = await create({ kind: 'client_progress' }, 'hana');
    let page = await get(id, 'en', 'hana');
    // The risk marked safe to share outside is in by default and not flagged.
    const risks = () => page.laid[0]!.blocks.find((b) => b.key === 'risks')!;
    expect(risks().lines.map((x) => [x.text, x.flagged])).toEqual([[expect.stringContaining('Scope disputes because Annex A is missing.'), false]]);
    expect(page.entryChoices.map((e) => e.title)).toContain('A late go-live triggers the delay penalty.');
    await l.api('hana').reports.setEntries.mutate({ id, version: page.version, add: [FIXTURE.risk('penalty')], remove: [] });
    page = await get(id, 'en', 'hana');
    expect(risks().lines.find((x) => x.text.includes('delay penalty'))?.flagged).toBe(true);
    expect(page.flagged).toEqual({ blocks: [], entries: [FIXTURE.risk('penalty')], reason: 'internal' });
    // The co-manager prepares; only the project manager approves.
    await expect(l.api('hana').reports.approve.mutate({ id, version: page.version, includeOnPurpose: true })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await expect(l.api('layla').reports.approve.mutate({ id, version: page.version, includeOnPurpose: false })).rejects.toSatisfy((e) => message(e) === 'flagsNotIncluded');
    // A direct call that skips the dialog is refused by the database.
    await l.owner.query('begin');
    await l.owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.layla.id, DEMO.org]);
    await expect(l.owner.query('select app.approve_outgoing($1, $2)', [id, page.version])).rejects.toThrow(/flaggedNotIncluded/);
    await l.owner.query('rollback');
    await l.api('layla').reports.approve.mutate({ id, version: page.version, includeOnPurpose: true });
    const content = (await l.owner.query('select content, status from outgoing where id = $1', [id])).rows[0];
    expect(content.status).toBe('approved');
    expect(content.content.includedOnPurpose).toEqual([FIXTURE.risk('penalty')]);
    // Approved on the project's own day, as its page says it.
    expect(await get(id)).toMatchObject({ approvedBy: 'Layla Haddad', approvedOn: '2027-03-10' });
  });

  it('flags a block the client gets only on purpose, and refuses a block the audience never gets', async () => {
    const { id } = await create({ kind: 'steering_pack', audience: 'client' });
    let page = await get(id);
    expect(page.addable).toContainEqual({ key: 'status', flagged: true });
    await l.api('layla').reports.setBlocks.mutate({ id, version: page.version, add: ['status'], remove: [] });
    page = await get(id);
    expect(page.laid[0]!.blocks.find((b) => b.key === 'status')?.flag).toBe('internal');
    expect(page.flagged.blocks).toEqual(['status']);
    await expect(l.api('layla').reports.setBlocks.mutate({ id, version: page.version, add: ['needs_from_sponsor'], remove: [] })).rejects.toSatisfy((e) => message(e) === 'notOffered');
    // A block removed stays in the history copy as removed by its manager.
    await l.api('layla').reports.setBlocks.mutate({ id, version: page.version, add: [], remove: ['coming_up'] });
    page = await get(id);
    expect(page.removed).toEqual([{ key: 'coming_up', by: 'Layla Haddad' }]);
    await l.api('layla').reports.approve.mutate({ id, version: page.version, includeOnPurpose: true });
  });

  it('flags for the team what the whole team does not read', async () => {
    const { id } = await create({ kind: 'weekly_status', audience: 'team' });
    const page = await get(id);
    expect(page.addable).toContainEqual({ key: 'decisions', flagged: true });
    expect(page.laid[0]!.blocks.find((b) => b.key === 'risks')!.lines.every((x) => !x.flagged)).toBe(true);
  });
});

describe('a report that is opened again while its link is out (section 12.8, decision E186)', { timeout: 60_000 }, () => {
  it('says what its reader sees meanwhile, and is approved only with word of what the link then does: show it, or stop', async () => {
    const { id } = await create({ kind: 'client_progress' });
    const reports = l.api('layla').reports;
    const risk = 'A late go-live triggers the delay penalty';
    const approve = async (links?: 'show' | 'stop') => reports.approve.mutate({ id, version: (await get(id)).version, includeOnPurpose: true, links });
    const reopen = async () => reports.reopen.mutate({ id, version: (await get(id)).version });
    // Given with a risk of ours that was included on purpose.
    await reports.setEntries.mutate({ id, version: (await get(id)).version, add: [FIXTURE.risk('penalty')], remove: [] });
    await approve();
    const { url } = await l.api('layla').reportDelivery.makeLink.mutate({ id, days: 30 });
    const opened = async () => JSON.stringify(await clientFor(l.built.app, null).liveLink.open.mutate({ token: url.split('/r/')[1]! }));
    expect(await opened()).toContain(risk);
    expect((await get(id)).meanwhile).toBeNull();

    await reopen();
    const draft = await get(id, 'en', 'hana');
    expect(draft.meanwhile).toEqual({ approvedOn: '2027-03-10', links: [{ id: expect.any(String), madeOn: '2027-03-10' }] });
    // While it says what it said, it corrects nothing.
    expect(draft.papers[0]!.corrected ?? null).toBeNull();
    // The risk is left out this time, and the sheet says already what it will say once it is approved.
    await reports.setEntries.mutate({ id, version: draft.version, add: [], remove: [FIXTURE.risk('penalty')] });
    expect((await get(id)).papers[0]!.corrected).toBe('Corrected on 10 March 2027. This version replaces the one given earlier that day.');
    expect(await opened()).toContain(risk);
    await expect(approve()).rejects.toSatisfy((e) => message(e) === 'linksOpen');
    expect((await get(id)).status).toBe('draft');
    await approve('show');
    const now = await opened();
    expect(now).toContain('This version replaces the one given earlier that day.');
    expect(now).not.toContain(risk);
    expect(now).not.toContain(FIXTURE.risk('penalty'));

    // Opened once more: this time the link is stopped with the approval, and there is nothing more to say of it.
    await reopen();
    await approve('stop');
    expect(JSON.parse(await opened())).toEqual({ available: false, organisation: 'Sarab Systems' });
    await reopen();
    expect((await get(id)).meanwhile).toBeNull();
    await approve();
  });
});

describe('Deputy’s words (section 14)', { timeout: 60_000 }, () => {
  it('words the client progress report in both languages, each run checked on its own: a sentence with a day its lines do not give is dropped', async () => {
    const { id, drafting } = await create({ kind: 'client_progress', language: 'both' });
    expect(drafting).toBe(true);
    await l.built.worker.drain();
    const page = await get(id);
    // The hand-written summary says that kick-off was done on 17 January, the day it was planned for. Its line says 21 January,
    // the day it was done, so the check drops the summary in both languages, and one Arabic point beside it.
    expect(page.words.en).toMatchObject({ summary: null, kept: 2, dropped: 1, handWritten: true, stale: false });
    expect(page.words.en?.points[0]).toMatchObject({ text: 'Integration complete is the next milestone, due on 30 April 2027.', origin: 'deputy' });
    expect(page.words.ar).toMatchObject({ summary: null, kept: 2, dropped: 2, handWritten: true });
    expect(page.words.ar?.points.map((p) => p.text)).not.toContain('يُتوقَّع قبول التصميم في 21 مارس 2027.');
    // What Deputy did names the report, with no text in the log.
    const action = (await l.owner.query("select task, subject_type, subject_id, kept, dropped from assistant_action where subject_id = $1", [id])).rows[0];
    expect(action).toEqual({ task: 'draft_report', subject_type: 'outgoing', subject_id: id, kept: 4, dropped: 3 });
    expect(l.logs.join('')).not.toContain('Integration complete is the next milestone');
    expect(l.logs.join('')).not.toContain('Project kick-off was completed');
    // A manager's edit marks the words as theirs; a part added is marked so.
    await l.api('hana').reports.editWords.mutate({ id, version: page.version, language: 'en', summary: 'Kick-off is done and the design is with Qamar.', points: ['Integration is next, due on 30 April 2027.', ...page.words.en!.points.slice(1).map((p) => p.text), 'Hana adds a point.'] });
    const after = await get(id);
    expect(after.words.en?.points[0]).toMatchObject({ origin: 'edited', by: 'Hana Aziz' });
    expect(after.words.en?.summary).toMatchObject({ origin: 'added', by: 'Hana Aziz' });
    expect(after.words.en?.points.at(-1)).toMatchObject({ origin: 'added', by: 'Hana Aziz' });
    // Composed again with other figures, Deputy's words offer "Draft again".
    await l.api('hana').reports.editFigure.mutate({ id, version: after.version, key: `milestones.${planId('kickoff').replace(/-/g, '_')}.done_on`, value: '2027-01-24' });
    expect((await get(id)).words.ar?.stale).toBe(true);
  });

  it('never says that a report has no summary while its words arrive: a page read at that moment still says that they are being drafted', async () => {
    const { id } = await create({ kind: 'client_progress' });
    const page = await whileReading('due_rule', () => get(id), () => l.built.worker.drain());
    expect(page.words.en !== null || page.drafting).toBe(true);
    expect((await get(id)).words.en).toMatchObject({ kept: 2, dropped: 1 });
  });

  it('prepares every report with Deputy switched off, and the managers write the summary', async () => {
    l.refusing.add('draft_report');
    const { id } = await create({ kind: 'monthly' });
    await l.built.worker.drain();
    const page = await get(id);
    expect(page.words.en).toBeNull();
    await l.api('layla').reports.editWords.mutate({ id, version: page.version, language: 'en', summary: 'The design is late; the rest is on plan.', points: [] });
    expect((await get(id)).words.en?.summary).toMatchObject({ origin: 'added', by: 'Layla Haddad' });
    l.refusing.delete('draft_report');
  });

  /** How Deputy's last run ended, as each of the managers is told. */
  const ends = async (id: string) => [await get(id), await get(id, 'en', 'hana')].map((page) => page.ended);
  const lastRun = async (id: string) => (await l.owner.query('select requested_by, status, error, input_key is not null as sent from assistant_action where subject_id = $1 order by created_at desc, id desc limit 1', [id])).rows[0];

  it('tells every manager that Deputy’s last try failed, whoever asked for it, until a later one succeeds', async () => {
    const [failed, written] = [{ en: 'failed' }, { en: 'written' }];
    const { id } = await create({ kind: 'client_progress' });
    // Nothing has failed while the first words are on their way.
    expect(await get(id)).toMatchObject({ drafting: true, ended: {} });
    l.refusing.add('draft_report');
    try {
      await l.built.worker.drain();
    } finally {
      l.refusing.delete('draft_report');
    }
    expect(await get(id)).toMatchObject({ drafting: false, words: { en: null } });
    expect(await ends(id)).toEqual([failed, failed]);
    // Another report's failure is not this one's.
    const other = await create({ kind: 'client_progress' });
    await l.built.worker.drain();
    expect(await ends(other.id)).toEqual([written, written]);
    expect(await ends(id)).toEqual([failed, failed]);
    // Hana asks again and it goes through, which Layla reads too.
    expect(await l.api('hana').reports.draftWords.mutate({ id })).toEqual({ queued: true });
    await l.built.worker.drain();
    expect(await ends(id)).toEqual([written, written]);
    expect((await get(id)).words.en).toMatchObject({ kept: 2, dropped: 1 });
  });

  it('leaves alone what a manager wrote since Deputy was asked, each language by itself, however long the run waited, and replaces it once it is asked for', async () => {
    const { id } = await create({ kind: 'client_progress', language: 'both' });
    // The run waits for its turn. What counts is when it was asked for, not when it is taken up.
    const page = await get(id, 'en', 'hana');
    await l.api('hana').reports.editWords.mutate({ id, version: page.version, language: 'en', summary: 'Hana wrote this herself.', points: ['Her point.'] });
    await l.built.worker.drain();
    const after = await get(id);
    expect(after.words.en).toMatchObject({ summary: { text: 'Hana wrote this herself.', origin: 'added', by: 'Hana Aziz' }, points: [{ text: 'Her point.', origin: 'added' }] });
    expect(after.words.ar).toMatchObject({ kept: 2, points: [{ origin: 'deputy' }, { origin: 'deputy' }] });
    expect(await ends(id)).toEqual([{ en: 'theirs', ar: 'written' }, { en: 'theirs', ar: 'written' }]);
    // She asks for others with her own before her, and gets them.
    expect(await l.api('hana').reports.draftWords.mutate({ id })).toEqual({ queued: true });
    await l.built.worker.drain();
    expect((await get(id)).words.en).toMatchObject({ summary: null, kept: 2, points: [{ origin: 'deputy' }, { origin: 'deputy' }] });
  });

  it('leaves alone what a manager writes while Deputy is writing', async () => {
    const { id } = await create({ kind: 'client_progress', language: 'both' });
    await l.built.worker.drain();
    const theirs = async () => l.api('hana').reports.editWords.mutate({ id, version: (await get(id)).version, language: 'ar', summary: 'كتبت هناء هذا بنفسها.', points: [] });
    l.answering.set('draft_report', async (request) => {
      if (/in Arabic/.test(request.instruction)) await theirs();
      return { summary: { text: /in Arabic/.test(request.instruction) ? 'يمضي العمل.' : 'The work goes on.', refs: ['E1'] }, points: [], slides: [] };
    });
    try {
      await l.api('layla').reports.draftWords.mutate({ id });
      await l.built.worker.drain();
    } finally {
      l.answering.delete('draft_report');
    }
    const { words } = await get(id);
    expect(words.ar).toMatchObject({ summary: { text: 'كتبت هناء هذا بنفسها.', by: 'Hana Aziz' }, points: [] });
    expect(words.en).toMatchObject({ summary: { text: 'The work goes on.', origin: 'deputy' }, points: [] });
  });

  it('keeps the words that stood where nothing of Deputy’s new ones holds, for that language alone, and doesn’t count them as written', async () => {
    const { id } = await create({ kind: 'client_progress', language: 'both' });
    await l.built.worker.drain();
    const last = async () => (await l.owner.query('select status, error, kept, dropped from assistant_action where subject_id = $1 order by created_at desc limit 1', [id])).rows[0];
    const again = async (holds: (arabic: boolean) => boolean) => {
      l.answering.set('draft_report', (request) => {
        const arabic = /in Arabic/.test(request.instruction);
        // No line says anything of 99 clinics.
        const text = holds(arabic) ? (arabic ? 'يمضي العمل.' : 'The work goes on.') : arabic ? 'صارت 99 عيادة جاهزة.' : 'All 99 clinics are live.';
        return { summary: { text, refs: ['E1'] }, points: [], slides: [] };
      });
      try {
        expect(await l.api('layla').reports.draftWords.mutate({ id })).toEqual({ queued: true });
        await l.built.worker.drain();
      } finally {
        l.answering.delete('draft_report');
      }
      return get(id);
    };
    const page = await get(id);
    await l.api('hana').reports.editWords.mutate({ id, version: page.version, language: 'en', summary: 'Hana wrote this herself.', points: ['Her point.'] });
    const stood = (await get(id)).words;
    // Nothing holds in either language: all stays, and both managers read that Deputy couldn't write them.
    const none = await again(() => false);
    expect(none.words).toEqual(stood);
    expect(await ends(id)).toEqual([{ en: 'failed', ar: 'failed' }, { en: 'failed', ar: 'failed' }]);
    expect(await last()).toEqual({ status: 'failed', error: 'nothing_kept', kept: 0, dropped: 2 });
    // One language holds: it is written, and the other stays.
    const one = await again((arabic) => !arabic);
    expect(one.words.en).toMatchObject({ summary: { text: 'The work goes on.', origin: 'deputy' }, points: [], kept: 1, dropped: 0 });
    expect(one.words.ar).toEqual(stood.ar);
    expect(await last()).toEqual({ status: 'succeeded', error: null, kept: 1, dropped: 1 });
    expect(one.ended).toEqual({ en: 'written', ar: 'failed' });
  });

  it('no longer says that Deputy couldn’t write the words once a manager has written them since, for that language alone', async () => {
    const { id } = await create({ kind: 'client_progress', language: 'both' });
    l.refusing.add('draft_report');
    try {
      await l.built.worker.drain();
    } finally {
      l.refusing.delete('draft_report');
    }
    expect(await ends(id)).toEqual([{ en: 'failed', ar: 'failed' }, { en: 'failed', ar: 'failed' }]);
    // Another change of the report writes no words.
    await l.api('hana').reports.setBlocks.mutate({ id, version: (await get(id)).version, add: [], remove: ['coming_up'] });
    expect((await get(id)).ended).toEqual({ en: 'failed', ar: 'failed' });
    await l.api('hana').reports.editWords.mutate({ id, version: (await get(id)).version, language: 'en', summary: 'Hana wrote this herself.', points: [] });
    expect(await ends(id)).toEqual([{ en: 'theirs', ar: 'failed' }, { en: 'theirs', ar: 'failed' }]);
  });

  it('records a run as failed whose asker manages the project no more, whether it waited or was at work, and the manager who is there reads so and can ask', async () => {
    const hanaIs = (role: string) => l.owner.query('update project_member set role = $3 where project_id = $1 and user_id = $2', [P, DEMO.users.hana.id, role]);
    const { id } = await create({ kind: 'client_progress' }, 'hana');
    try {
      await hanaIs('team');
      await l.built.worker.drain();
      expect(await get(id)).toMatchObject({ drafting: false, ended: { en: 'failed' }, words: { en: null } });
      expect(await lastRun(id)).toEqual({ requested_by: DEMO.users.hana.id, status: 'failed', error: 'not_manager', sent: false });
      // She leaves while Deputy is writing for her: what was sent is recorded too.
      await hanaIs('co_manager');
      expect(await l.api('hana').reports.draftWords.mutate({ id })).toEqual({ queued: true });
      l.answering.set('draft_report', async () => {
        await hanaIs('team');
        return { summary: { text: 'The work goes on.', refs: ['E1'] }, points: [], slides: [] };
      });
      await l.built.worker.drain();
      expect(await get(id)).toMatchObject({ drafting: false, ended: { en: 'failed' }, words: { en: null } });
      expect(await lastRun(id)).toEqual({ requested_by: DEMO.users.hana.id, status: 'failed', error: 'not_manager', sent: true });
    } finally {
      l.answering.delete('draft_report');
      await hanaIs('co_manager');
    }
    expect(await l.api('layla').reports.draftWords.mutate({ id })).toEqual({ queued: true });
    await l.built.worker.drain();
    expect(await ends(id)).toEqual([{ en: 'written' }, { en: 'written' }]);
  });

  it('is approved as it reads while Deputy is at work, and stays so; words that arrive first are never approved unread', async () => {
    const { id } = await create({ kind: 'client_progress' });
    const page = await get(id);
    expect(page.drafting).toBe(true);
    await l.api('layla').reports.approve.mutate({ id, version: page.version, includeOnPurpose: true });
    expect(await get(id)).toMatchObject({ status: 'approved', drafting: false, ended: {} });
    await l.built.worker.drain();
    const approved = await get(id);
    expect(approved).toMatchObject({ status: 'approved', approvalMatches: true, words: { en: null }, drafting: false, ended: {} });
    expect(await lastRun(id)).toMatchObject({ status: 'failed', error: 'not_draft' });
    // Opened again, it is a draft without them, of which that late run says nothing.
    await l.api('layla').reports.reopen.mutate({ id, version: approved.version });
    expect(await get(id)).toMatchObject({ status: 'draft', drafting: false, ended: {} });
    // The other way round: Deputy's words come first, and Layla presses on the page from before them.
    const before = await get(id);
    await l.api('hana').reports.draftWords.mutate({ id });
    await l.built.worker.drain();
    await expect(l.api('layla').reports.approve.mutate({ id, version: before.version, includeOnPurpose: true })).rejects.toSatisfy((e) => code(e) === 'CONFLICT');
    expect(await get(id)).toMatchObject({ status: 'draft', ended: { en: 'written' } });
  });

  it('takes a run up again whose process ended under it, and gives it up once that has happened time after time', async () => {
    const died = (id: string, times: number) => l.owner.query("update job set status = 'running', attempts = $2, locked_until = now() - interval '1 second' where subject_id = $1", [id, times]);
    const asked = () => l.calls.filter((task) => task === 'draft_report').length;
    const once = await create({ kind: 'client_progress' });
    await died(once.id, MAX_CLAIMS - 1);
    await l.built.worker.drain();
    expect(await ends(once.id)).toEqual([{ en: 'written' }, { en: 'written' }]);
    const each = await create({ kind: 'client_progress' });
    await died(each.id, MAX_CLAIMS);
    const before = asked();
    await l.built.worker.drain();
    // It isn't run once more: it is marked, the managers read that there are no words, and either can ask again.
    expect(asked()).toBe(before);
    expect((await l.owner.query('select status, last_error from job where subject_id = $1', [each.id])).rows).toEqual([{ status: 'failed', last_error: 'internal' }]);
    expect(await get(each.id)).toMatchObject({ drafting: false, ended: { en: 'failed' } });
    expect(await l.api('hana').reports.draftWords.mutate({ id: each.id })).toEqual({ queued: true });
    await l.built.worker.drain();
    expect(await ends(each.id)).toEqual([{ en: 'written' }, { en: 'written' }]);
  });

  it('says to both managers that the words are being drafted, whoever asked, and drafts them once; the team is told nothing', async () => {
    const drafting = async (id: string) => [await get(id), await get(id, 'en', 'hana')].map((page) => page.drafting);
    const told = async (id: string) => {
      const out: Record<string, boolean> = {};
      for (const who of ['layla', 'hana', 'yousef', 'omar', 'salma'] as const) out[who] = await toldAtWork(l.owner, DEMO.users[who].id, 'draft_report', id);
      return out;
    };
    const runs = async (id: string) => (await l.owner.query("select status from job where kind = 'draft_report' and subject_id = $1 order by created_at", [id])).rows.map((r) => r.status);
    const { id } = await create({ kind: 'client_progress' });
    expect(await drafting(id)).toEqual([true, true]);
    expect(await told(id)).toEqual({ layla: true, hana: true, yousef: false, omar: false, salma: false });
    await expect(l.api('yousef').reports.get.query({ projectId: P, id, locale: 'en' })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    // Hana's press waits for Layla's run instead of starting one beside it.
    expect(await l.api('hana').reports.draftWords.mutate({ id })).toEqual({ queued: false });
    expect(await runs(id)).toEqual(['queued']);
    await l.built.worker.drain();
    expect(await drafting(id)).toEqual([false, false]);
    expect(await told(id)).toMatchObject({ layla: false, hana: false });
    // Both press at the same moment, and one run starts.
    const pressed = await Promise.all((['layla', 'hana'] as const).map((who) => l.api(who).reports.draftWords.mutate({ id })));
    expect(pressed.map((p) => p.queued).sort()).toEqual([false, true]);
    expect(await runs(id)).toEqual(['done', 'queued']);
    await l.built.worker.drain();
  });

  it('asks Deputy for no words on the sponsor’s one-page summary, which holds the sponsor home’s blocks only', async () => {
    const created = await create({ kind: 'sponsor_summary' });
    expect(created.drafting).toBe(false);
    await l.built.worker.drain();
    const page = await get(created.id);
    expect(page.laid[0]!.blocks.map((b) => b.key)).not.toContain('summary');
    expect(page.words.en).toBeNull();
    expect(await l.api('layla').reports.draftWords.mutate({ id: created.id })).toEqual({ queued: false });
    await expect(l.api('layla').reports.editWords.mutate({ id: created.id, version: page.version, language: 'en', summary: 'A summary.', points: [] })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
  });
});

describe('who may do what, and the live view (sections 12.8 and 15)', { timeout: 60_000 }, () => {
  it('keeps drafts from everyone but the managers', async () => {
    const { id } = await create({ kind: 'weekly_status', audience: 'team' });
    for (const who of ['yousef', 'omar', 'salma'] as const) {
      await expect(l.api(who).reports.get.query({ projectId: P, id, locale: 'en' })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
      await expect(l.api(who).reports.create.mutate({ projectId: P, kind: 'weekly_status', language: 'en' })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    }
    expect((await l.api('yousef').reports.reach.query({ projectId: P })).offered).toBe(false);
  });

  it('shows a sent report to the team it is shared with, offers them the live view of today’s data, and gives observers the frozen copy', async () => {
    const { id } = await create({ kind: 'weekly_status', audience: 'team' });
    let page = await get(id);
    const approved = (await l.api('layla').reports.approve.mutate({ id, version: page.version, includeOnPurpose: true })).version;
    await l.owner.query('begin');
    await l.owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.layla.id, DEMO.org]);
    await l.owner.query("select app.mark_outgoing_sent($1, $2, '2027-03-10', array['team', 'observer']::project_role[], null, null, $3)", [id, approved, JSON.stringify([{ name: 'Yousef Karim', party: 'Sarab Systems' }])]);
    await l.owner.query('commit');
    expect((await l.api('yousef').reports.reach.query({ projectId: P })).offered).toBe(true);
    // The page says days as its project counts them, and tells the managers alone which day its figures are from.
    expect(page).toMatchObject({ today: '2027-03-10', composedOn: '2027-03-10' });
    expect(page.laid[0]!.period).toMatch(/^\d{1,2}( \w+)?( \d{4})? to 10 March 2027$/);
    const shared = await l.api('yousef').reports.get.query({ projectId: P, id, locale: 'en' });
    expect(shared).toMatchObject({ view: 'shared', live: true, sentOn: '2027-03-10', today: '2027-03-10' });
    expect(shared).not.toHaveProperty('composedOn');
    expect(shared).not.toHaveProperty('ended');
    const live = await l.api('yousef').reports.live.query({ projectId: P, id, locale: 'ar' });
    expect(live.sentOn).toBe('2027-03-10');
    expect(live.paper.parts.flatMap((p) => p.blocks)).toContain('status');
    expect(live.paper.parts.flatMap((p) => p.blocks)).not.toContain('budget');
    // Observers read the frozen copy only.
    const frozen = await observer.reports.get.query({ projectId: P, id, locale: 'en' });
    expect(frozen).toMatchObject({ view: 'shared', live: false });
    await expect(observer.reports.live.query({ projectId: P, id, locale: 'en' })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    // The managers' Sent lists it with who it went to.
    const sent = await l.api('layla').reports.list.query({ projectId: P, view: 'sent' });
    expect(sent.reports.find((r) => r.id === id)).toMatchObject({ status: 'sent', recipients: [{ name: 'Yousef Karim', party: 'Sarab Systems' }] });
    page = await get(id);
    expect(page.actions).toMatchObject({ edit: false, approve: false, live: true });
  });
});

describe('the copy a client’s representative reads in the app (sections 12.4 and 12.8)', { timeout: 60_000 }, () => {
  it('is what their files carry: no value computed beside a figure edited by hand, no editor’s name and no source', async () => {
    const { id } = await create({ kind: 'client_progress' });
    let page = await get(id, 'en', 'hana');
    const done = page.laid[0]!.blocks.find((b) => b.key === 'milestones')!.figures.filter((f) => f.key.endsWith('.done_on')).at(-1)!;
    let v = (await l.api('hana').reports.editFigure.mutate({ id, version: page.version, key: done.key, value: '2027-01-24' })).version;
    v = (await l.api('hana').reports.editWords.mutate({ id, version: v, language: 'en', summary: 'The design review is with Qamar Health Cluster.', points: [] })).version;
    page = await get(id);
    expect(page.laid[0]!.blocks.flatMap((b) => b.figures).find((f) => f.key === done.key)).toMatchObject({ edited: { by: 'Hana Aziz' }, computedText: done.value });
    v = (await l.api('layla').reports.approve.mutate({ id, version: page.version, includeOnPurpose: true })).version;
    const salma = (await l.api('layla').reportDelivery.sendOptions.query({ id })).recipients.find((r) => r.name === 'Salma Rahman')!.pick;
    await l.api('layla').reportDelivery.markSent.mutate({ id, version: v, sentOn: '2027-03-10', share: [], recipients: [salma] });
    const shared = await l.api('salma').reports.get.query({ projectId: P, id, locale: 'en' });
    if (shared.view !== 'shared') throw new Error('Expected the shared copy');
    const figures = shared.laid.flatMap((laid) => laid.blocks.flatMap((b) => b.figures));
    expect(figures.find((f) => f.key === done.key)).toMatchObject({ value: '24 January 2027', computedText: '24 January 2027', edited: null, source: null, editable: false });
    expect(figures.every((f) => f.edited === null && f.source === null && f.computedText === f.value)).toBe(true);
    expect(shared.laid.flatMap((laid) => laid.blocks.flatMap((b) => b.lines)).every((x) => x.source === null)).toBe(true);
    expect(shared.words.en?.summary).toEqual(expect.objectContaining({ text: 'The design review is with Qamar Health Cluster.', origin: null, by: null }));
    expect(JSON.stringify([shared.laid, shared.words])).not.toContain('Hana Aziz');
    // It waits for her on her Today until she has opened it, and nobody else can say that it was opened.
    const waits = async (who: 'salma' | 'layla' | 'omar') => (await l.api(who).matters.list.query({ projectId: P })).matters.flatMap((m) => (m.kind === 'given' ? [m.paper.id] : []));
    expect([await waits('salma'), await waits('layla'), await waits('omar')]).toEqual([[id], [], []]);
    await expect(l.api('omar').matters.opened.mutate({ projectId: P, id })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    for (let times = 0; times < 2; times += 1) await l.api('salma').matters.opened.mutate({ projectId: P, id });
    expect(await waits('salma')).toEqual([]);
    // The managers' history copy keeps both values and who edited it.
    expect((await get(id)).laid[0]!.blocks.flatMap((b) => b.figures).find((f) => f.key === done.key)).toMatchObject({ edited: { by: 'Hana Aziz' } });
  });
});

describe('what a client report says we owe (section 12.3)', { timeout: 60_000 }, () => {
  it('names a recurring duty once, at its next date, besides any date gone by unmarked', async () => {
    // Annex B's monthly report to the steering committee, a duty of ours from 31 March 2027, once the reading is confirmed.
    await readAndConfirm(l);
    await confirmProposed(l, 'layla', (await fact(l, 'obligation', 'steering committee')).id, { firstOn: '2027-03-31' });
    const { id } = await l.api('layla').reports.create.mutate({ projectId: P, kind: 'client_progress', language: 'en', milestoneTaskId: null });
    const page = await l.api('layla').reports.get.query({ projectId: P, id, locale: 'en' });
    if (page.view !== 'manager') throw new Error('Expected the managers’ page');
    const owed = page.laid[0]!.blocks.find((b) => b.key === 'we_owe')!.lines.map((x) => x.text);
    expect(owed.filter((x) => x.startsWith('Report progress to the steering committee'))).toEqual(['Report progress to the steering committee: due 31 March 2027 (Annex B, B.3).']);
  });

  it('names the clause a date comes from, in each language of the report', async () => {
    await confirmProposed(l, 'layla', (await fact(l, 'obligation', 'written progress report')).id, { firstOn: '2027-03-11' });
    const { id } = await l.api('layla').reports.create.mutate({ projectId: P, kind: 'client_progress', language: 'both', milestoneTaskId: null });
    const page = await l.api('layla').reports.get.query({ projectId: P, id, locale: 'en' });
    if (page.view !== 'manager') throw new Error('Expected the managers’ page');
    const lines = (laid: (typeof page.laid)[number], key: string) => (laid.blocks.find((b) => b.key === key)?.lines ?? []).map((x) => x.text.replace(/[\u2066-\u2069]/g, ''));
    const about = page.laid.map((laid) => [...lines(laid, 'we_owe'), ...lines(laid, 'coming_up')].filter((x) => /progress|تقرير/.test(x)));
    // The report due on 11 March is the one they are reading, so what is said of it is when the next one comes. Each duty stands once.
    expect(about).toEqual([
      ['Report progress to the steering committee: due 31 March 2027 (Annex B, B.3).', 'Next progress report: 25 March 2027 (Clause 6.2).'],
      ['Report progress to the steering committee: الاستحقاق 31 مارس 2027 (الملحق ب، B.3).', 'تقرير التقدّم التالي: 25 مارس 2027 (البند 6.2).'],
    ]);
  });

  it('gives our own side each duty of the contract once, by its own name and at its next date', async () => {
    const { id } = await l.api('layla').reports.create.mutate({ projectId: P, kind: 'weekly_status', language: 'en', milestoneTaskId: null });
    const page = await l.api('layla').reports.get.query({ projectId: P, id, locale: 'en' });
    if (page.view !== 'manager') throw new Error('Expected the managers’ page');
    const next = page.laid[0]!.blocks.find((b) => b.key === 'coming_up')!.lines.map((x) => x.text);
    expect(next.filter((x) => x.startsWith('Send the Client a written progress report'))).toEqual(['Send the Client a written progress report: 11 March 2027 (Clause 6.2).']);
  });

  it('asks the managers whether a risk is still unlikely when the day its own clause sets is now expected to pass', async () => {
    const noted = async (locale: 'en' | 'ar') => {
      const { id } = await l.api('layla').reports.create.mutate({ projectId: P, kind: 'monthly', language: 'en', milestoneTaskId: null });
      const page = await l.api('layla').reports.get.query({ projectId: P, id, locale });
      if (page.view !== 'manager') throw new Error('Expected the managers’ page');
      return (page.notes.blocks.find((n) => n.block === 'risks')?.notes ?? []).map((x) => x.text.replace(/[\u2066-\u2069]/g, ''));
    };
    // The risk quotes no clause: nothing says which day it is about.
    expect(await noted('en')).toEqual([]);
    await l.owner.query('begin');
    await l.owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.layla.id, DEMO.org]);
    await l.owner.query(
      `insert into citation (id, org_id, project_id, subject_type, subject_id, passage_id, quote, start_offset, end_offset)
       select app.uuidv7(), c.org_id, c.project_id, 'register_entry', $2, c.passage_id, c.quote, c.start_offset, c.end_offset
       from citation c join passage p on p.id = c.passage_id where c.project_id = $1 and c.subject_type = 'contract_item' and p.clause_ref = '4.4' limit 1`,
      [P, FIXTURE.risk('penalty')],
    );
    await l.owner.query('commit');
    expect(await noted('en')).toEqual(['“A late go-live triggers the delay penalty” is rated as unlikely. Go-live is due 31 August 2027 and now comes 26 September 2027 if the rest goes to plan. Does the rating still hold?']);
    expect((await noted('ar'))[0]).toMatch(/^احتمال “A late go-live triggers the delay penalty” مقدَّر بأنه منخفض، واستحقاق Go-live في 31 أغسطس 2027،/);
  });
});

describe('budget figures never reach the team or observers, even on purpose (sections 2 and 12.5)', { timeout: 120_000 }, () => {
  const sponsorOnly = ['risks', 'issues', 'decisions', 'changes', 'needs_from_sponsor'] as const;
  const statusWords = (page: Managed) => page.laid[0]!.blocks.find((b) => b.key === 'status')!.lines.map((x) => x.text);
  const plain = 'The costs entered are more than the whole budget.';
  const amounts = 'Costs entered, SAR\u00a03,706,500, are more than the whole budget, SAR\u00a03,600,000.';
  const recipient = async (id: string, name: string) => (await l.api('layla').reportDelivery.sendOptions.query({ id })).recipients.find((r) => r.name === name)!.pick;
  /** Every key that names an amount in a document's content as a reader's own session reads it. */
  const amountKeys = async (who: string, id: string) => {
    const c = await l.pools.app.connect();
    try {
      await c.query('begin');
      await c.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [who, DEMO.org]);
      const content = (await c.query('select content from app.shared_outgoing($1) where id = $2', [P, id])).rows[0]?.content;
      await c.query('rollback');
      return { read: content !== undefined, keys: JSON.stringify(content ?? {}).match(/"[A-Za-z]*Minor"|"unit":"minor"/g) ?? [] };
    } finally {
      c.release();
    }
  };

  it('words a shared report’s status without amounts, refuses the team and observers a report whose status names them, and gives their sessions no amount', async () => {
    // A weekly status for the sponsor, sent while the costs are within the budget, and shared with the team and observers.
    const early = await create({ kind: 'weekly_status', audience: 'sponsor' });
    let page = await get(early.id);
    await l.api('layla').reports.setBlocks.mutate({ id: early.id, version: page.version, add: [], remove: [...sponsorOnly] });
    page = await get(early.id);
    let v = (await l.api('layla').reports.approve.mutate({ id: early.id, version: page.version, includeOnPurpose: true })).version;
    expect((await l.api('layla').reportDelivery.sendOptions.query({ id: early.id })).refusals).toEqual([]);
    await l.api('layla').reportDelivery.markSent.mutate({ id: early.id, version: v, sentOn: '2027-03-10', share: ['team', 'observer', 'sponsor'], recipients: [await recipient(early.id, 'Omar Saleh')] });

    // A cost takes the costs entered past the whole budget: Off track at once.
    const line = (await l.owner.query('select id from budget_line where project_id = $1 order by created_at, id limit 1', [P])).rows[0].id as string;
    await l.api('layla').budget.addCost.mutate({ projectId: P, cost: { lineId: line, amountMinor: '330000000', incurredOn: '2027-03-09', description: 'Servers bought outright', reference: null } });
    expect((await l.api('omar').status.read.query({ projectId: P })).status).toBe('off_track');

    // Yousef's live view of it names no amount: they read no budget. The costs passed it on the day the servers were bought.
    const live = await l.api('yousef').reports.live.query({ projectId: P, id: early.id, locale: 'en' });
    expect([live.paper.head, live.paper.sub].join(' ')).toMatch(/^Off track since 9\sMarch: .*more is spent than the whole budget/);
    expect(JSON.stringify(live)).not.toMatch(/SAR|ريال/);

    // A weekly status for the sponsor now names the amounts, so the team and observer ticks are refused, on the sheet and by the database.
    const sponsor = await create({ kind: 'weekly_status', audience: 'sponsor' });
    page = await get(sponsor.id);
    await l.api('layla').reports.setBlocks.mutate({ id: sponsor.id, version: page.version, add: [], remove: [...sponsorOnly] });
    page = await get(sponsor.id);
    expect(statusWords(page)).toContain(amounts);
    v = (await l.api('layla').reports.approve.mutate({ id: sponsor.id, version: page.version, includeOnPurpose: true })).version;
    expect((await l.api('layla').reportDelivery.sendOptions.query({ id: sponsor.id })).refusals).toEqual([
      { role: 'team', reason: 'budget' },
      { role: 'observer', reason: 'budget' },
    ]);
    for (const share of [['team'], ['observer']] as const) {
      await expect(
        l.api('layla').reportDelivery.markSent.mutate({ id: sponsor.id, version: v, sentOn: '2027-03-10', share: [...share], recipients: [await recipient(sponsor.id, 'Omar Saleh')] }),
      ).rejects.toSatisfy((e) => message(e) === 'shareRefused');
    }
    await l.api('layla').reportDelivery.markSent.mutate({ id: sponsor.id, version: v, sentOn: '2027-03-10', share: ['sponsor'], recipients: [await recipient(sponsor.id, 'Omar Saleh')] });
    expect(JSON.stringify(await l.api('omar').reports.get.query({ projectId: P, id: sponsor.id, locale: 'en' }))).toContain(amounts);
    await expect(l.api('yousef').reports.get.query({ projectId: P, id: sponsor.id, locale: 'en' })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');

    // A weekly status for the team keeps the cost reason without its amounts, and is shared with the team and observers.
    const team = await create({ kind: 'weekly_status', audience: 'team' });
    page = await get(team.id);
    expect(statusWords(page)).toContain(plain);
    expect(JSON.stringify(page.laid)).not.toMatch(/SAR/);
    v = (await l.api('layla').reports.approve.mutate({ id: team.id, version: page.version, includeOnPurpose: true })).version;
    expect((await l.api('layla').reportDelivery.sendOptions.query({ id: team.id })).refusals).toEqual([]);
    await l.api('layla').reportDelivery.markSent.mutate({ id: team.id, version: v, sentOn: '2027-03-10', share: ['team', 'observer'], recipients: [await recipient(team.id, 'Yousef Karim')] });
    for (const reader of [l.api('yousef'), observer]) {
      const shared = await reader.reports.get.query({ projectId: P, id: team.id, locale: 'en' });
      expect(JSON.stringify(shared)).toContain(plain);
      expect(JSON.stringify(shared)).not.toMatch(/SAR/);
    }
    // No amount is in what the team's and observers' sessions read of any report shared with them.
    for (const who of [DEMO.users.yousef.id, OBSERVER.id]) {
      for (const id of [early.id, team.id]) expect(await amountKeys(who, id)).toEqual({ read: true, keys: [] });
      expect(await amountKeys(who, sponsor.id)).toEqual({ read: false, keys: [] });
    }
  });
});

describe('the days a report names are the project’s own (sections 9.7 and 14)', { timeout: 120_000 }, () => {
  it('dates the project manager’s note on the project’s calendar, as the pinned date sets it', async () => {
    await l.api('layla').status.writeNote.mutate({ projectId: P, body: 'Qamar has the solution design for review.' });
    const { id } = await create({ kind: 'weekly_status', audience: 'sponsor' });
    const status = (await l.owner.query('select content from outgoing where id = $1', [id])).rows[0].content.blocks.find((b: { key: string }) => b.key === 'status');
    expect(status.note).toMatchObject({ by: 'Layla Haddad', on: '2027-03-10' });
    expect(JSON.stringify((await get(id)).laid)).toContain('10 March 2027');
  });

  it('leaves the note beside the status out of a client’s report, for the page says that only people on the project read it', async () => {
    const note = 'Qamar is slow to answer, and we wait.';
    await l.api('layla').status.writeNote.mutate({ projectId: P, body: note });
    const { id } = await create({ kind: 'steering_pack', audience: 'client' });
    const page = await get(id);
    await l.api('layla').reports.setBlocks.mutate({ id, version: page.version, add: ['status'], remove: [] });
    const { rows } = await l.owner.query('select content from outgoing where id = $1', [id]);
    expect(rows[0].content.blocks.map((b: { key: string }) => b.key)).toContain('status');
    expect(JSON.stringify([rows[0].content, (await get(id)).laid])).not.toContain(note);
  });

  it('lays out Deputy’s lines on the project’s today, not the UTC day, so its words match the page', async () => {
    // A time zone whose day is not the UTC day right now: fourteen hours ahead from 10:00 UTC, eleven behind before.
    const zone = new Date().getUTCHours() >= 10 ? 'Pacific/Kiritimati' : 'Pacific/Pago_Pago';
    const day = (timeZone: string) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const [local, utc] = [day(zone), day('UTC')];
    expect(local).not.toBe(utc);
    const pinned = l.env.ALMODEER_TODAY;
    const was = (await l.owner.query('select time_zone from project where id = $1', [P])).rows[0].time_zone as string;
    await l.owner.query('update project set time_zone = $2 where id = $1', [P, zone]);
    l.setToday(undefined);
    try {
      // A question to the sponsor due on the earlier of the two days, so a line says whether it is still needed by then.
      const due = local < utc ? local : utc;
      const asked = await l.api('layla').decisions.create.mutate({ projectId: P, question: 'Approve a second test environment?', context: null, decideBy: due, taskId: null, involved: [], options: [], ask: null });
      await l.api('layla').decisions.addressSponsor.mutate({ id: asked.id, version: asked.version, personId: DEMO.people.omar, asks: 'approve', decideBy: due, ask: true });
      const { id } = await create({ kind: 'weekly_status', audience: 'sponsor' });
      await l.built.worker.drain();
      const page = await get(id);
      expect(page.laid[0]!.blocks.find((b) => b.key === 'needs_from_sponsor')!.lines.some((x) => x.text.includes('Approve a second test environment'))).toBe(true);
      expect(page.words.en).toMatchObject({ stale: false });
    } finally {
      await l.owner.query('update project set time_zone = $2 where id = $1', [P, was]);
      l.setToday(pinned);
    }
  });
});

describe('a saved custom report added to a draft as a block (section 12.3)', { timeout: 120_000 }, () => {
  const query = (over: Record<string, unknown>) => ({ measures: ['risks_open'], dimensions: ['attention'], filters: [], period: { kind: 'relative' as const, which: 'this' as const, unit: 'year' as const }, sort: null, ...over });
  const save = async (name: string, over: Record<string, unknown> = {}) =>
    (await l.api('layla').customReports.save.mutate({ projectId: P, name, request: null, query: query(over) as never, actionId: null })).id;

  it('holds its values as report figures with their sources, follows the audience rules, and is exported as a table', async () => {
    const risks = await save('Open risks by attention');
    const spent = await save('Costs by budget line', { measures: ['spent'], dimensions: ['budget_line'] });
    // For the sponsor both are offered, and neither is flagged.
    const { id } = await create({ kind: 'monthly', audience: 'sponsor', language: 'both' });
    let page = await get(id);
    expect(page.customChoices.map((c) => [c.name, c.flagged])).toEqual([
      ['Costs by budget line', false],
      ['Open risks by attention', false],
    ]);
    await l.api('layla').reports.setCustom.mutate({ id, version: page.version, add: [risks], remove: [] });
    page = await get(id);
    expect(page.customChoices.map((c) => c.id)).toEqual([spent]);
    const block = page.laid[0]!.blocks.find((b) => b.key === 'custom')!;
    expect(block.lines[0]!.text).toMatch(/^Open risks by attention, from 1 January 2027 to 31 December 2027:$/);
    expect(block.lines.at(-1)!.text).toMatch(/^In all: \d+ open risks?\.$/);
    expect(block.figures.length).toBeGreaterThan(0);
    for (const f of block.figures) expect(f.source).toMatchObject({ measure: 'risks_open', savedReportId: risks });
    const rows = (await l.owner.query("select count(*)::int as n from report_figure where report_id = $1 and source ? 'savedReportId'", [id])).rows[0].n;
    expect(rows).toBe(block.figures.length);
    // Its files show it as a table in each language, filling the template field `custom`.
    const stored = FrozenReportContent.parse((await l.owner.query('select content from outgoing where id = $1', [id])).rows[0].content);
    const parts = stored.blocks.find((b) => b.key === 'custom')!.parts;
    const table = parts.find((p) => p.type === 'table');
    expect(table).toMatchObject({ type: 'table', field: 'custom' });
    if (table?.type !== 'table') throw new Error('Expected a table');
    expect(table.header).toHaveLength(2);
    expect(table.header.every((h) => h.en && h.ar)).toBe(true);
    expect(Object.values(stored.figures).filter((f) => f.source?.en?.includes('Open risks by attention'))).toHaveLength(rows);
    // Sharing it: its count takes in risks not marked safe to share outside, so the team and observers are refused.
    await l.api('layla').reports.approve.mutate({ id, version: page.version, includeOnPurpose: true });
    expect((await l.api('layla').reportDelivery.sendOptions.query({ id })).refusals).toEqual(
      expect.arrayContaining([
        { role: 'team', reason: 'internal_entries' },
        { role: 'observer', reason: 'internal_entries' },
      ]),
    );

    // For the team, the open risks are flagged and the costs never offered.
    const team = await create({ kind: 'weekly_status', audience: 'team' });
    page = await get(team.id);
    expect(page.customChoices.map((c) => [c.name, c.flagged])).toEqual([['Open risks by attention', true]]);
    await expect(l.api('layla').reports.setCustom.mutate({ id: team.id, version: page.version, add: [spent], remove: [] })).rejects.toSatisfy((e) => message(e) === 'notOffered');
    await l.api('layla').reports.setCustom.mutate({ id: team.id, version: page.version, add: [risks], remove: [] });
    page = await get(team.id);
    expect(page.flagged.blocks).toContain('custom');
    await expect(l.api('layla').reports.approve.mutate({ id: team.id, version: page.version, includeOnPurpose: false })).rejects.toSatisfy((e) => message(e) === 'flagsNotIncluded');
    // Removing it takes its figures with it.
    await l.api('layla').reports.setCustom.mutate({ id: team.id, version: page.version, add: [], remove: [risks] });
    page = await get(team.id);
    expect(page.laid[0]!.blocks.map((b) => b.key)).not.toContain('custom');
    expect((await l.owner.query("select count(*)::int as n from report_figure where report_id = $1 and source ? 'savedReportId'", [team.id])).rows[0].n).toBe(0);
  });
});

describe('one fact that a report gives in two places (section 12.4)', { timeout: 60_000 }, () => {
  it('is changed by hand in both, also where a part comes back later, and goes back to the records in both', async () => {
    // A decision made today stands among the month's decisions and among what changed.
    const options = [{ label: 'Yes', consequence: null }, { label: 'No', consequence: null }];
    const made = await l.api('layla').decisions.create.mutate({ projectId: P, question: 'Move the weekly call to Sunday?', context: null, decideBy: null, taskId: null, involved: [], options, ask: null });
    await l.api('layla').decisions.decide.mutate({ id: made.id, version: made.version, optionId: 'manager-1', reason: 'Everyone can join.', agreedWith: [], lookBackOn: null, language: 'en' });
    const { id } = await create({ kind: 'monthly' }, 'hana');
    let page = await get(id, 'en', 'hana');
    const record = made.id.replace(/-/g, '_');
    const at = () => [`decisions.${record}.decided_on`, `changed_since.${record}`].map((k) => page.laid[0]!.blocks.flatMap((b) => b.figures).find((f) => f.key === k));
    expect(at()).toMatchObject([{ value: '10 March 2027' }, { value: '10 March 2027' }]);
    let v = (await l.api('hana').reports.editFigure.mutate({ id, version: page.version, key: `changed_since.${record}`, value: '2027-03-09' })).version;
    page = await get(id, 'en', 'hana');
    expect(at()).toMatchObject([{ value: '9 March 2027', edited: { by: 'Hana Aziz' } }, { value: '9 March 2027', edited: { by: 'Hana Aziz' } }]);
    v = (await l.api('hana').reports.setBlocks.mutate({ id, version: v, add: [], remove: ['changed_since'] })).version;
    v = (await l.api('hana').reports.setBlocks.mutate({ id, version: v, add: ['changed_since'], remove: [] })).version;
    page = await get(id, 'en', 'hana');
    expect(at()).toMatchObject([{ value: '9 March 2027' }, { value: '9 March 2027' }]);
    await l.api('hana').reports.editFigure.mutate({ id, version: v, key: `decisions.${record}.decided_on`, value: null });
    page = await get(id, 'en', 'hana');
    expect(at()).toMatchObject([{ value: '10 March 2027', edited: null }, { value: '10 March 2027', edited: null }]);
  });
});

/** Last in the file: the status recorded for a later day stands for the days before it too. */
describe('a client’s report on a later day (section 12.3)', { timeout: 60_000 }, () => {
  it('still owes a progress report that never came, besides the one in the client’s hand', async () => {
    l.setToday('2027-03-27');
    try {
      const { id } = await l.api('layla').reports.create.mutate({ projectId: P, kind: 'client_progress', language: 'en', milestoneTaskId: null });
      const page = await l.api('layla').reports.get.query({ projectId: P, id, locale: 'en' });
      if (page.view !== 'manager') throw new Error('Expected the managers’ page');
      const lines = (key: string) => (page.laid[0]!.blocks.find((b) => b.key === key)?.lines ?? []).map((x) => x.text).filter((x) => /written progress report|Next progress report/.test(x));
      expect(lines('we_owe')).toEqual(['Send the Client a written progress report: due 11 March 2027 (Clause 6.2). Not done yet.']);
      expect(lines('coming_up')).toEqual(['Next progress report: 8 April 2027 (Clause 6.2).']);
    } finally {
      l.setToday('2027-03-10');
    }
  });
});

/** After the later day above: a report made on one day and opened on the next. */
describe('one press makes the report from today’s facts (section 12.3), and what has changed since it was approved (section 12.5)', { timeout: 120_000 }, () => {
  const now = (language: 'en' | 'ar' = 'en') => l.api('layla').reports.now.mutate({ projectId: P, kind: 'client_progress', language });
  /** Puts every client's report that waits out of the way, so that the press starts from nothing. */
  async function clear() {
    for (const r of (await l.owner.query<{ id: string; version: number }>(`select o.id, o.version from outgoing o join report r on r.outgoing_id = o.id where o.project_id = $1 and r.kind = 'client_progress' and o.status in ('draft', 'approved')`, [P])).rows)
      await l.api('layla').reports.cancel.mutate({ id: r.id, version: r.version });
  }
  const approve = async (id: string) => l.api('layla').reports.approve.mutate({ id, version: (await get(id)).version, includeOnPurpose: true });

  it('asks nothing first: it is for the client, opens the one that waits, and keeps the languages of the last one', async () => {
    await clear();
    const { id } = await now('ar');
    const made = await get(id);
    expect(made).toMatchObject({ kind: 'client_progress', audience: 'client', party: 'Qamar Health Cluster', status: 'draft', period: { to: '2027-03-10' } });
    // The same press again opens it, by either manager, with what was changed in it.
    await l.api('hana').reports.setUp.mutate({ id, version: made.version, language: 'both' });
    expect(await l.api('hana').reports.now.mutate({ projectId: P, kind: 'client_progress', language: 'en' })).toEqual({ id, approved: false });
    expect((await get(id)).papers.map((p) => p.language)).toEqual(['en', 'ar']);
    // Approved today, it is today's report, and whoever asks again is told so.
    await approve(id);
    expect(await now()).toEqual({ id, approved: true });
    // Given, it is done with, and the next press makes the next one, for the days after it.
    await l.api('layla').reportDelivery.markSent.mutate({ id, version: (await get(id)).version, sentOn: '2027-03-10', share: [], recipients: [(await l.api('layla').reportDelivery.sendOptions.query({ id })).recipients[0]!.pick] });
    l.setToday('2027-03-11');
    try {
      const next = await now();
      expect(next.id).not.toBe(id);
      expect(await get(next.id)).toMatchObject({ status: 'draft', title: 'Client progress report, 11 March 2027', period: { from: '2027-03-11', to: '2027-03-11' } });
      expect((await get(next.id)).papers).toHaveLength(2);
      // Left until the next day, it is brought up to that day and says so.
      l.setToday('2027-03-12');
      expect(await now()).toEqual(next);
      expect(await get(next.id)).toMatchObject({ title: 'Client progress report, 12 March 2027', period: { from: '2027-03-11', to: '2027-03-12' }, composedOn: '2027-03-12' });
    } finally {
      l.setToday('2027-03-10');
    }
    await expect(l.api('yousef').reports.now.mutate({ projectId: P, kind: 'client_progress', language: 'en' })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
  });

  it('makes the next one where the last was given, opened again and left: that one stays what it is, and its link shows what was given', async () => {
    await clear();
    const { id } = await now();
    await approve(id);
    const token = (await l.api('layla').reportDelivery.makeLink.mutate({ id, days: 30 })).url.split('/').at(-1)!;
    const given = async () => (await l.owner.query<{ day: string; content: { composedOn?: string } }>('select s.period_to::text as day, s.content from app.linked_report($1) s', [token])).rows[0]!;
    const first = await given();
    await l.api('layla').reports.reopen.mutate({ id, version: (await get(id)).version });
    // On the same day the press opens it again: it is today's report still.
    expect(await now()).toEqual({ id, approved: false });
    const left = await get(id);
    // Four weeks later.
    await l.owner.query("update outgoing_approval set approved_at = approved_at - interval '28 days' where outgoing_id = $1", [id]);
    l.setToday('2027-04-07');
    try {
      const next = await now();
      expect(next).toEqual({ id: expect.not.stringContaining(id), approved: false });
      expect(await get(next.id)).toMatchObject({ status: 'draft', period: { to: '2027-04-07' } });
      expect(await get(id)).toMatchObject({ status: 'draft', version: left.version, period: left.period });
      await approve(next.id);
      expect(await given()).toEqual(first);
    } finally {
      l.setToday('2027-03-10');
    }
  });

  it('makes one of two presses at the same moment', async () => {
    await clear();
    const [mine, theirs] = await Promise.all([now(), l.api('hana').reports.now.mutate({ projectId: P, kind: 'client_progress', language: 'en' })]);
    expect(theirs.id).toBe(mine.id);
  });

  it('is set up on the paper: the days it covers, never ahead of today, and never for a company that is no client of the project', async () => {
    await clear();
    const { id } = await now();
    const setUp = async (to: { period?: { from: string; to: string }; partyId?: string; language?: 'en' | 'ar' | 'both' }) => l.api('layla').reports.setUp.mutate({ id, version: (await get(id)).version, ...to });
    await setUp({ period: { from: '2027-02-01', to: '2027-02-28' }, language: 'ar' });
    expect(await get(id)).toMatchObject({ period: { from: '2027-02-01', to: '2027-02-28' }, title: expect.stringMatching(/10 مارس 2027/) });
    // A period that somebody ended elsewhere stays theirs.
    await now();
    expect((await get(id)).period).toEqual({ from: '2027-02-01', to: '2027-02-28' });
    await expect(setUp({ period: { from: '2027-03-01', to: '2027-03-11' } })).rejects.toSatisfy((e) => message(e) === 'badPeriod');
    await expect(setUp({ period: { from: '2027-03-09', to: '2027-03-01' } })).rejects.toSatisfy((e) => message(e) === 'badPeriod');
    await expect(setUp({ partyId: DEMO.org })).rejects.toSatisfy((e) => message(e) === 'notOffered');
    // Nobody else's change is written over.
    await expect(l.api('hana').reports.setUp.mutate({ id, version: 1, language: 'en' })).rejects.toSatisfy((e) => code(e) === 'CONFLICT');
    expect((await get(id)).papers.map((p) => p.language)).toEqual(['ar']);
    // Ended today again, on a later day, it is that day's report and goes on with its facts, still from the day chosen.
    l.setToday('2027-03-12');
    try {
      await setUp({ period: { from: '2027-02-01', to: '2027-03-12' } });
      expect(await get(id)).toMatchObject({ date: '2027-03-12', title: expect.stringMatching(/12 مارس 2027/) });
      l.setToday('2027-03-13');
      await now();
      expect(await get(id)).toMatchObject({ date: '2027-03-13', period: { from: '2027-02-01', to: '2027-03-13' } });
    } finally {
      l.setToday('2027-03-10');
    }
  });

  it('keeps the days that a month’s report told of since it was made, until one is given, and takes a later first day from whoever sets it', async () => {
    const pack = () => l.api('hana').reports.now.mutate({ projectId: P, kind: 'steering_pack', language: 'en' });
    for (const r of (await l.owner.query<{ id: string; version: number }>(`select o.id, o.version from outgoing o join report r on r.outgoing_id = o.id where o.project_id = $1 and r.kind = 'steering_pack' and o.status in ('draft', 'approved')`, [P])).rows) await l.api('layla').reports.cancel.mutate({ id: r.id, version: r.version });
    const { id } = await pack();
    expect((await get(id)).period).toEqual({ from: '2027-03-01', to: '2027-03-10' });
    l.setToday('2027-04-02');
    try {
      // March isn't lost as April begins.
      await pack();
      expect((await get(id)).period).toEqual({ from: '2027-03-01', to: '2027-04-02' });
      // The day on which a new one would begin is a choice here.
      await l.api('hana').reports.setUp.mutate({ id, version: (await get(id)).version, period: { from: '2027-04-01', to: '2027-04-02' } });
      l.setToday('2027-04-05');
      await pack();
      expect((await get(id)).period).toEqual({ from: '2027-04-01', to: '2027-04-05' });
    } finally {
      l.setToday('2027-03-10');
    }
  });

  it('names what has changed since it was approved, takes it over in one press, and asks for the approval anew', async () => {
    await clear();
    const { id } = await now('en');
    await l.api('layla').reports.setUp.mutate({ id, version: (await get(id)).version, language: 'en' });
    const since = (locale: 'en' | 'ar' = 'en') => l.api('hana').reports.since.query({ projectId: P, id, locale });
    expect(await since()).toBeNull();
    await approve(id);
    expect((await since())!.facts).toEqual([]);
    const task = planId('m3');
    const mark = async (status: 'done' | 'not_started') => {
      const { version } = (await l.owner.query<{ version: number }>('select version from plan_task where id = $1', [task])).rows[0]!;
      await l.api('layla').tasks.updateProgress.mutate({ taskId: task, version, status });
    };
    await mark('done');
    const changed = (await since())!;
    expect(changed.facts.filter((f) => f.id === `dates:${task}`)).toEqual([{ id: `dates:${task}`, how: 'changed', name: 'Integration complete', was: null, now: expect.stringMatching(/^Done/) }]);
    // The same change has the same mark in either language, so what is kept is kept for both.
    expect((await since('ar'))!.mark).toBe(changed.mark);
    // It changes nothing in what was approved.
    const row = async () => (await get(id)).papers[0]!.parts.flatMap((p) => (p.kind === 'dates' ? p.rows : [])).find((r) => r.id === task)!;
    expect((await row()).state).toBeNull();
    await expect(l.api('hana').reports.takeOver.mutate({ id, version: (await get(id)).version })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await l.api('layla').reports.takeOver.mutate({ id, version: (await get(id)).version });
    expect((await get(id)).status).toBe('draft');
    expect((await row()).state?.text).toMatch(/^Done/);
    expect(await since()).toBeNull();
    await approve(id);
    expect((await since())!.facts).toEqual([]);
    await mark('not_started');
    // What is done on a later day, which the paper doesn't tell of yet, is done, and not gone from it.
    await l.api('layla').reports.takeOver.mutate({ id, version: (await get(id)).version });
    await approve(id);
    l.setToday('2027-03-12');
    try {
      expect((await since())!.facts).toEqual([]);
      await mark('done');
      expect((await since())!.facts.filter((f) => f.id === `dates:${task}`)).toEqual([{ id: `dates:${task}`, how: 'changed', name: 'Integration complete', was: null, now: expect.stringMatching(/^Done/) }]);
      await l.api('layla').reports.takeOver.mutate({ id, version: (await get(id)).version });
      expect(await get(id)).toMatchObject({ title: 'Client progress report, 12 March 2027', period: { to: '2027-03-12' } });
      await mark('not_started');
    } finally {
      l.setToday('2027-03-10');
    }
  });

  it('runs for each client from the last one that they were given, whatever another client got meanwhile', async () => {
    await clear();
    const other = (await l.owner.query<{ id: string }>(`insert into party (id, org_id, project_id, name, kind) values (gen_random_uuid(), $1, $2, 'Wadi Clinics', 'client') returning id`, [DEMO.org, P])).rows[0]!.id;
    const to = async (partyId: string) => get((await l.api('layla').reports.now.mutate({ projectId: P, kind: 'client_progress', language: 'en', partyId })).id);
    const first = await to(DEMO.partyClient);
    l.setToday('2027-03-12');
    try {
      const theirs = await to(other);
      expect(theirs).toMatchObject({ party: 'Wadi Clinics', period: { to: '2027-03-12' } });
      // Nothing was ever reported to them, so it runs from the project's start, and not from the day after the other client's.
      expect(theirs.period.from < first.period.to).toBe(true);
    } finally {
      l.setToday('2027-03-10');
    }
  });
});
