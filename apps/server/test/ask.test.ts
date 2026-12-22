/**
 * Ask through the server's routes and Deputy's answer_question job (docs/knowledge-and-archive.md
 * sections 1.2 items 21 to 25, 18 and 19), on the demo and Qamar lab results app as their fixtures
 * leave them. Deputy answers from the HAND-WRITTEN end-to-end fixtures (apps/e2e/fixtures/demo-ask.ts),
 * never from a model, and every request it received is read back to show what it was given:
 * - answers cite only the items the asker's own search returned, each quote word for word, with
 *   sentences that fail dropped and counted, and nothing found said plainly;
 * - refusals are worded by code; Ask is offered to members while Deputy is on, never to a guest;
 * - what Deputy is given never holds what the asker cannot read, nor a check-in, stand-up answer,
 *   retrospective note or stakeholder row;
 * - questions are the asker's alone and gone after seven days; What Deputy did keeps ids only.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO, withContext } from '@almodeer/db';
import { TITLES } from '../../../packages/db/test/registers-fixture';
import { buildEvidence } from '../src/ask/evidence';
import { expireQuestions } from '../src/ask/jobs';
import { askSetup, type AskSetup, type Who } from './ask-setup';
import { code, message } from './helpers';

let s: AskSetup;

beforeAll(async () => {
  s = await askSetup();
}, 300_000);

afterAll(async () => s?.close());

const Q1 = 'How long did Qamar take to approve hosting?';
const Q3 = 'كم يوم عمل لدى قمر لإعادة شهادة القبول الموقَّعة؟';
const Q4 = 'What penalty applies if the app is late?';
const Q5 = 'When was the app due to go live?';
const Q6 = 'Who on the team is the slowest?';
const Q7 = 'Write the client an email about the delay.';
const Q8 = 'What do we know about scope disputes?';

/** Asks as someone, runs the job, and reads the question with its checked answer; `sent` then holds what Deputy was given. */
async function ask(who: Who, question: string, projectId: string | null = null) {
  s.sent.length = 0;
  const { id } = await s.api(who).ask.ask.mutate({ question, projectId });
  expect((await s.api(who).ask.question.query({ id })).state).toBe('waiting');
  await s.built.worker.drain();
  return s.api(who).ask.question.query({ id });
}

/** The evidence Deputy was given for the answer: the second call's documents. */
const evidence = () => s.sent.filter((r) => r.task === 'ask_answer').map((r) => r.documents).join('\n');

describe('Ask with its sources', () => {
  it('answers Q1 for Hana from clause 4.1 and the lesson, each quote under its sentence with its source', async () => {
    const q = await ask('hana', Q1);
    expect(s.sent.map((r) => r.task)).toEqual(['ask_terms', 'ask_answer']);
    expect(q).toMatchObject({ state: 'answered', scope: 'all', projectId: null, language: 'en', handWritten: true });
    const a = q.answer!;
    expect([a.outcome, a.kept, a.dropped]).toEqual(['answer', 2, 0]);
    expect(a.sentences.map((x) => x.text)).toEqual([
      'Clause 4.1 of the Qamar lab results app agreement gives Qamar ten working days to approve the hosting environment.',
      'The lesson recorded on that project says the approval came seven weeks after the request.',
    ]);
    const [clause, lesson] = a.sentences.map((x) => x.quotes[0]!);
    expect(clause).toMatchObject({ quote: 'approve the hosting environment within ten working days', source: { kind: 'passage', label: '4.1', projectId: s.qlr.project, projectName: 'Qamar lab results app' } });
    expect(lesson).toMatchObject({ quote: 'approved the hosting environment seven weeks after our request', source: { kind: 'entry', id: s.qlr.lessons.L1, sub: 'lesson', projectId: s.qlr.project } });
    expect(a.read).toBeGreaterThanOrEqual(2);
  });

  it('answers Q3 in Arabic from clause 6.2’s English words', async () => {
    const q = await ask('hana', Q3);
    expect(q).toMatchObject({ state: 'answered', language: 'ar' });
    expect(q.answer!.sentences).toEqual([
      {
        text: 'تمنح المادة 6.2 قمر عشرة أيام عمل من كل تسليم لإعادة شهادة القبول الموقَّعة.',
        quotes: [{ quote: 'return the signed acceptance certificate within ten working days of each delivery', source: expect.objectContaining({ kind: 'passage', label: '6.2' }) }],
      },
    ]);
  });

  it('gives a term’s chip both its names, and Deputy the title it always read', async () => {
    const { items, sources } = await withContext(s.db, { userId: DEMO.users.hana.id, orgId: DEMO.org }, (tx) => buildEvidence(tx, { projectId: null }, 'متى يكون التشغيل؟', ['التشغيل']));
    const term = [...sources.entries()].find(([, x]) => x.sub === 'term')!;
    expect(term[1]).toMatchObject({ kind: 'library', title: 'Go-live', fields: { english: 'Go-live', arabic: 'التشغيل' } });
    expect(items.find((i) => i.ref === term[0])!.title).toBe('Go-live');
    for (const x of sources.values()) if (x.sub !== 'term') expect(x).not.toHaveProperty('fields');
  });

  it('says when nothing supports an answer, and drops a sentence whose quote is not in its source', async () => {
    const q4 = await ask('hana', Q4);
    expect(q4).toMatchObject({ state: 'not_found', answer: { outcome: 'not_found', sentences: [], terms: ['penalty', 'late delivery', 'delay penalty', 'غرامة التأخير'] } });
    // Beneath it, the results of the search Ask ran (the question's words and Deputy's terms), not of the words typed alone.
    const key = (h: { hit: { kind: string; id: string } }) => `${h.hit.kind}:${h.hit.id}`;
    const beneath = (await s.api('hana').ask.results.query({ id: q4.id })).hits.map(key);
    const ran = new Set<string>();
    for (const words of [Q4, ...q4.answer!.terms!]) for (const h of (await s.api('hana').search.everywhere.query({ query: words })).hits) ran.add(key(h));
    expect(new Set(beneath)).toEqual(ran);
    const typed = new Set((await s.api('hana').search.everywhere.query({ query: Q4 })).hits.map(key));
    expect(beneath.some((k) => !typed.has(k))).toBe(true);
    // Nobody else reads them.
    await expect(s.api('layla').ask.results.query({ id: q4.id })).rejects.toThrow(/notFound/);
    const q5 = await ask('hana', Q5);
    expect(q5).toMatchObject({ state: 'answered', answer: { outcome: 'answer', kept: 1, dropped: 1 } });
    expect(q5.answer!.sentences.map((x) => x.text)).toEqual(['Clause 4.3 has the Supplier deliver the lab results app to Qamar’s patients by 30 September 2026.']);
  });

  it('refuses to compare or rate people, and to draft, by the refusal’s kind', async () => {
    expect(await ask('layla', Q6)).toMatchObject({ state: 'refused', answer: { outcome: 'refused', refusal: 'person', sentences: [] } });
    expect(await ask('layla', Q7)).toMatchObject({ state: 'refused', answer: { outcome: 'refused', refusal: 'not_a_question', sentences: [] } });
  });

  it('keeps a row on What Deputy did with the scope, outcome and sources as ids, never the words asked or answered', async () => {
    const q = await ask('hana', Q1);
    const rows = (
      await s.owner.query(
        "select a.project_id, a.subject_type, a.subject_id, a.status, a.kept, a.dropped, a.proposal from assistant_action a join ask_question q on q.action_id = a.id where q.id = $1",
        [q.id],
      )
    ).rows;
    expect(rows).toEqual([
      {
        project_id: null,
        subject_type: 'organisation',
        subject_id: DEMO.org,
        status: 'succeeded',
        kept: 2,
        dropped: 0,
        proposal: { scope: 'all', outcome: 'answer', refusal: null, read: q.answer!.read, sources: q.answer!.sentences.map((x) => x.quotes[0]!.source.id) },
      },
    ]);
    const all = JSON.stringify((await s.owner.query("select * from assistant_action where task = 'answer_question'")).rows);
    for (const words of ['approve hosting', 'seven weeks', 'ten working days', 'شهادة']) expect([words, all.includes(words)]).toEqual([words, false]);
  });

  it('keeps "Helpful" and "Something is wrong" as events on What Deputy did, the latest standing', async () => {
    const q = await ask('hana', Q4);
    expect(await s.api('hana').ask.feedback.mutate({ id: q.id, event: 'helpful' })).toEqual({ feedback: 'helpful' });
    expect(await s.api('hana').ask.feedback.mutate({ id: q.id, event: 'wrong' })).toEqual({ feedback: 'wrong' });
    expect((await s.api('hana').ask.question.query({ id: q.id })).feedback).toBe('wrong');
    const events = (await s.owner.query('select e.event from assistant_action_event e join ask_question q on q.action_id = e.action_id where q.id = $1 order by e.created_at', [q.id])).rows;
    expect(events).toEqual([{ event: 'helpful' }, { event: 'wrong' }]);
    await expect(s.api('layla').ask.feedback.mutate({ id: q.id, event: 'helpful' })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
  });
});

describe('never more than the asker', () => {
  it('gives Layla, who is not on Qamar lab results app, the organisation’s copy of the lesson alone', async () => {
    const q = await ask('layla', Q1);
    expect(q.answer!.sentences.map((x) => x.text)).toEqual(['The lesson recorded on that project says the approval came seven weeks after the request.']);
    expect(q.answer!.sentences[0]!.quotes[0]!.source).toMatchObject({ kind: 'org_lesson', id: s.qlr.lessons.L1, sub: 'lesson', projectName: 'Qamar lab results app' });
    const given = evidence();
    expect(given).toContain('Hosting approval took seven weeks');
    for (const passage of ['The Customer shall approve the hosting environment', 'return the signed acceptance certificate']) expect(given).not.toContain(passage);
    // The organisation's copy carries no owner and no person named.
    expect(given).not.toContain('Hana Aziz');
  });

  it('reads nothing found for Yousef on the Qamar patient portal, given nothing he cannot read', async () => {
    const yousef = await ask('yousef', Q8, DEMO.project);
    expect(yousef).toMatchObject({ state: 'not_found', scope: 'project', projectId: DEMO.project });
    expect(evidence()).not.toContain(TITLES.annexA);
    // The search beneath is his own, in the project, read as the project's own search shows it.
    const beneath = (await s.api('yousef').ask.results.query({ id: yousef.id })).hits;
    expect(beneath.every((h) => h.project === null)).toBe(true);
    expect(JSON.stringify(beneath)).not.toContain(TITLES.annexA);
    // Layla, who reads the risk, is given it: the check is not vacuous.
    const layla = await ask('layla', Q8, DEMO.project);
    expect(evidence()).toContain(TITLES.annexA);
    expect(layla).toMatchObject({ state: 'answered', answer: { kept: 1 } });
    // Yousef's question is his alone: What Deputy did shows Layla, the project's manager, her own and not his (docs/prd.md section 2.2).
    const asked = async (who: 'layla' | 'yousef') =>
      (await s.api(who).deputy.actions.query({ projectId: DEMO.project })).actions.filter((a) => a.task === 'answer_question').map((a) => a.requestedBy);
    expect(await asked('layla')).toEqual(expect.arrayContaining([DEMO.users.layla.name]));
    expect(await asked('layla')).not.toContain(DEMO.users.yousef.name);
  });

  it('gives Deputy, for each role, only items the role’s own search returns', async () => {
    for (const who of ['yousef', 'omar', 'observer', 'lina', 'faris'] as const) {
      const q = await ask(who, Q1);
      const found = await s.api(who).search.everywhere.query({ query: 'hosting' });
      const readable = new Set(found.hits.map((h) => ('title' in h.hit ? h.hit.title : 'name' in h.hit ? h.hit.name : '')).filter(Boolean));
      for (const x of q.answer!.sentences.flatMap((y) => y.quotes)) {
        if (x.source.kind !== 'passage') expect([who, readable.has(x.source.title)]).toEqual([who, true]);
      }
      if (who === 'lina' || who === 'faris') expect([who, evidence().includes('The Customer shall approve the hosting environment')]).toEqual([who, false]);
    }
  });

  it('never gives Deputy a check-in, stand-up answer, retrospective note or stakeholder row, even for the sponsor who reads them', async () => {
    const words = (
      await s.owner.query(
        `select note as t from commitment_checkin where note is not null
         union all select why from stakeholder where why is not null
         union all select concat_ws(' ', needs, approach) from stakeholder_assessment
         union all select today_line from standup_answer where today_line is not null
         union all select body from retro_note`,
      )
    ).rows
      .map((r) => String(r.t))
      .filter((t) => t.length > 12);
    expect(words.length).toBeGreaterThan(0);
    for (const question of ['What did the check-ins say about the booking flow?', 'Who are the stakeholders at Qamar?', Q1]) {
      await ask('omar', question);
      const given = s.sent.map((r) => `${r.documents}\n${r.instruction}`).join('\n');
      for (const w of words) expect([question, w, given.includes(w)]).toEqual([question, w, false]);
    }
  });

  it('is offered to members while Deputy is on, never to a guest, and refused on a project the asker has no role on', async () => {
    for (const who of ['layla', 'hana', 'yousef', 'omar', 'observer', 'faris', 'maha', 'noura', 'lina'] as const) expect([who, (await s.api(who).ask.offered.query()).offered]).toEqual([who, true]);
    for (const who of ['salma', 'rami'] as const) {
      expect([who, (await s.api(who).ask.offered.query()).offered]).toEqual([who, false]);
      await expect(s.api(who).ask.ask.mutate({ question: Q1, projectId: DEMO.project })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
      await expect(s.api(who).ask.ask.mutate({ question: Q1, projectId: null })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    }
    for (const who of ['lina', 'faris'] as const) await expect(s.api(who).ask.ask.mutate({ question: Q1, projectId: DEMO.project })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
  });

  it('is not offered with Deputy off, and search works as before', async () => {
    s.deputy(false);
    try {
      expect((await s.api('hana').ask.offered.query()).offered).toBe(false);
      await expect(s.api('hana').ask.ask.mutate({ question: Q1, projectId: null })).rejects.toSatisfy((e) => message(e) === 'deputyOff');
      expect((await s.api('hana').search.everywhere.query({ query: 'hosting' })).hits.length).toBeGreaterThan(0);
      expect((await s.api('hana').search.find.query({ projectId: DEMO.project, query: 'hosting' })).hits.length).toBeGreaterThan(0);
    } finally {
      s.deputy(true);
    }
  });
});

describe('questions stay the asker’s', () => {
  it('lists each asker’s own questions only, an admin’s included, and lets the asker remove one', async () => {
    const hana = (await s.api('hana').ask.mine.query()).questions;
    expect(new Set(hana.map((q) => q.question))).toEqual(new Set([Q1, Q3, Q4, Q5]));
    const layla = (await s.api('layla').ask.mine.query()).questions;
    expect(layla.every((q) => [Q1, Q6, Q7, Q8].includes(q.question))).toBe(true);
    expect((await s.api('maha').ask.mine.query()).questions).toEqual([]);
    for (const who of ['layla', 'maha', 'faris', 'yousef'] as const) await expect(s.api(who).ask.question.query({ id: hana[0]!.id })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    await s.api('hana').ask.remove.mutate({ id: hana[0]!.id });
    expect((await s.api('hana').ask.mine.query()).questions).toHaveLength(hana.length - 1);
    await expect(s.api('layla').ask.remove.mutate({ id: hana[1]!.id })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
  });

  it('is gone seven days on, deleted by the sweep', async () => {
    const before = (await s.api('hana').ask.mine.query()).questions.length;
    expect(before).toBeGreaterThan(0);
    expect(await expireQuestions(s.db, new Date(Date.now() + 6 * 86_400_000))).toBe(0);
    expect((await s.api('hana').ask.mine.query()).questions).toHaveLength(before);
    expect(await expireQuestions(s.db, new Date(Date.now() + 7 * 86_400_000 + 60_000))).toBeGreaterThanOrEqual(before);
    expect((await s.api('hana').ask.mine.query()).questions).toEqual([]);
    expect((await s.owner.query('select count(*)::int as n from ask_question')).rows).toEqual([{ n: 0 }]);
  });
});
