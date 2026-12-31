/**
 * The rehearsal room on the Qamar patient portal (docs/foresight.md section 7; gate items 15 to 19):
 * QPP with its confirmed register fixture, Qamar lab results app played with its knowledge so its
 * lessons are offered to QPP, the day pinned to Wednesday 10 March 2027, and Deputy answering from the
 * HAND-WRITTEN end-to-end fixtures (apps/e2e/fixtures/demo-rehearsal.ts), never a model. The scenario
 * "Try it in What if…" opened is kept on its answer once saved; and the outside view is a sign
 * from three finished projects of the second test organisation (apps/e2e/fixtures/finished-projects.ts).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { signSentence } from '@almodeer/i18n';
import { OTHER } from '../../../packages/db/test/harness';
import { CURRENT_PROJECT, FINISHED_PROJECTS, insertFinishedProjects } from '../../e2e/fixtures/finished-projects';
import { askSetup, type AskSetup } from './ask-setup';
import { client, code, message, signIn } from './helpers';

let s: AskSetup;
const P = DEMO.project;

const task = async (name: string) => (await s.owner.query('select id from plan_task where project_id = $1 and name = $2', [P, name])).rows[0]!.id as string;
const entry = async (title: string) => (await s.owner.query('select id from register_entry where project_id = $1 and title = $2', [P, title])).rows[0]!.id as string;
const drain = () => s.built.worker.drain();
const layla = () => s.api('layla');
const room = async (rehearsalId: string | null = null) => (await layla().rehearsal.get.query({ projectId: P, rehearsalId })).rehearsal!;

beforeAll(async () => {
  s = await askSetup();
  // The managers link the assumption and the dependency to the tasks that rest on them, as Plan → Risks and issues does.
  await layla().registers.link.mutate({
    projectId: P,
    from: { type: 'register_entry', id: await entry('Test environments of the hospital information system are available when integration starts.') },
    to: { type: 'plan_task', id: await task('Integrate with the hospital information system') },
    relation: 'depends_on',
  });
  await layla().registers.link.mutate({
    projectId: P,
    from: { type: 'register_entry', id: await entry('The client’s written approval of the hosting company.') },
    to: { type: 'plan_task', id: await task('Production environment ready') },
    relation: 'depends_on',
  });
}, 900_000);

afterAll(async () => {
  await s?.close();
});

describe('rehearsing QPP with Deputy (gate items 15 to 17)', () => {
  let first: string;

  it('finds the signs of section 7.2 that hold on 10 March 2027, each with its facts and sources, in code’s own words', async () => {
    s.deputy(true);
    first = (await layla().rehearsal.start.mutate({ projectId: P, language: 'en' })).id;
    const view = await room();
    expect(view.id).toBe(first);
    const words = view.signs.map((x) => signSentence('en', x).replace(/[\u2066-\u2069]/g, ''));
    for (const line of [
      'Client review of the design, owed by Qamar Health Cluster, is on the critical path.',
      'Clause 1.3 leaves public holidays out of working days, and the project calendar has none entered before 26 September 2027.',
      'Clause 4.3 and Annex B, M4 give Release for user acceptance testing two dates, 15 June 2027 and 22 June 2027; which governs is still open with the client.',
      'A2 “Test environments of the hospital information system are available when integration starts.” was to be verified by 1 March 2027, is still open, and rests on Integrate with the hospital information system, on the critical path.',
      'D1 “The client’s written approval of the hosting company.” is needed by 15 March 2027, 3 working days from today, with nothing recorded since it was raised.',
      'A lesson from Qamar lab results app: “Hosting approval took seven weeks, not ten working days.”',
      'Go-live finishes on 26 September 2027 if the rest goes to plan, 18 working days after its date of 31 August 2027 (Clause 4.4).',
      'At the pace so far, Go-live is likely on 8 December 2027, after the contract date of 31 August 2027 (Clause 4.4).',
    ]) {
      expect(words).toContain(line);
    }
    // Three lessons are offered to the project. Only the one that says it cost something is a way to fail: one saved money, and one says neither.
    const offered = (await layla().lessons.offers.query({ projectId: P })).offers.map((o) => o.title);
    expect(offered).toEqual(expect.arrayContaining(['Hosting approval took seven weeks, not ten working days.', 'Training clinic staff in groups of eight worked.', 'Arabic test scripts came late.']));
    expect(view.signs.filter((x) => x.key === 'lesson_offered').map((x) => x.facts.title)).toEqual(['Hosting approval took seven weeks, not ten working days.']);
    // The demo organisation has no finished project to compare with, so the outside view is no sign.
    expect(view.signs.map((x) => x.key)).not.toContain('outside_view');
    // Every sign has its sources and its fixed things to change; those that match a What if change point at the sign's own record.
    for (const sign of view.signs) {
      expect(sign.sources.length).toBeGreaterThan(0);
      expect(sign.options.length).toBeGreaterThan(0);
    }
    const review = view.signs.find((x) => x.key === 'party_task_on_critical_path' && x.facts.task === 'Client review of the design')!;
    expect(review.tryChange).toEqual({ kind: 'side_by_side', taskId: await task('Client review of the design') });
    // Signs are in code's order: those already past a date first.
    expect(view.signs[0]!.facts.past || view.signs[0]!.facts.side === 'after' || view.signs[0]!.key === 'forecast_after_date').toBe(true);
    expect(view.waysState).toBe('waiting');
  });

  it('joins them into four ways, the closest first by code’s order, dropping the way that says "six weeks"', async () => {
    await drain();
    const view = await room();
    expect([view.waysState, view.kept, view.dropped, view.handWritten]).toEqual(['done', 4, 1, true]);
    expect(view.ways.map((w) => w.title)).toEqual([
      'Design acceptance slips and takes the build with it.',
      'Hosting approval takes weeks, not days.',
      'Testing starts on the wrong one of its two dates.',
      'Public holidays shorten the build without anyone noticing.',
    ]);
    for (const w of view.ways) {
      expect(w.changes.length).toBeGreaterThanOrEqual(2);
      expect(w.changes.length).toBeLessThanOrEqual(3);
      expect(w.signs.every((ref) => view.signs.some((x) => x.ref === ref))).toBe(true);
      expect(JSON.stringify(w)).not.toMatch(/likely|chance|%/i);
      // The page of scenarios by its one name, though Deputy writes the name it is given (E166).
      expect(JSON.stringify(w)).not.toMatch(/time machine/i);
    }
    expect(view.ways[1]!.changes.map((c) => c.text)).toContain('Hold the production environment in What if…');
    // "Try it" on the hosting way holds Production environment ready until the approval arrives seven weeks after it is needed,
    // as the earlier project's lesson the way rests on says it did; the sign alone sets the date it is needed by.
    expect(view.ways[1]!.tryChange).toMatchObject({ kind: 'dependency', on: '2027-05-03', taskId: await task('Production environment ready') });
    expect(view.signs.find((x) => x.key === 'dependency_soon' && /hosting company/.test(String(x.facts.title)))!.tryChange).toMatchObject({ kind: 'dependency', on: '2027-03-15' });
    // What Deputy did keeps the counts, never the words.
    const action = (await s.owner.query("select kept, dropped, proposal from assistant_action where task = 'rehearse_failures' and project_id = $1", [P])).rows[0]!;
    expect([action.kept, action.dropped]).toEqual([4, 1]);
    expect(JSON.stringify(action.proposal)).not.toMatch(/Design acceptance/);
  });

  it('answers each way: a draft risk linked to its signs’ tasks, a try in What if, covered and not likely with their reasons', async () => {
    const view = await room();
    const [design, hosting, testing, holidays] = view.ways;
    const made = await layla().rehearsal.answer.mutate({ itemId: design!.id, answer: 'risk', language: 'en' });
    expect(made.riskId).not.toBeNull();
    const risk = (await s.owner.query('select title, state, origin::text as origin from register_entry where id = $1', [made.riskId])).rows[0];
    expect(risk).toEqual({ title: 'Design acceptance slips and takes the build with it.', state: 'draft', origin: 'entry' });
    const linked = (await s.owner.query("select t.name from record_link l join plan_task t on t.id = l.to_id where l.from_id = $1 and l.relation = 'threatens' order by t.name", [made.riskId])).rows.map((r) => r.name);
    expect(linked).toEqual(['Client review of the design', 'Solution design accepted']);
    await layla().rehearsal.answer.mutate({ itemId: hosting!.id, answer: 'tried', language: 'en' });
    expect(await layla().rehearsal.answer.mutate({ itemId: testing!.id, answer: 'covered', language: 'en' }).catch((e: unknown) => message(e))).toBe('reasonNeeded');
    await s.api('hana').rehearsal.answer.mutate({ itemId: testing!.id, answer: 'covered', reason: 'R1 already asks the client which date governs.', language: 'en' });
    await layla().rehearsal.answer.mutate({ itemId: holidays!.id, answer: 'not_likely', reason: 'No public holiday falls before go-live this year.', language: 'en' });
    const after = await room();
    expect(after.ways.map((w) => [w.answer?.answer, w.answer?.reason ?? null, w.answer?.by])).toEqual([
      ['risk', null, 'Layla Haddad'],
      ['tried', null, 'Layla Haddad'],
      ['covered', 'R1 already asks the client which date governs.', 'Hana Aziz'],
      ['not_likely', 'No public holiday falls before go-live this year.', 'Layla Haddad'],
    ]);
    // A sign is answered as a way is: made a risk titled as code's words read it.
    const sign = after.signs.find((x) => x.key === 'two_dates')!;
    const fromSign = await layla().rehearsal.answer.mutate({ itemId: sign.id, answer: 'risk', language: 'en' });
    expect((await s.owner.query('select title from register_entry where id = $1', [fromSign.riskId])).rows[0]!.title).toMatch(/^Clause 4\.3 and Annex B, M4 give Release for user acceptance testing two dates/);
  });

  it('gives an answer back to whoever gave it, the same day: what it replaced returns, and the draft risk it made is set aside', async () => {
    const [design, , testing] = (await room()).ways;
    const back = (who: 'layla' | 'hana' | 'yousef' | 'omar' | 'salma' | 'rami', itemId: string) => s.api(who).rehearsal.takeBackAnswer.mutate({ itemId }).catch((e: unknown) => `${code(e)} ${message(e)}`);
    const state = async (risk: string | null) => (await s.owner.query<{ state: string }>('select state from register_entry where id = $1', [risk])).rows[0]?.state;
    // Hana's is hers, and Layla's is Layla's; those who don't manage the project don't learn that there is one.
    expect([design!.answer?.mayTakeBack, testing!.answer?.mayTakeBack]).toEqual([true, false]);
    expect(await back('layla', testing!.id)).toBe('BAD_REQUEST noLongerValid');
    for (const who of ['yousef', 'omar', 'salma', 'rami'] as const) expect([who, await back(who, design!.id)]).toEqual([who, 'NOT_FOUND notFound']);
    // Layla answers over Hana, and takes that back: Hana's answer stands again as she gave it.
    await layla().rehearsal.answer.mutate({ itemId: testing!.id, answer: 'risk', language: 'en' });
    const over = (await room()).ways[2]!.answer!;
    expect(over).toMatchObject({ answer: 'risk', by: 'Layla Haddad', mayTakeBack: true });
    await layla().rehearsal.takeBackAnswer.mutate({ itemId: testing!.id });
    expect((await room()).ways[2]!.answer).toEqual(testing!.answer);
    expect(await state(over.riskId)).toBe('set_aside');
    // Once the draft was changed or confirmed it stands on its own, and so does the answer that made it.
    const { riskId } = design!.answer!;
    await s.owner.query("update register_entry set title = title || '.' where id = $1", [riskId]);
    expect((await room()).ways[0]!.answer!.mayTakeBack).toBe(false);
    expect(await back('layla', design!.id)).toBe('BAD_REQUEST noLongerValid');
    expect(await state(riskId)).toBe('draft');
  });

  it('keeps the scenario "Try it in What if…" opened once a manager saves it, and the answer when the scenario is removed', async () => {
    const hosting = (await room()).ways[1]!;
    expect(hosting.answer).toMatchObject({ answer: 'tried', scenarioId: null });
    const change = hosting.tryChange as { entryId: string; on: string };
    const saved = await layla().whatIf.save.mutate({
      projectId: P,
      id: null,
      version: null,
      name: 'Hosting approval takes weeks, not days',
      changes: [{ kind: 'dependency', entryId: change.entryId, on: change.on }],
      base: 'plan',
      rehearsalItemId: hosting.id,
    });
    expect((await room()).ways[1]!.answer).toMatchObject({ answer: 'tried', scenarioId: saved.id, by: 'Layla Haddad' });
    // Saved again, or saved from another way, it is kept once.
    const other = await layla().whatIf.save.mutate({ projectId: P, id: null, version: null, name: 'Another try', changes: [], base: 'plan', rehearsalItemId: hosting.id });
    expect((await room()).ways[1]!.answer?.scenarioId).toBe(saved.id);
    await layla().whatIf.remove.mutate({ projectId: P, id: other.id });
    // Removed, the scenario leaves the answer as it was given.
    await layla().whatIf.remove.mutate({ projectId: P, id: saved.id });
    expect((await room()).ways[1]!.answer).toMatchObject({ answer: 'tried', scenarioId: null, by: 'Layla Haddad' });
  });

  it('rehearses again: the earlier rehearsal stays read-only with its answers, and a sign that no longer holds says so', async () => {
    const offers = await layla().lessons.offers.query({ projectId: P });
    // A lesson that cost something, since no other is a sign at all.
    const hosting = offers.offers.find((o) => o.title === 'Hosting approval took seven weeks, not ten working days.')!;
    await layla().lessons.answer.mutate({ projectId: P, lessonId: hosting.lessonId, answer: 'not_relevant' });
    const second = (await layla().rehearsal.start.mutate({ projectId: P, language: 'en' })).id;
    await drain();
    const latest = await room();
    expect(latest.id).toBe(second);
    expect(latest.noLonger.map((x) => x.facts.title)).toEqual(['Hosting approval took seven weeks, not ten working days.']);
    expect(latest.ways.every((w) => w.answer === null)).toBe(true);
    const earlier = await room(first);
    expect(earlier.readOnly).toBe(true);
    expect(earlier.ways.map((w) => w.answer?.answer)).toEqual(['risk', 'tried', 'covered', 'not_likely']);
    const refused = await layla().rehearsal.answer.mutate({ itemId: earlier.ways[0]!.id, answer: 'tried', language: 'en' }).catch((e: unknown) => message(e));
    expect(refused).toBe('readOnly');
    expect((await layla().rehearsal.list.query({ projectId: P })).map((r) => r.id)).toEqual([second, first]);
  });

  it('is the managers’ alone: everyone else is refused the room and every route, and reads no row', async () => {
    const latest = await room();
    for (const who of ['yousef', 'omar', 'salma', 'rami', 'faris', 'maha', 'noura', 'lina', 'observer'] as const) {
      expect([who, await s.api(who).rehearsal.get.query({ projectId: P }).catch((e: unknown) => code(e))]).toEqual([who, 'FORBIDDEN']);
      expect([who, await s.api(who).rehearsal.start.mutate({ projectId: P, language: 'en' }).catch((e: unknown) => code(e))]).toEqual([who, 'FORBIDDEN']);
      expect([who, await s.api(who).rehearsal.answer.mutate({ itemId: latest.ways[0]!.id, answer: 'tried', language: 'en' }).catch((e: unknown) => code(e))]).toEqual([who, 'NOT_FOUND']);
      expect([who, (await s.api(who).rehearsal.offer.query({ projectId: P })).offered]).toEqual([who, false]);
    }
  });
});

describe('with Deputy off (gate item 18)', () => {
  it('lists the signs with code’s words and their fixed things to change, not grouped into ways, and every answer works', async () => {
    s.deputy(false);
    await layla().rehearsal.start.mutate({ projectId: P, language: 'ar' });
    await drain();
    const view = await room();
    expect([view.deputy, view.waysState, view.ways.length]).toEqual([false, 'off', 0]);
    expect(view.signs.length).toBeGreaterThan(5);
    const [a, b, c, d] = view.signs;
    await layla().rehearsal.answer.mutate({ itemId: a!.id, answer: 'tried', language: 'ar' });
    await layla().rehearsal.answer.mutate({ itemId: b!.id, answer: 'covered', reason: 'يغطيه الخطر R3.', language: 'ar' });
    await layla().rehearsal.answer.mutate({ itemId: c!.id, answer: 'not_likely', reason: 'لا ينطبق هنا.', language: 'ar' });
    const risk = await layla().rehearsal.answer.mutate({ itemId: d!.id, answer: 'risk', language: 'ar' });
    // The draft risk reads as code's words in the language asked, its contract references as a reader reads them, with no direction marks.
    const title = (await s.owner.query('select title from register_entry where id = $1', [risk.riskId])).rows[0]!.title as string;
    expect(title).toBe(signSentence('ar', d!, { forReader: true }).replace(/[\u2066-\u2069]/g, ''));
    expect((await room()).signs.slice(0, 4).map((x) => x.answer?.answer)).toEqual(['tried', 'covered', 'not_likely', 'risk']);
    s.deputy(true);
  });
});

describe('rehearsal before kickoff (gate item 19)', () => {
  it('lists "Rehearse how the project could fail" in a new project’s Starting up, unmet until held, and Today offers it once', async () => {
    const created = await s.api('maha').newProject.create.mutate({
      name: 'Rehearsal test project',
      code: 'RTP',
      client: null,
      ourParty: null,
      startsOn: null,
      finishesOn: null,
      template: 'blank',
      approach: 'step_by_step',
      managerId: DEMO.users.layla.id,
      clientPart: 'our_side',
      people: [],
      language: 'en',
    });
    const id = created.projectId;
    const starting = async () => {
      const r = await layla().readiness.get.query({ projectId: id });
      if (!r.visible) throw new Error('readiness not visible');
      return r.lists.find((l) => l.stage === 'initiating')!.items.find((i) => i.key === 'rehearsalHeld');
    };
    expect(await starting()).toMatchObject({ status: 'missing', reason: 'rehearsal_not_held', auto: true });
    expect((await layla().rehearsal.offer.query({ projectId: id })).offered).toBe(true);
    expect((await s.api('maha').rehearsal.offer.query({ projectId: id })).offered).toBe(false);
    await layla().rehearsal.start.mutate({ projectId: id, language: 'en' });
    await drain();
    const view = (await layla().rehearsal.get.query({ projectId: id })).rehearsal!;
    for (const sign of view.signs) await layla().rehearsal.answer.mutate({ itemId: sign.id, answer: 'not_likely', reason: 'A blank project for the test.', language: 'en' });
    expect(await starting()).toMatchObject({ status: 'ready', reason: 'rehearsal_held' });
    expect((await layla().rehearsal.offer.query({ projectId: id })).offered).toBe(false);
  });

  it('offers it once in Starting up until dismissed, and once more in Planning', async () => {
    const created = await s.api('maha').newProject.create.mutate({
      name: 'Offer test project',
      code: 'OTP',
      client: null,
      ourParty: null,
      startsOn: null,
      finishesOn: null,
      template: 'blank',
      approach: 'step_by_step',
      managerId: DEMO.users.layla.id,
      clientPart: 'our_side',
      people: [],
      language: 'en',
    });
    const id = created.projectId;
    expect((await layla().rehearsal.offer.query({ projectId: id })).offered).toBe(true);
    await layla().rehearsal.dismissOffer.mutate({ projectId: id });
    expect((await layla().rehearsal.offer.query({ projectId: id })).offered).toBe(false);
    // Undo offers it again, once, and only what the person put away themselves.
    await layla().rehearsal.offerAgain.mutate({ projectId: id });
    expect((await layla().rehearsal.offer.query({ projectId: id })).offered).toBe(true);
    const refused = () => layla().rehearsal.offerAgain.mutate({ projectId: id }).catch((e: unknown) => message(e));
    expect(await refused()).toBe('notFound');
    await s.owner.query("insert into rehearsal_dismissal (id, org_id, project_id, stage, dismissed_by) values (app.uuidv7(), $1, $2, 'initiating', $3)", [DEMO.org, id, DEMO.users.maha.id]);
    expect(await refused()).toBe('notFound');
    expect((await layla().rehearsal.offer.query({ projectId: id })).offered).toBe(false);
    const version = (await s.owner.query('select version from project where id = $1', [id])).rows[0]!.version as number;
    await layla().readiness.moveStage.mutate({ projectId: id, stage: 'planning', rowVersion: version });
    expect((await layla().rehearsal.offer.query({ projectId: id })).offered).toBe(true);
    await layla().rehearsal.dismissOffer.mutate({ projectId: id });
    expect((await layla().rehearsal.offer.query({ projectId: id })).offered).toBe(false);
  });

  it('leaves QPP’s readiness, already under way, as it was, rehearsed or not: no rehearsal item in any stage, and no offer', async () => {
    const r = await layla().readiness.get.query({ projectId: P });
    if (!r.visible) throw new Error('readiness not visible');
    expect(r.lists.flatMap((l) => l.items.map((i) => i.key))).not.toContain('rehearsalHeld');
    expect((await layla().rehearsal.offer.query({ projectId: P })).offered).toBe(false);
  });
});

describe('what the room says a rehearsal reads', () => {
  it('has the contract ready once a fact of it is confirmed, and never says it was read before it was', async () => {
    const { projectId: id } = await s.api('maha').newProject.create.mutate({
      name: 'Reading test project',
      code: 'RDP',
      client: null,
      ourParty: null,
      startsOn: null,
      finishesOn: null,
      template: 'blank',
      approach: 'step_by_step',
      managerId: DEMO.users.layla.id,
      clientPart: 'our_side',
      people: [],
      language: 'en',
    });
    const reads = async () => (await layla().rehearsal.get.query({ projectId: id })).reads;
    const add = async (text: string, params: unknown[]) => (await s.owner.query(`${text} returning id`, params)).rows[0]!.id as string;
    expect(await reads()).toEqual({ contract: 'none', schedule: false });

    const contract = await add("insert into source_document (id, org_id, project_id, kind, title, language, status) values (app.uuidv7(), $1, $2, 'contract', 'Services agreement', 'en', 'parsed')", [DEMO.org, id]);
    expect((await reads()).contract).toBe('unread');
    // A reading that is still under way has given nothing to confirm yet.
    const run = await add(
      "insert into extraction_run (id, org_id, project_id, document_ids, language, status, requested_by, started_at) values (app.uuidv7(), $1, $2, $3, 'en', 'running', $4, now())",
      [DEMO.org, id, [contract], DEMO.users.layla.id],
    );
    expect((await reads()).contract).toBe('unread');
    await s.owner.query("update extraction_run set status = 'succeeded', step = 'done', finished_at = now() where id = $1", [run]);
    const fact = await add(
      `insert into contract_item (id, org_id, project_id, run_id, kind, fields, origin) values (app.uuidv7(), $1, $2, $3, 'acceptance_criterion', '{"deliverable":"Portal","criterion":"Accepted in writing","measurable":true}', 'extracted')`,
      [DEMO.org, id, run],
    );
    expect((await reads()).contract).toBe('unconfirmed');
    await s.owner.query("update contract_item set review_status = 'confirmed', reviewed_by = $2, reviewed_at = now() where id = $1", [fact, DEMO.users.layla.id]);
    expect((await reads()).contract).toBe('ready');
  });
});

describe('the outside view as a sign (section 7.2): the organisation’s finished projects, from three', () => {
  let other: ReturnType<typeof client>;
  const FPC = FINISHED_PROJECTS[2].project;

  beforeAll(async () => {
    // The second test organisation's three finished step-by-step projects, 9, 31 and 17 working days late, and FPD under way.
    await insertFinishedProjects((text, params) => s.owner.query(text, params as unknown[]));
    other = client(s.built.app, await signIn(s.built.app, OTHER.pm.email), OTHER.org);
    s.deputy(false);
  });

  afterAll(() => s.deputy(true));

  const rehearse = async () => {
    const { id } = await other.rehearsal.start.mutate({ projectId: CURRENT_PROJECT.project, language: 'en' });
    return (await other.rehearsal.get.query({ projectId: CURRENT_PROJECT.project, rehearsalId: id })).rehearsal!;
  };

  it('keeps quiet with fewer than three finished projects', async () => {
    // FPC back under way: two finished, too few for an outside view, so none of them is pointed at.
    await s.owner.query("update project set phase = 'executing' where id = $1", [FPC]);
    expect((await rehearse()).signs.map((x) => x.key)).not.toContain('outside_view');
  });

  it('holds once three have finished, most of them after their first baseline, naming none', async () => {
    await s.owner.query("update project set phase = 'closing' where id = $1", [FPC]);
    const sign = (await rehearse()).signs.find((x) => x.key === 'outside_view')!;
    expect(sign.facts).toEqual({ finished: 3, after: 3 });
    expect(signSentence('en', sign).replace(/[\u2066-\u2069]/g, '')).toBe('Of the organisation’s 3 finished projects of the same approach, 3 finished after their first baseline’s date.');
    expect(sign.options.map((o) => o.key)).toEqual(['hold_time_back']);
    const text = JSON.stringify(sign);
    for (const p of FINISHED_PROJECTS) {
      expect(text).not.toContain(p.code);
      expect(text).not.toContain(p.project);
    }
  });
});
