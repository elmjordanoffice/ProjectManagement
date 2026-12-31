/**
 * Lessons across the organisation and the Library, on Qamar lab results app as its fixture plays it
 * through the routes (docs/knowledge-and-archive.md sections 13 to 15 and 21.2): the moments that
 * drafted lessons from QLR's history, each once, with no author and no cost; the lessons' costs, tags
 * and who may learn from them; the organisation's copy as Lina Farouk reads it and as no guest does;
 * the lessons offered to the Qamar patient portal with why, and their answers; and the Library's kinds,
 * keepers, review dates and links. Deputy's lesson drafts are checked in lessons-fixtures.ts' test below.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FixtureProvider, type AiSetup } from '@almodeer/ai';
import { createPool, DEMO } from '@almodeer/db';
import { fitReasonLine } from '@almodeer/i18n';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { fixtures } from '../../e2e/fixtures';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { playQamarLab, QLR_TODAY, type QamarLabIds } from '../scripts/qamar-lab';
import { playKnowledge, QLR_LIBRARY, type KnowledgeIds } from '../scripts/knowledge';
import { baseEnv, client, code, signIn } from './helpers';

type Who = 'layla' | 'hana' | 'yousef' | 'omar' | 'lina' | 'salma' | 'maha' | 'faris';

let env: ReturnType<typeof loadEnv>;
let built: ReturnType<typeof createApp>;
let pools: { app: pg.Pool; auth: pg.Pool };
let owner: pg.Client;
let qlr: QamarLabIds;
let k: KnowledgeIds;
let drafted: { origin: string; title: string; owner: string | null; cost: unknown; source: string | null }[] = [];
const cookies = new Map<Who, string>();
const api = (who: Who) => client(built.app, cookies.get(who)!);

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  env = loadEnv({ ...baseEnv, ALMODEER_TODAY: '2026-03-01' });
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  const off: AiSetup = { available: false, reason: 'off', effort: 'high' };
  const on: AiSetup = { available: true, provider: new FixtureProvider(fixtures), effort: 'high' };
  let ai: AiSetup = off;
  built = createApp(env, pools, { ai: () => ai });
  qlr = await playQamarLab({ app: built.app, env, database: roleUrl('owner', TEST_DB), drain: () => built.worker.drain(), deputy: (yes) => (ai = yes ? on : off) });
  // What the moments drafted while QLR played, before the knowledge fixture sets them aside.
  env.ALMODEER_TODAY = '2026-11-30';
  const hanaCookie = await signIn(built.app, DEMO.users.hana.email);
  await client(built.app, hanaCookie).drafting.prepare.mutate({ projectId: qlr.project, language: 'en' });
  drafted = (
    await owner.query(
      `select e.origin::text as origin, e.title, e.owner_person_id as owner, e.fields->'costOrSaving' as cost,
              (select l.from_type from record_link l where l.to_id = e.id and l.relation = 'became') as source
       from register_entry e where e.project_id = $1 and e.kind = 'lesson' and e.state = 'draft' order by e.created_at`,
      [qlr.project],
    )
  ).rows;
  // Opening the project again drafts nothing more.
  await client(built.app, hanaCookie).drafting.prepare.mutate({ projectId: qlr.project, language: 'en' });
  k = await playKnowledge({ app: built.app, env });
  env.ALMODEER_TODAY = QLR_TODAY;
  for (const who of ['layla', 'hana', 'yousef', 'omar', 'lina', 'salma', 'maha', 'faris'] as const) cookies.set(who, await signIn(built.app, DEMO.users[who].email));
}, 600_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await Promise.all([pools?.app.end(), pools?.auth.end()]);
});

describe('the moments that draft a lesson (section 13.3)', () => {
  it('drafted one lesson for each of QLR’s four moments, with what happened in words code wrote, its source, no author and no cost', () => {
    expect(drafted.map((d) => [d.origin, d.source, d.title])).toEqual([
      ['change_request', 'change_request', 'CR-1, Show results in Arabic first, was signed on 9 June 2026.'],
      ['decision', 'decision', expect.stringMatching(/^Release to patients moved from 30 September 2026 to 28 October 2026: .+\.$/)],
      ['change_request', 'change_request', 'CR-2, Add a results history screen, was signed on 22 October 2026.'],
      ['contract_date', 'plan_task', 'Go-live was due on 30 September 2026 (Clause 4.3) and was not delivered by then.'],
    ]);
    for (const d of drafted) expect([d.owner, d.cost]).toEqual([null, null]);
  });

  it('drafts each once: QLR holds the four set aside by the fixture, and no draft', async () => {
    const rows = (await owner.query("select state, set_aside_reason from register_entry where project_id = $1 and kind = 'lesson' and moment_key is not null order by created_at", [qlr.project])).rows;
    expect(rows.map((r) => [r.state, r.set_aside_reason])).toEqual([
      ['set_aside', 'Nothing new to learn.'],
      ['set_aside', 'Covered by L1.'],
      ['set_aside', 'Nothing new to learn.'],
      ['set_aside', 'Covered by L1.'],
    ]);
    await api('hana').drafting.prepare.mutate({ projectId: qlr.project, language: 'en' });
    expect((await api('hana').registers.entries.query({ projectId: qlr.project, view: 'lessons' })).drafts).toEqual([]);
  });
});

describe('lessons with a cost or saving, tags and who may learn from them (sections 13.1 and 13.2)', () => {
  it('shows QLR’s lessons in the project with theirs', async () => {
    const lessons = (await api('hana').registers.entries.query({ projectId: qlr.project, view: 'lessons' })).entries;
    expect(lessons.map((e) => [e.label, e.scope, e.tags, (e.fields as { costOrSaving?: { amountMinor: number } | null }).costOrSaving?.amountMinor ?? null])).toEqual([
      ['L1', 'organisation', ['hosting', 'approvals'], 6_400_000],
      ['L2', 'organisation', ['testing', 'arabic'], null],
      ['L3', 'organisation', ['training'], 1_800_000],
      ['L4', 'project', ['pricing'], 12_000_000],
    ]);
  });

  it('keeps a lesson Hana adds for this project only, with its cost and tags, out of the organisation’s', async () => {
    const added = await api('hana').registers.create.mutate({
      projectId: qlr.project,
      kind: 'lesson',
      entry: { title: 'Ask for history screens before the design is approved.', description: null, ownerPersonId: null, namedPersonIds: [], reviewOn: null, sharing: 'internal' },
      fields: { whatHappened: 'CR-2 added a results history screen after the design was approved.', learned: null, nextTime: 'Ask for history screens before the design is approved.', costOrSaving: { kind: 'cost', amountMinor: 2_200_000, currency: 'SAR', how: null } },
      tags: ['Scope', 'change requests'],
      scope: 'project',
    });
    const row = (await owner.query('select scope, tags, confirmed_stage from register_entry where id = $1', [added.id])).rows[0];
    expect(row).toEqual({ scope: 'project', tags: ['scope', 'change requests'], confirmed_stage: 'closing' });
    expect((await api('lina').lessons.organisation.query({})).counts.lessons).toBe(3);
  });

  it('refuses who may learn from a lesson to anyone but its managers', async () => {
    const l4 = (await api('hana').registers.entry.query({ entryId: k.lessons.L4 })).entry;
    for (const who of ['yousef', 'omar', 'layla', 'lina'] as const) {
      await expect(api(who).lessons.setScope.mutate({ entryId: k.lessons.L4, version: l4.version, scope: 'organisation' })).rejects.toSatisfy((e) => ['FORBIDDEN', 'NOT_FOUND'].includes(code(e)!));
    }
  });
});

describe('Knowledge → Lessons, the organisation’s copy (sections 3.2 and 13.2)', () => {
  it('answers Lina, who is not on QLR, with the three shared lessons, their four bars and no person', async () => {
    const page = await api('lina').lessons.organisation.query({});
    expect(page.counts).toEqual({ lessons: 3, projects: 1, recent: 0 });
    // Each bar counts the lessons confirmed while the project stood at that stage, as QLR's own record says it did.
    const stage = (await owner.query("select confirmed_stage from register_entry where id = $1", [k.lessons.L1])).rows[0].confirmed_stage as keyof typeof page.stages;
    expect(page.stages).toEqual({ initiating: 0, planning: 0, executing: 0, closing: 0, [stage]: 3 });
    expect(page.lessons.map((l) => l.title).sort()).toEqual([
      'Arabic test scripts came late.',
      'Hosting approval took seven weeks, not ten working days.',
      'Training clinic staff in groups of eight worked.',
    ]);
    const said = JSON.stringify(page);
    for (const name of ['Hana Aziz', 'Yousef Karim', DEMO.users.hana.id, qlr.people['Hana Aziz']!]) expect(said).not.toContain(name);
    const l1 = page.lessons.find((l) => l.id === k.lessons.L1)!;
    expect(l1).toMatchObject({ projectName: 'Qamar lab results app', projectCode: 'QLR', clients: ['Qamar Health Cluster'], tags: ['hosting', 'approvals'], costOrSaving: { kind: 'cost', amountMinor: 6_400_000 } });
  });

  it('filters by tag and by words, and reads a lesson’s page with its source closed to Lina and open to Hana', async () => {
    expect((await api('lina').lessons.organisation.query({ tag: 'training' })).lessons.map((l) => l.id)).toEqual([k.lessons.L3]);
    expect((await api('lina').lessons.organisation.query({ words: 'hosting' })).lessons.map((l) => l.id)).toEqual([k.lessons.L1]);
    expect(await api('lina').lessons.lesson.query({ lessonId: k.lessons.L1 })).toMatchObject({ readsInProject: false, lesson: { title: 'Hosting approval took seven weeks, not ten working days.' } });
    expect((await api('hana').lessons.lesson.query({ lessonId: k.lessons.L1 })).readsInProject).toBe(true);
    await expect(api('lina').lessons.lesson.query({ lessonId: k.lessons.L4 })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
  });

  it('is never read by a guest', async () => {
    await expect(api('salma').lessons.organisation.query({})).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await expect(api('salma').lessons.lesson.query({ lessonId: k.lessons.L1 })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
  });
});

const HOSTING_RISK = 'The production environment is late because hosting is not approved.';
const APPROVAL_DEPENDENCY = 'The client’s written approval of the hosting company.';

describe('lessons offered to the Qamar patient portal (section 14)', () => {
  it('offers Layla QLR’s three, L1 first for the same client, hosting and approvals, with why in words', async () => {
    // The Qamar patient portal's risk and dependency of the hosting approval, as its registers hold them once confirmed.
    const entry = (title: string) => ({ title, description: null, ownerPersonId: null, namedPersonIds: [], reviewOn: null, sharing: 'internal' as const });
    await api('layla').registers.create.mutate({ projectId: DEMO.project, kind: 'risk', entry: entry(HOSTING_RISK), fields: { likelihood: 4, impact: 4, cause: null, effect: null, response: null, earlySign: null } });
    await api('layla').registers.create.mutate({
      projectId: DEMO.project,
      kind: 'dependency',
      entry: entry(APPROVAL_DEPENDENCY),
      fields: { onPartyId: null, onPersonId: null, needed: APPROVAL_DEPENDENCY, neededBy: null, direction: 'we_wait' },
    });
    const page = await api('layla').lessons.offers.query({ projectId: DEMO.project });
    expect(page.canManage).toBe(true);
    // L2 and L3 also share the client, and a word with a Schedule task ("System testing", "Prepare the training materials"); L3 is the newer.
    expect(page.offers.map((o) => [o.lessonId, o.score])).toEqual([
      [k.lessons.L1, 4],
      [k.lessons.L3, 3],
      [k.lessons.L2, 3],
    ]);
    const l1 = page.offers[0]!;
    expect(l1.why).toEqual([
      { kind: 'client', client: 'Qamar Health Cluster' },
      { kind: 'term', term: 'hosting', record: { kind: 'risk', title: HOSTING_RISK } },
      { kind: 'term', term: 'approvals', record: { kind: 'dependency', title: APPROVAL_DEPENDENCY } },
    ]);
    // What it is about here, each a way in: nobody has either, so its page asks for an owner. The other two touch no open risk or dependency.
    const { entries } = await api('layla').registers.entries.query({ projectId: DEMO.project, view: 'raid' });
    const of = (title: string) => entries.find((e) => e.title === title)!;
    expect(l1.touches).toEqual(
      [of(APPROVAL_DEPENDENCY), of(HOSTING_RISK)].map((e) => ({ entryId: e.id, kind: e.kind, label: e.label, title: e.title, owner: null, dueOn: e.dueOn, version: e.version })),
    );
    expect(page.offers.slice(1).map((o) => o.touches)).toEqual([[], []]);
    // L3 is something that worked, so no page offers it as a risk.
    expect(page.offers.map((o) => o.saved)).toEqual([false, true, false]);
    expect(l1.why.map((w) => (w.kind === 'approach' ? '' : fitReasonLine('en', w))).join(' ')).toBe(
      `Same client, Qamar Health Cluster. Mentions hosting, like the risk “${HOSTING_RISK.replace(/\.$/, '')}”. Mentions approvals, like the dependency “${APPROVAL_DEPENDENCY.replace(/\.$/, '')}”.`,
    );
  });

  it('offers no one but the managers', async () => {
    for (const who of ['yousef', 'omar', 'lina', 'maha'] as const) expect(await api(who).lessons.offers.query({ projectId: DEMO.project })).toEqual({ canManage: false, offers: [] });
    await expect(api('yousef').lessons.makeRisk.mutate({ projectId: DEMO.project, lessonId: k.lessons.L1 })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
  });

  it('names, under a new risk’s title, the lessons it matches, for the managers alone', async () => {
    const [earlier, ...more] = await api('layla').lessons.forRisk.query({ projectId: DEMO.project, title: 'The hosting approval may come late.' });
    expect(more).toEqual([]);
    expect(earlier).toEqual({ lessonId: k.lessons.L1, title: 'Hosting approval took seven weeks, not ten working days.', projectName: 'Qamar lab results app', costOrSaving: expect.objectContaining({ kind: 'cost', amountMinor: 6_400_000, currency: 'SAR' }) });
    expect(await api('layla').lessons.forRisk.query({ projectId: DEMO.project, title: 'The booking screen needs another round.' })).toEqual([]);
    expect(await api('yousef').lessons.forRisk.query({ projectId: DEMO.project, title: 'The hosting approval may come late.' })).toEqual([]);
  });

  it('"Make it a risk" makes a draft risk of this project linked to L1, in the manager’s words with the lesson’s advice, and "Not for this project" keeps L2 from being offered again', async () => {
    const past = (await api('layla').lessons.offers.query({ projectId: DEMO.project })).offers.find((o) => o.lessonId === k.lessons.L1)!;
    // The lesson's title says what happened on Qamar lab results app, so it is no risk of this project.
    await expect(api('layla').lessons.makeRisk.mutate({ projectId: DEMO.project, lessonId: k.lessons.L1, title: past.title })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    const { riskId } = await api('layla').lessons.makeRisk.mutate({ projectId: DEMO.project, lessonId: k.lessons.L1, title: 'Hosting approval may take weeks longer than clause 4.1 gives' });
    const risk = (await api('layla').registers.entry.query({ entryId: riskId })).entry;
    expect(risk).toMatchObject({ kind: 'risk', state: 'draft', title: 'Hosting approval may take weeks longer than clause 4.1 gives', fields: { response: past.nextTime, earlySign: null, cause: null, effect: null } });
    expect(await api('layla').lessons.riskOrigin.query({ riskId })).toEqual({ lessonId: k.lessons.L1, title: past.title, projectName: 'Qamar lab results app', readsInProject: false });
    await api('layla').lessons.answer.mutate({ projectId: DEMO.project, lessonId: k.lessons.L2, answer: 'not_relevant' });
    await expect(api('hana').lessons.answer.mutate({ projectId: DEMO.project, lessonId: k.lessons.L2, answer: 'useful' })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    const page = await api('hana').lessons.offers.query({ projectId: DEMO.project });
    expect(page.offers.map((o) => [o.lessonId, o.answer])).toEqual([
      [k.lessons.L1, 'made_risk'],
      [k.lessons.L3, null],
      [k.lessons.L2, 'not_relevant'],
    ]);
  });

  it('offers a lesson again once its answer is taken back, by whoever gave it', async () => {
    const answerOf = async (lessonId: string) => (await api('layla').lessons.offers.query({ projectId: DEMO.project })).offers.find((o) => o.lessonId === lessonId)!.answer;
    const back = (who: 'layla' | 'hana' | 'yousef', lessonId: string) => api(who).lessons.takeBack.mutate({ projectId: DEMO.project, lessonId });
    await api('layla').lessons.answer.mutate({ projectId: DEMO.project, lessonId: k.lessons.L3, answer: 'useful' });
    for (const who of ['hana', 'yousef'] as const) await expect(back(who, k.lessons.L3)).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await back('layla', k.lessons.L3);
    expect(await answerOf(k.lessons.L3)).toBeNull();
    await expect(back('layla', k.lessons.L3)).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    // One made into a risk stands in the register, so there is nothing to take back here.
    await expect(back('layla', k.lessons.L1)).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    expect(await answerOf(k.lessons.L1)).toBe('made_risk');
  });
});

describe('the Library (section 15)', () => {
  it('holds the fixture’s guide, two terms, contact, client question and template file, the guide due for a check', async () => {
    const page = await api('lina').knowledge.library.query();
    expect(page.counts).toEqual({ guide: 1, term: 2, contact: 1, client_question: 1, template_file: 1, due: 1 });
    const guide = page.items.find((i) => i.kind === 'guide')!;
    expect(guide).toMatchObject({ title: QLR_LIBRARY.guide.title, due: true, canEdit: false, keeper: { name: 'Hana Aziz' } });
    expect(guide.answer).toBe("Send the hosting form to Qamar's IT security office in the first week of the project, not to the project sponsor.");
    expect(page.items.filter((i) => i.due).map((i) => i.kind)).toEqual(['guide']);
    const template = page.items.find((i) => i.kind === 'template_file')!;
    expect(Object.keys(template.fields).sort()).toEqual(['contentType', 'fileName', 'sizeBytes']);
  });

  it('offers the files the writer reads, newest first, and says how many there are in all', async () => {
    const before = await api('hana').knowledge.linkable.query();
    expect(before.count).toBe(before.files.length);
    // A hundred are sent at most; the count still says how many there are.
    await owner.query(
      `insert into source_document (id, org_id, project_id, title, kind, language, status, uploaded_by, created_at)
       select app.uuidv7(), $1, $2, 'Older file ' || n, 'other', 'en', 'parsed', $3, '2026-01-01' from generate_series(1, 100) n`,
      [DEMO.org, k.project, DEMO.users.hana.id],
    );
    const after = await api('hana').knowledge.linkable.query();
    expect([after.files.length, after.count]).toEqual([100, before.count + 100]);
    await owner.query(`delete from source_document where title like 'Older file %'`);
  });

  it('shows the guide’s link to Hana and only that it exists to Lina', async () => {
    const forHana = await api('hana').knowledge.item.query({ id: k.library.guide });
    expect(forHana.links.length).toBeGreaterThan(0);
    for (const l of forHana.links) expect(l).toMatchObject({ reads: true, project: 'Qamar lab results app' });
    const forLina = await api('lina').knowledge.item.query({ id: k.library.guide });
    expect(forLina.links.map((l) => [l.reads, l.label, l.targetId, l.project])).toEqual(forHana.links.map(() => [false, null, null, null]));
  });

  it('lets every member add, the keeper alone or an owner or admin change, and refuses a guest', async () => {
    const lina = await api('lina').knowledge.save.mutate({
      id: null,
      version: null,
      item: { kind: 'term', title: 'Handover', body: 'The day the client takes the app over.', fields: { english: 'Handover', arabic: 'التسليم' }, tags: [], reviewOn: null, links: [] },
    });
    const guide = (await api('hana').knowledge.item.query({ id: k.library.guide })).item;
    const input = { kind: 'guide' as const, title: guide.title, body: guide.body, fields: {}, tags: guide.tags, reviewOn: guide.reviewOn, links: [] };
    await expect(api('lina').knowledge.save.mutate({ id: guide.id, version: guide.version, item: input })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await expect(api('lina').knowledge.retire.mutate({ id: guide.id, version: guide.version })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await expect(api('salma').knowledge.library.query()).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await expect(api('salma').knowledge.save.mutate({ id: null, version: null, item: { ...input, links: [] } })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    // A link to a record Lina does not read is refused.
    const letterLink = (await api('hana').knowledge.item.query({ id: k.library.guide })).links[0]!;
    await expect(
      api('lina').knowledge.save.mutate({ id: lina.id, version: lina.version, item: { kind: 'term', title: 'Handover', body: 'The day the client takes the app over.', fields: { english: 'Handover', arabic: 'التسليم' }, tags: [], reviewOn: null, links: [{ type: letterLink.type, id: letterLink.targetId! }] } }),
    ).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    // Maha, an admin, changes Hana's guide.
    await api('maha').knowledge.save.mutate({ id: guide.id, version: guide.version, item: input });
  });

  it('"Still right" moves the guide’s review date a year on from today', async () => {
    const guide = (await api('hana').knowledge.item.query({ id: k.library.guide })).item;
    expect(guide.due).toBe(true);
    await api('hana').knowledge.stillRight.mutate({ id: guide.id, version: guide.version });
    expect((await api('hana').knowledge.item.query({ id: k.library.guide })).item).toMatchObject({ due: false, reviewOn: '2028-03-10', lastCheckedOn: '2027-03-10' });
  });

  it('a member asks the keeper to check an item, who meets it on their Today until they answer', async () => {
    const item = async (who: Who, id: string) => (await api(who).knowledge.item.query({ id })).item;
    const before = await item('lina', k.library.guide);
    expect([before.asked, await api('hana').knowledge.askedOfMe.query()]).toEqual([null, []]);
    await expect(api('salma').knowledge.askKeeper.mutate({ id: before.id, on: true })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await expect(api('hana').knowledge.askKeeper.mutate({ id: before.id, on: true })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');

    const ask = { by: DEMO.users.lina.name, byMe: true, on: '2027-03-10' };
    expect(await api('lina').knowledge.askKeeper.mutate({ id: before.id, on: true })).toEqual({ asked: ask });
    // One ask stands, the first; it moves no version, and nobody but the asker or those who change the item end it.
    expect((await api('yousef').knowledge.askKeeper.mutate({ id: before.id, on: true })).asked).toEqual({ ...ask, byMe: false });
    await expect(api('yousef').knowledge.askKeeper.mutate({ id: before.id, on: false })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    expect((await item('hana', before.id)).version).toBe(before.version);
    expect(await api('hana').knowledge.askedOfMe.query()).toEqual([{ id: before.id, kind: 'guide', title: before.title, fields: null, version: before.version, asked: { ...ask, byMe: false } }]);
    for (const who of ['lina', 'yousef', 'maha', 'salma'] as const) expect([who, await api(who).knowledge.askedOfMe.query()]).toEqual([who, []]);

    // Taken back, asked again and answered.
    expect(await api('lina').knowledge.askKeeper.mutate({ id: before.id, on: false })).toEqual({ asked: null });
    await api('lina').knowledge.askKeeper.mutate({ id: before.id, on: true });
    await api('hana').knowledge.stillRight.mutate({ id: before.id, version: before.version });
    expect([(await item('lina', before.id)).asked, await api('hana').knowledge.askedOfMe.query()]).toEqual([null, []]);

    // A template file keeps no review date: "Still right" answers the ask alone. Handed on, an ask goes with it.
    const template = await item('lina', k.library.template);
    const keeper = (['hana', 'layla', 'maha'] as const).find((w) => DEMO.users[w].id === template.keeper.id)!;
    await api('lina').knowledge.askKeeper.mutate({ id: template.id, on: true });
    const { version } = await api(keeper).knowledge.handOn.mutate({ id: template.id, version: template.version, keeperId: DEMO.users.yousef.id });
    expect((await api('yousef').knowledge.askedOfMe.query()).map((a) => a.id)).toEqual([template.id]);
    expect(await api('yousef').knowledge.stillRight.mutate({ id: template.id, version })).toEqual({ version });
    expect(await api('yousef').knowledge.askedOfMe.query()).toEqual([]);
    await api('yousef').knowledge.handOn.mutate({ id: template.id, version, keeperId: template.keeper.id });
  });

  it('offers the template file through a link signed for the reader', async () => {
    const { url } = await api('lina').knowledge.fileLink.mutate({ id: k.library.template });
    const res = await built.app.fetch(new Request(`http://localhost:8787${url}`));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toContain('Handover%20certificate.docx');
    await expect(api('salma').knowledge.fileLink.mutate({ id: k.library.template })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
  });

  it('refuses to save a template file the saver did not upload, so knowing a stored file’s SHA-256 opens nothing', async () => {
    // A file of the project Yousef never uploaded to the Library: its key is the organisation's and its hash.
    const { rows } = await owner.query('select file_key, sha256, file_name, file_size from source_document where project_id = $1 and file_key is not null limit 1', [qlr.project]);
    const other = rows[0] as { file_key: string; sha256: string; file_name: string; file_size: string };
    const forged = { fileKey: other.file_key, sha256: other.sha256, fileName: 'Anything.pdf', contentType: 'application/pdf', sizeBytes: Number(other.file_size) };
    const save = (who: Who, fields: typeof forged) =>
      api(who).knowledge.save.mutate({ id: null, version: null, item: { kind: 'template_file', title: 'A form', body: 'A form to fill.', fields, tags: [], reviewOn: null, links: [] } });
    await expect(save('yousef', forged)).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    // Hana's own upload saves; the same key saved by Yousef, who did not upload it, does not.
    const form = new FormData();
    form.set('file', new Blob([new TextEncoder().encode('A blank handover form.')]), 'Form.txt');
    const res = await built.app.fetch(new Request('http://localhost/api/knowledge/files', { method: 'POST', headers: { cookie: cookies.get('hana')!, 'x-almodeer-org': DEMO.org, origin: env.APP_ORIGIN }, body: form }));
    expect(res.status).toBe(201);
    const uploaded = (await res.json()) as typeof forged;
    await expect(save('yousef', uploaded)).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    const saved = await save('hana', uploaded);
    expect(saved.id).toBeTruthy();
    // Editing an item keeps its own file without uploading it again.
    const edited = await api('hana').knowledge.save.mutate({
      id: saved.id,
      version: saved.version,
      item: { kind: 'template_file', title: 'A form, renamed', body: 'A form to fill.', fields: uploaded, tags: [], reviewOn: null, links: [] },
    });
    expect(edited.version).toBeGreaterThan(saved.version);
    // The page isn't told where the file is kept, so what it sends back for new words names no file: the item keeps its own.
    const { item } = await api('hana').knowledge.item.query({ id: saved.id });
    expect(item.fields).not.toHaveProperty('fileKey');
    await api('hana').knowledge.save.mutate({ id: saved.id, version: edited.version, item: { kind: 'template_file', title: 'A form', body: 'A form to fill in.', fields: item.fields, tags: [], reviewOn: null, links: [] } });
    const { rows: kept } = await owner.query('select body, fields from knowledge_item where id = $1', [saved.id]);
    expect(kept[0]).toMatchObject({ body: 'A form to fill in.', fields: uploaded });
  });
});
