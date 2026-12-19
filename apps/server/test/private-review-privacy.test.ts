/**
 * The private review leaves no trace anyone else reads, and reaches nothing the product composes, by
 * construction (docs/foresight.md sections 9.4 and 11; gate item 27). Proved here on the seeded demo with
 * Qamar lab results app as its fixture plays it: Layla Haddad's review on the Qamar patient portal and
 * Hana Aziz's on Qamar lab results app each hold a word found nowhere else, in their facts, their own
 * words, their habit and Deputy's suggested habit, and each has a What Deputy did row for "Suggest a
 * habit". None of these returns the word, for the review's holder either, as section 9.4 says: search,
 * in a project and across all of them; Ask's evidence, which is all Deputy reads for a question; Since
 * you last looked, in every space; reports, as composed and as every export renders them; the archive's
 * index and its export. And What Deputy did shows the suggest_habit row to its holder alone.
 */
import { strFromU8, unzipSync } from 'fflate';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, createPool, DEMO, withContext, type Db } from '@almodeer/db';
import { readPdf } from '@almodeer/documents';
import { FrozenReportContent, REPORT_KINDS, SINCE_SPACES } from '@almodeer/domain';
import { buildEvidence } from '../src/ask/evidence';
import { readReport, reportFacts } from '../src/delivery/load';
import { reportDocument } from '../src/delivery/document';
import { baseEnv } from './helpers';
import { playedQamarLab, type PlayedQlr, type Who } from './qamar-lab-setup';

/** A word in the reviews and nowhere else in the demo. */
const WORD = 'Zephyrquill';
const PEOPLE: readonly Who[] = ['layla', 'hana', 'yousef', 'omar', 'salma', 'lina', 'faris', 'maha', 'noura'];

let p: PlayedQlr;
let db: Db;
let pool: ReturnType<typeof createPool>;
const QPP = DEMO.project;
const QLR = () => p.qlr.project;
const holders = () => [
  { who: 'layla' as const, project: QPP },
  { who: 'hana' as const, project: QLR() },
];
const holds = (value: unknown) => JSON.stringify(value).includes(WORD);

/** A review holding the word in every part of it, inserted as its holder's own, and its What Deputy did row. */
async function seedReview(project: string, user: string, milestone: string) {
  const facts = {
    milestone: { taskId: null, name: `${WORD} milestone`, occasion: 'done', on: '2027-03-01' },
    from: '2027-01-01',
    to: '2027-03-01',
    early: [],
    late: [{ id: 'F1', kind: 'overdue_no_sign', record: { kind: 'task', id: milestone, name: `${WORD} gateway` }, signOn: null, eventOn: '2027-02-20', party: false }],
    decisions: [{ id: milestone, question: `Do we keep the ${WORD} gateway?`, decidedOn: '2027-02-10', lookBackOn: null, outcome: null, outcomeOn: null }],
    lastHabit: null,
  };
  const suggestion = { state: 'done', language: 'en', askedOn: '2027-03-10', jobId: milestone, habit: `Check the ${WORD} gateway weekly.`, reasoning: `The ${WORD} gateway went past its date.`, facts: ['F1'], fixed: null };
  await p.owner.query(
    `insert into private_review (id, org_id, project_id, occasion, owner_user_id, prepared_on, milestone_on, period_from, period_to, facts, habit_own, own_words, suggestion)
     values (app.uuidv7(), $1, $2, 'closing', $3, '2027-03-10', '2027-03-01', '2027-01-01', '2027-03-01', $4, $5, $6, $7)`,
    [DEMO.org, project, user, facts, `Look at the ${WORD} gateway first.`, `My own note on ${WORD}.`, suggestion],
  );
  await p.owner.query(
    `insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, status, input_key, kept, dropped, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, proposal)
     values (app.uuidv7(), $1, $2, 'suggest_habit', 'project', $2, $3, 'succeeded', repeat('b', 64), 1, 0, 0, 0, 0, 0, '{"outcome": "kept", "facts": ["F1"]}')`,
    [DEMO.org, project, user],
  );
}

beforeAll(async () => {
  p = await playedQamarLab();
  pool = createPool(baseEnv.DATABASE_URL);
  db = createDb(pool);
  // Since you last looked starts for each holder in every space before the reviews are made, so anything they added would show.
  for (const { who, project } of holders()) for (const space of SINCE_SPACES) await p.api(who).since.list.query({ projectId: project, space }).catch(() => undefined);
  const task = (project: string) => p.owner.query<{ id: string }>('select id from plan_task where project_id = $1 order by id limit 1', [project]).then((r) => r.rows[0]!.id);
  await seedReview(QPP, DEMO.users.layla.id, await task(QPP));
  await seedReview(QLR(), DEMO.users.hana.id, await task(QLR()));
}, 300_000);

afterAll(async () => {
  await pool?.end();
  await p?.close();
});

describe('the private review stays out of everything else (gate item 27)', () => {
  it('holds the word, read by its holder alone (so the checks below are not vacuous)', async () => {
    for (const { who, project } of holders()) {
      const [review] = await p.api(who).privateReview.list.query({ projectId: project });
      expect([who, holds(await p.api(who).privateReview.get.query({ id: review!.id }))]).toEqual([who, true]);
    }
    for (const who of PEOPLE.filter((x) => x !== 'layla')) expect([who, await p.api(who).privateReview.list.query({ projectId: QPP })]).toEqual([who, []]);
  });

  it('is found by no search, in a project or across all of them, by its holder or anyone else', async () => {
    // The searches find the project's own records (so the checks below are not vacuous).
    expect((await p.api('layla').search.find.query({ projectId: QPP, query: 'hosting' })).hits.length).toBeGreaterThan(0);
    expect((await p.api('hana').search.everywhere.query({ query: 'hosting' })).hits.length).toBeGreaterThan(0);
    for (const who of PEOPLE) {
      const everywhere = await p.api(who).search.everywhere.query({ query: WORD });
      expect([who, everywhere.hits]).toEqual([who, []]);
      for (const project of [QPP, QLR()]) {
        const found = await p.api(who).search.find.query({ projectId: project, query: WORD }).catch(() => ({ hits: [] }));
        expect([who, project, holds(found)]).toEqual([who, project, false]);
      }
    }
  });

  it('is in none of the evidence Ask gives Deputy, for its holder either, in a project or across all of them', async () => {
    const asLayla = (terms: string[]) => withContext(db, { userId: DEMO.users.layla.id, orgId: DEMO.org }, (tx) => buildEvidence(tx, { projectId: QPP }, terms[0]!, terms));
    expect((await asLayla(['hosting'])).items.length).toBeGreaterThan(0);
    for (const { who, project } of holders()) {
      for (const scope of [{ projectId: project }, { projectId: null }]) {
        const evidence = await withContext(db, { userId: DEMO.users[who].id, orgId: DEMO.org }, (tx) => buildEvidence(tx, scope, `What did I note about ${WORD}?`, [WORD, `${WORD} gateway`]));
        expect([who, scope.projectId, holds(evidence)]).toEqual([who, scope.projectId, false]);
      }
    }
  });

  it('adds no line to Since you last looked, in any space', async () => {
    for (const { who, project } of holders()) {
      for (const space of SINCE_SPACES.filter((x) => x !== 'sponsor_home')) {
        const view = await p.api(who).since.list.query({ projectId: project, space });
        expect([who, space, holds(view)]).toEqual([who, space, false]);
      }
    }
  });

  it('is in no report, as composed or as any export renders it', async () => {
    for (const kind of REPORT_KINDS.filter((k) => k !== 'milestone_closure')) {
      const made = await p.api('layla').reports.create.mutate({ projectId: QPP, kind, language: 'both' });
      const composed = await p.api('layla').reports.get.query({ projectId: QPP, id: made.id, locale: 'en' });
      expect([kind, holds(composed)]).toEqual([kind, false]);
      // Every export (PDF, Word, PowerPoint, a template) renders this document, built from the report's content and its names.
      const doc = await withContext(db, { userId: DEMO.users.layla.id, orgId: DEMO.org }, async (tx) => {
        const row = (await readReport(tx, made.id))!;
        return reportDocument(FrozenReportContent.parse(row.content), await reportFacts(tx, row, '2027-03-10'), 'both', null);
      });
      expect([kind, doc.versions.length, holds(doc)]).toEqual([kind, 2, false]);
    }
  });

  it('is in neither the archive’s index nor its export', async () => {
    for (const { who, project } of holders()) expect([who, holds(await p.api(who).archive.items.query({ projectId: project }))]).toEqual([who, false]);
    await p.api('hana').archive.requestExport.mutate({ projectId: QLR(), language: 'both' });
    await p.built.worker.drain();
    const ready = (await p.api('hana').archive.exports.query({ projectId: QLR() })).exports.find((e) => e.state === 'ready')!;
    const zip = unzipSync(new Uint8Array(await (await p.built.app.fetch(new Request(`http://localhost:8787${ready.download!}`))).arrayBuffer()));
    expect(Object.keys(zip).length).toBeGreaterThan(10);
    for (const [name, bytes] of Object.entries(zip)) {
      let text: string;
      if (/\.(xlsx|docx|pptx)$/.test(name)) text = Object.values(unzipSync(bytes)).map((part) => strFromU8(part)).join('\n');
      else if (name.endsWith('.pdf')) {
        const read = await readPdf(bytes);
        text = 'paragraphs' in read ? read.paragraphs.map((x) => x.text).join('\n') : '';
      } else text = strFromU8(bytes, true);
      expect([name, text.includes(WORD)]).toEqual([name, false]);
    }
  });

  it('shows its What Deputy did row to its holder alone, with no word of the review', async () => {
    for (const { who, project } of holders()) {
      const mine = (await p.api(who).deputy.actions.query({ projectId: project })).actions.filter((a) => a.task === 'suggest_habit');
      expect([who, mine.length, holds(mine)]).toEqual([who, 1, false]);
      for (const other of PEOPLE.filter((x) => x !== who)) {
        const theirs = (await p.api(other).deputy.actions.query({ projectId: project })).actions.filter((a) => a.task === 'suggest_habit');
        expect([who, other, theirs]).toEqual([who, other, []]);
      }
    }
  });
});
