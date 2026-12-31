/**
 * The dates that a contract leaves open (reading/openDates.ts, docs/architecture.md section 3.14.1). "05/06/2027" is 5 June or 6 May:
 * where a contract doesn't show which it writes, nothing takes one of the two for certain, not the dates it names, not a new project's
 * details, not the facts that Deputy read, and one answer settles all of them. "31/04/2027" is given its day by hand. Both hold before
 * the project exists and after.
 */
import { Document, Packer, Paragraph } from 'docx';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { ORG_HEADER } from '../src/app';
import type { ContractSays } from '../src/newProject/contract';
import type { DatesWritten } from '../src/reading/written';
import { baseEnv, signIn } from './helpers';
import { DEPUTY_OFF, refusal, startHarness, WADI_GHAIM, type Harness, type Who } from './new-project-setup';

let h: Harness;
let cookie: string;
beforeAll(async () => {
  h = await startHarness();
  h.setAi(DEPUTY_OFF);
  cookie = await signIn(h.built.app, DEMO.users.layla.email);
}, 120_000);
afterAll(async () => {
  await h?.close();
});
beforeEach(async () => {
  await h.owner.query('delete from new_project_file where org_id = $1', [DEMO.org]);
});

const word = async (...lines: string[]) => Packer.toBuffer(new Document({ sections: [{ children: lines.map((text) => new Paragraph({ text })) }] }));
const send = async (kind: 'contract' | 'annex', ...lines: string[]) => {
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(await word(...lines))]), `${kind}.docx`);
  form.append('kind', kind);
  const answer = await h.built.app.fetch(new Request('http://localhost:8787/api/new-project/files', { method: 'POST', headers: { cookie, [ORG_HEADER]: DEMO.org, origin: baseEnv.APP_ORIGIN }, body: form }));
  expect(answer.status).toBe(201);
  return (await answer.json()) as ContractSays;
};
const CONTRACT = ['1.1 The Services commence on 05/06/2027.', '1.2 A report is due on ٠٥/٠٦/٢٠٢٧ and on 1 December 2027.', '1.3 The Services end on 04/03/2028.'];
const said = ({ days, open }: DatesWritten) => ({ days: days.map((d) => d.on), open: open.map((d) => [d.written, d.either, d.places.length, d.on]) });
const BOTH: [string, [string, string], number][] = [['05/06/2027', ['2027-06-05', '2027-05-06'], 2], ['04/03/2028', ['2028-03-04', '2028-04-03'], 1]];
const READ = { day_first: 0, month_first: 1 } as const;
/** Both of them, as nobody has answered yet, or as they are read then. */
const both = (order?: keyof typeof READ) => BOTH.map(([written, either, places]) => [written, either, places, order ? either[READ[order]] : null]);

describe('a day in figures that the contract doesn’t settle', () => {
  it('waits beside the dates that are certain, fills in no detail, and one answer settles all of them', async () => {
    const says = await send('contract', ...CONTRACT);
    expect(said(says)).toEqual({ days: ['2027-12-01'], open: both() });
    expect([says.details.startsOn, says.details.finishesOn]).toEqual([null, null]);
    // The whole clause of each is there to be read.
    expect(says.clauses[says.open[0]!.places[0]!.passageId]).toContain('commence on 05/06/2027');

    const answered = (await h.api('layla').newProject.sayDate.mutate({ order: 'month_first' }))!;
    expect(said(answered)).toEqual({ days: ['2027-05-06', '2027-12-01', '2028-04-03'], open: both('month_first') });
    expect([answered.details.startsOn?.value, answered.details.finishesOn?.value]).toEqual(['2027-05-06', '2028-04-03']);
    // An annex that comes later is of the same contract, and one that shows its own order keeps that.
    expect(said(await send('annex', '1.1 The first report is due on 07/08/2027.')).days).toContain('2027-07-08');
    // It can be answered the other way.
    expect((await h.api('layla').newProject.sayDate.mutate({ order: 'day_first' }))!.details.startsOn?.value).toBe('2027-06-05');
    expect(said(await send('annex', '1.1 Payments fall on 08/25/2027 and 09/01/2027.')).days).toEqual(expect.arrayContaining(['2027-08-25', '2027-09-01']));
  });

  it('is no question where another day of the contract shows how it writes them', async () => {
    const says = await send('contract', ...CONTRACT, '1.4 The last payment falls due on 31/03/2028.');
    expect(said(says)).toEqual({ days: ['2027-06-05', '2027-12-01', '2028-03-04', '2028-03-31'], open: [] });
    expect(says.details.startsOn?.value).toBe('2027-06-05');
  });

  it('is no question that anybody else asked', async () => {
    await send('contract', '1.1 The Services commence on 5 June 2027.');
    expect((await refusal(h.api('layla').newProject.sayDate.mutate({ order: 'day_first' }))).code).toBe('NOT_FOUND');
    expect((await refusal(h.api('layla').newProject.sayDate.mutate({ written: '31/04/2027', on: '2027-04-30' }))).code).toBe('NOT_FOUND');
  });

  it('is one person’s own answer before there is a project', async () => {
    await send('contract', ...CONTRACT);
    expect((await refusal(h.api('maha').newProject.sayDate.mutate({ order: 'day_first' }))).code).toBe('NOT_FOUND');
    expect(said((await h.api('layla').newProject.kept.query())!).open).toEqual(both());
  });
});

describe('what looks like a date and names no clear day', () => {
  it('says why each is open: no such day, no day of its month, or words that aren’t read', async () => {
    const { days, open } = await send('contract', '1.1 The Services commence on 31/04/2027.', '1.2 The report is due by the end of June 2027.', '1.3 The Services end on the 3rd day of March 2028.', '1.4 The fee falls due on 05/06/2027.');
    expect(days).toEqual([]);
    expect(open.map((d) => [d.written, d.because])).toEqual([['31/04/2027', 'no_such_day'], ['end of June 2027', 'no_day'], ['3rd day of March 2028', 'unread'], ['05/06/2027', 'two_ways']]);
    // The month's last day is nobody's but the person's to say.
    expect((await h.api('layla').newProject.sayDate.mutate({ written: 'end of June 2027', on: '2027-06-29' }))!.days.map((d) => d.on)).toEqual(['2027-06-29']);
  });

  it('stands as the contract writes it, and takes the day that somebody gives it, everywhere it is written so', async () => {
    const says = await send('contract', '1.1 The Services commence on 31/04/2027.', '1.2 A report is due on ٣١/٠٤/٢٠٢٧ and on 1 December 2027.', '1.3 The Services end on the 3rd day of March 2028.');
    expect(said(says)).toEqual({ days: ['2027-12-01'], open: [['31/04/2027', null, 2, null], ['3rd day of March 2028', null, 1, null]] });
    expect([says.details.startsOn, says.details.finishesOn]).toEqual([null, null]);
    const day = (written: string, on: string) => h.api('layla').newProject.sayDate.mutate({ written, on });
    await day('31/04/2027', '2027-05-01');
    const then = (await day('31/04/2027', '2027-04-30'))!;
    expect(said(then)).toEqual({ days: ['2027-04-30', '2027-12-01'], open: [['31/04/2027', null, 2, '2027-04-30'], ['3rd day of March 2028', null, 1, null]] });
    expect(then.details.startsOn?.value).toBe('2027-04-30');

    const projectId = (await h.api('layla').newProject.create.mutate({ ...WADI_GHAIM, people: [], code: 'DOU', files: says.files.map((f) => f.id) } as Parameters<ReturnType<Harness['api']>['newProject']['create']['mutate']>[0])).projectId;
    const answer = (on: string, was: string | null) => h.api('layla').reading.sayDate.mutate({ projectId, answer: { written: '31/04/2027', on }, was });
    expect(await refusal(answer('2027-05-01', null))).toMatchObject({ code: 'CONFLICT', message: 'changedElsewhere' });
    expect((await answer('2027-05-01', '2027-04-30')).days.map((d) => d.on)).toEqual(['2027-05-01', '2027-12-01']);
    expect((await refusal(h.api('layla').reading.sayDate.mutate({ projectId, answer: { written: 'the last day', on: '2027-05-01' }, was: null }))).code).toBe('NOT_FOUND');
  });
});

describe('once its project exists', () => {
  const start = async (code: string, answer?: 'day_first' | 'month_first') => {
    const { files } = await send('contract', ...CONTRACT);
    if (answer) await h.api('layla').newProject.sayDate.mutate({ order: answer });
    return (await h.api('layla').newProject.create.mutate({ ...WADI_GHAIM, people: [], code, files: files.map((f) => f.id) } as Parameters<ReturnType<Harness['api']>['newProject']['create']['mutate']>[0])).projectId;
  };
  const written = (projectId: string) => h.api('layla').reading.written.query({ projectId });

  it('the answer goes with it, or is asked for there, of whoever manages it', async () => {
    expect(said(await written(await start('DOA', 'month_first')))).toEqual({ days: ['2027-05-06', '2027-12-01', '2028-04-03'], open: both('month_first') });
    const projectId = await start('DOB');
    expect(said(await written(projectId))).toEqual({ days: ['2027-12-01'], open: both() });
    for (const who of ['maha', 'salma', 'yousef'] as Who[]) expect((await refusal(h.api(who).reading.sayDate.mutate({ projectId, answer: { order: 'day_first' }, was: null }))).code, who).toMatch(/FORBIDDEN|NOT_FOUND/);
    expect(said(await h.api('layla').reading.sayDate.mutate({ projectId, answer: { order: 'day_first' }, was: null })).days).toEqual(['2027-06-05', '2027-12-01', '2028-03-04']);
  });

  it('nobody’s answer is changed by whoever hadn’t seen it', async () => {
    const projectId = await start('DOC', 'month_first');
    const answer = (order: 'day_first' | 'month_first', was: 'day_first' | 'month_first' | null) => h.api('layla').reading.sayDate.mutate({ projectId, answer: { order }, was });
    expect(await refusal(answer('day_first', null))).toMatchObject({ code: 'CONFLICT', message: 'changedElsewhere' });
    // The same answer twice is one.
    expect((await answer('month_first', null)).open[0]!.on).toBe('2027-05-06');
    expect((await answer('day_first', 'month_first')).open[0]!.on).toBe('2027-06-05');
  });

  it('a day can be kept as a fact only as it is read, and is asked about once', async () => {
    const projectId = await start('DOD');
    const [first] = (await written(projectId)).open;
    const keep = (on: string) => h.api('layla').reading.keepDate.mutate({ projectId, passageId: first!.places[0]!.passageId, on, as: 'owed', name: 'Services begin', owedBy: 'supplier' });
    expect((await refusal(keep('2027-06-05'))).code).toBe('NOT_FOUND');
    await h.api('layla').reading.sayDate.mutate({ projectId, answer: { order: 'month_first' }, was: null });
    expect((await refusal(keep('2027-06-05'))).code).toBe('NOT_FOUND');
    await keep('2027-05-06');
    // A promise keeps the contract's own figures, and is still known by the day they mean.
    expect((await written(projectId)).days.map((d) => [d.on, d.said])).toEqual([['2027-05-06', 'kept'], ['2027-12-01', null], ['2028-04-03', null]]);
  });

  it('a fact that Deputy read from it has no day until it is settled, can’t be confirmed, and then has the day it means', async () => {
    const projectId = await start('DOE');
    const [begins, ends] = (await written(projectId)).open;
    const run = (
      await h.owner.query<{ id: string }>(
        "insert into extraction_run (id, org_id, project_id, document_ids, language, status, step, requested_by, started_at, finished_at) values (app.uuidv7(), $1, $2, array[$3::uuid], 'en', 'succeeded', 'done', $4, now(), now()) returning id",
        [DEMO.org, projectId, begins!.places[0]!.documentId, DEMO.users.layla.id],
      )
    ).rows[0]!.id;
    const fact = async (title: string, date: string, place: NonNullable<typeof begins>['places'][number], reason: string | null = null) => {
      const { id } = (
        await h.owner.query<{ id: string }>(
          `insert into contract_item (id, org_id, project_id, run_id, kind, fields, origin, needs_confirmation) values (app.uuidv7(), $1, $2, $3, 'milestone', $4, 'extracted', $5) returning id`,
          [DEMO.org, projectId, run, JSON.stringify({ title, date, dateRule: null }), reason],
        )
      ).rows[0]!;
      await h.owner.query("insert into citation (id, org_id, project_id, subject_type, subject_id, passage_id, quote, start_offset, end_offset) values (app.uuidv7(), $1, $2, 'contract_item', $3, $4, $5, $6, $7)", [DEMO.org, projectId, id, place.passageId, place.sentence, place.start, place.start + place.sentence.length]);
    };
    await fact('Begins', '2027-06-05', begins!.places[0]!);
    // Read the other way, which its reading's own check, day first, couldn't find in the words.
    await fact('Ends', '2028-04-03', ends!.places[0]!, 'date_not_in_quote');
    await fact('Report', '2027-12-01', begins!.places[1]!);
    const items = () => h.api('layla').reading.items.query({ projectId });
    const facts = async () => Object.fromEntries((await items()).map((f) => [(f.fields as { title: string }).title, [(f.fields as { date: string | null }).date, (f.fields as { dateRule: string | null }).dateRule, f.needsConfirmation]]));
    // Until somebody says which it is, a fact holds the contract's own figures and no day, whichever its reading took.
    expect(await facts()).toEqual({ Begins: [null, '05/06/2027', 'date_two_ways'], Ends: [null, '04/03/2028', 'date_two_ways'], Report: ['2027-12-01', null, null] });
    const [open] = (await items()).filter((f) => f.needsConfirmation);
    expect(await refusal(h.api('layla').reading.review.mutate({ action: 'confirm', itemId: open!.id, version: open!.version }))).toMatchObject({ code: 'CONFLICT', message: 'changedElsewhere' });
    await h.api('layla').reading.sayDate.mutate({ projectId, answer: { order: 'month_first' }, was: null });
    expect(await facts()).toEqual({ Begins: ['2027-05-06', null, null], Ends: ['2028-04-03', null, null], Report: ['2027-12-01', null, null] });
    // What a person has confirmed is theirs, and the other facts follow the next answer.
    const first = (await items()).find((f) => (f.fields as { title: string }).title === 'Begins')!;
    await h.api('layla').reading.review.mutate({ action: 'confirm', itemId: first.id, version: first.version });
    await h.api('layla').reading.sayDate.mutate({ projectId, answer: { order: 'day_first' }, was: 'month_first' });
    expect(await facts()).toEqual({ Begins: ['2027-05-06', null, null], Ends: ['2028-03-04', null, null], Report: ['2027-12-01', null, null] });
  });
});
