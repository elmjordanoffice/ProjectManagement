/**
 * What the register pages read besides each register's list (docs/spaces-and-registers.md sections
 * 3.3, 6, 14 and 16): which views hold something each role may read, the managers' message dates,
 * links and clauses, and every register exported to Excel, Word and PDF in English and Arabic, each
 * file opened again and read back. The registers are the HAND-WRITTEN fixture of the database tests
 * (packages/db/test/registers-fixture.ts), never Deputy's work.
 */
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { strFromU8, unzipSync } from 'fflate';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { parseDocument, readXlsx } from '@almodeer/documents';
import { deliverablesSentence, logSentence, matrixSentence, messages, risksSentence } from '@almodeer/i18n';
import { prepareTestDatabase, READING, TEST_DB } from '../../../packages/db/test/harness';
import { FIXTURE, OBSERVER, TITLES, addObserver, insertRegisterFixture } from '../../../packages/db/test/registers-fixture';
import { roleUrl } from '../../../packages/db/scripts/env';
import { planId } from '../../../packages/db/seed/plan';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { INTERNAL_ONLY_EXPORTS, logCounts } from '@almodeer/domain';
import { REGISTER_EXPORTS, registerExportPath } from '../src/registers/exportNames';
import { signLink } from '../src/transfer/links';
import { baseEnv, client as clientFor, code, signIn } from './helpers';

const TODAY = '2027-03-10';
const P = DEMO.project;
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;

const WHO = ['layla', 'hana', 'yousef', 'omar', 'salma', 'rami', 'faris', 'observer'] as const;
type Who = (typeof WHO)[number];
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who]);
const download = (url: string) => built.app.fetch(new Request(`http://localhost:8787${url}`));
const NO_READERS = ['salma', 'rami', 'observer', 'faris'] as const;

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  await insertRegisterFixture(owner);
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY }), pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  for (const who of WHO) cookies[who] = await signIn(built.app, who === 'observer' ? OBSERVER.email : DEMO.users[who].email);
}, 90_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

describe('what Today counts of the registers', () => {
  it('tells both managers the drafts and proposed changes waiting, and the risks, issues and dependencies past their date; a team member and the sponsor get nothing', async () => {
    for (const who of ['layla', 'hana'] as const) {
      const state = await api(who).drafting.state.query({ projectId: P });
      if (!state.visible) throw new Error(`${who} reads no drafting state`);
      // The draft assumption, the draft group of stakeholders and the proposed change to the hosting risk.
      expect([state.drafts.assumption, state.drafts.stakeholder, state.proposals], who).toEqual([1, 1, 1]);
      // The interface specification, needed by 25 January 2027, is the one entry past its date; the risks are reviewed on 15 March.
      expect(state.pastDate, who).toEqual({ risk: 0, issue: 0, dependency: 1 });
    }
    for (const who of ['yousef', 'omar', ...NO_READERS] as const) expect(await api(who).drafting.state.query({ projectId: P }), who).toEqual({ visible: false });
  });
});

describe('which views hold something each role may read', () => {
  it('offers the managers every view, empty or not', async () => {
    for (const who of ['layla', 'hana'] as const) {
      const { views } = await api(who).registerPages.reach.query({ projectId: P });
      expect(Object.values(views).every(Boolean), who).toBe(true);
    }
  });

  it('offers a team member the views with an entry they own or are named in, the whole matrix and never the stakeholder register', async () => {
    const { views } = await api('yousef').registerPages.reach.query({ projectId: P });
    // Yousef owns the hosting risk and the interface dependency, is named in the lesson and the stand-up, and holds R on the design document.
    expect(views).toEqual({
      deliverables: true,
      benefits: false,
      risks: true,
      raid: true,
      issues: false,
      assumptions: false,
      dependencies: true,
      register: false,
      communication: true,
      lessons: true,
      responsibilities: true,
    });
  });

  it('offers the sponsor every view with a confirmed entry, the stakeholder register through the shared view', async () => {
    const { views } = await api('omar').registerPages.reach.query({ projectId: P });
    expect(views.register).toBe(true);
    expect(views.risks && views.raid && views.issues && views.assumptions && views.dependencies && views.lessons && views.benefits).toBe(true);
    expect(views.communication && views.responsibilities && views.deliverables).toBe(true);
  });

  it('offers clients, vendors, observers and leaders without a project role nothing', async () => {
    for (const who of NO_READERS) {
      const { views } = await api(who).registerPages.reach.query({ projectId: P });
      expect(Object.values(views).some(Boolean), who).toBe(false);
    }
  });
});

/** One deliverable and two acceptance criteria as the demo's contract gives them: one names a deliverable by a name none of them has, the other names none. */
async function contractScope(): Promise<[string, string, string]> {
  const add = async (kind: string, fields: object) =>
    (
      await owner.query<{ id: string }>(
        `insert into contract_item (id, org_id, project_id, kind, fields, origin, review_status, reviewed_at) values (app.uuidv7(), $1, $2, $3, $4, 'manual', 'confirmed', now()) returning id`,
        [DEMO.org, P, kind, JSON.stringify(fields)],
      )
    ).rows[0]!.id;
  return [
    await add('deliverable', { title: 'Training materials', description: null, dueDate: null, dueRule: null }),
    await add('acceptance_criterion', { deliverable: 'Portal release', criterion: 'Passes the acceptance tests agreed in the solution design document', measurable: true }),
    await add('acceptance_criterion', { deliverable: null, criterion: 'A deliverable is deemed accepted if the Client does not respond', measurable: true }),
  ];
}
const forget = (ids: readonly string[]) => owner.query('delete from contract_item where id = any($1)', [ids]);

describe('what only the managers read', () => {
  it('gives the managers the message dates, the clauses and the deliverables, and nobody else', async () => {
    const dates = await api('layla').registerPages.messageDates.query({ projectId: P });
    expect(dates.managed).toBe(true);
    expect(dates.today).toBe(TODAY);
    expect(Object.keys(dates.dates)).toHaveLength(4);
    // The breach notice says so itself, "within 24 hours of becoming aware of it", before a rule for it is confirmed.
    expect(Object.entries(dates.dates).filter(([, d]) => d.notice).map(([id]) => id)).toEqual([FIXTURE.message('breach')]);
    const deliverables = await api('hana').registerPages.deliverables.query({ projectId: P });
    expect(deliverables.managed).toBe(true);
    for (const who of ['yousef', 'omar', ...NO_READERS] as const) {
      expect((await api(who).registerPages.messageDates.query({ projectId: P })).managed, who).toBe(false);
      expect((await api(who).registerPages.deliverables.query({ projectId: P })).deliverables, who).toEqual([]);
      expect((await api(who).registerPages.clauses.query({ projectId: P })).clauses, who).toEqual({});
    }
  });

  it('lists the contract’s criteria that no deliverable carries, each with its clause, to the managers alone', async () => {
    const ids = await contractScope();
    const scope = await api('hana').registerPages.deliverables.query({ projectId: P });
    expect(scope.unattached.map((c) => c.factId).sort()).toEqual([ids[1], ids[2]].sort());
    expect(scope.unattached.map((c) => c.criterion)).toContain('Passes the acceptance tests agreed in the solution design document');
    // The deliverable has no criterion of its own and no task, so nothing is known of its delivery.
    expect(scope.deliverables.find((d) => d.factId === ids[0])).toMatchObject({ hasCriteria: false, taskId: null, deliveredOn: null });
    for (const who of ['yousef', 'omar', ...NO_READERS] as const) expect((await api(who).registerPages.deliverables.query({ projectId: P })).unattached, who).toEqual([]);
    // Naming the deliverable ties it, so only the general one is left.
    await owner.query(`update contract_item set fields = fields || '{"deliverable": "The training materials"}'::jsonb where id = $1`, [ids[1]]);
    const tied = await api('layla').registerPages.deliverables.query({ projectId: P });
    expect(tied.unattached.map((c) => c.factId)).toEqual([ids[2]]);
    expect(tied.deliverables.find((d) => d.factId === ids[0])!.hasCriteria).toBe(true);
    await forget(ids);
  });

  it('offers a deliverable the milestone of its name until a person links it to one', async () => {
    const ids = await contractScope();
    const mine = async () => (await api('layla').registerPages.deliverables.query({ projectId: P })).deliverables.find((d) => d.factId === ids[0])!;
    expect(await mine()).toMatchObject({ taskId: null, suggested: null });
    await owner.query(`update contract_item set fields = fields || '{"title": "Solution design document"}'::jsonb where id = $1`, [ids[0]]);
    expect(await mine()).toMatchObject({ taskId: null, suggested: { taskId: planId('m2'), name: 'Solution design accepted', due: '2027-03-07', or: null } });
    // The contract gives the testing release two dates, and it is offered with both.
    await owner.query(`update contract_item set fields = fields || '{"title": "Release for user acceptance testing"}'::jsonb where id = $1`, [ids[0]]);
    expect(await mine()).toMatchObject({ suggested: { name: 'Release for user acceptance testing', due: '2027-06-15', or: '2027-06-22' } });
    await forget(ids);
  });

  it('counts a deliverable as handed over with the task whose end its own date is, until a person links it to another', async () => {
    const ids = await contractScope();
    const mine = async () => (await api('layla').registerPages.deliverables.query({ projectId: P })).deliverables.find((d) => d.factId === ids[0])!;
    const { key, label } = await mine();
    const rule = (
      await owner.query<{ id: string }>(
        `insert into due_rule (id, org_id, project_id, mode, label, owed_by, source, fact_fact_id, fact_fact_key, fact_fact_hash, fact_fact_label,
           anchor, anchor_task_id, offset_n, offset_unit, offset_direction, confirmed_by, confirmed_on)
         values (app.uuidv7(), $1, $2, 'once', $5, 'supplier', 'fact', $3, $4, repeat('a', 64), $5, 'task_finish', $6, 0, 'calendar_days', 'after', $7, $8) returning id`,
        [DEMO.org, P, ids[0], key, label, planId('m3'), DEMO.users.layla.id, TODAY],
      )
    ).rows[0]!.id;
    expect(await mine()).toMatchObject({ taskId: planId('m3') });
    // It has one, so none is made for it.
    await expect(api('layla').registers.milestoneFor.mutate({ projectId: P, factId: ids[0] })).rejects.toThrow('changedElsewhere');
    await api('layla').registers.link.mutate({ projectId: P, from: { type: 'deliverable', factId: ids[0] }, to: { type: 'plan_task', id: planId('m2') }, relation: 'related' });
    expect(await mine()).toMatchObject({ taskId: planId('m2') });
    // Due some days after a task, it has a day of its own, and that task's delivery says nothing of it.
    await owner.query('delete from record_link where from_fact_key = $1', [key]);
    await owner.query('update due_rule set offset_n = 5 where id = $1', [rule]);
    expect(await mine()).toMatchObject({ taskId: null, deliveredOn: null });
    await owner.query('delete from due_rule where id = $1', [rule]);
    await forget(ids);
  });

  it('names both ends of each link the reader may read', async () => {
    const layla = (await api('layla').registerPages.links.query({ projectId: P })).links;
    const hosting = layla.find((l) => l.from.id === FIXTURE.risk('hosting'))!;
    expect(hosting.relation).toBe('threatens');
    expect(hosting.from.label).toBe(TITLES.hosting);
    expect(hosting.to.type).toBe('plan_task');
    expect(hosting.to.label).toBeTruthy();
    // Yousef reads the hosting risk he owns, not the Annex A risk, so its link is not his.
    const yousef = (await api('yousef').registerPages.links.query({ projectId: P })).links;
    expect(yousef.map((l) => l.from.id)).toEqual([FIXTURE.risk('hosting')]);
    for (const who of NO_READERS) expect((await api(who).registerPages.links.query({ projectId: P })).links, who).toEqual([]);
  });
});

describe('exporting the registers', () => {
  const link = (who: Who, register: (typeof REGISTER_EXPORTS)[number], format: 'xlsx' | 'docx' | 'pdf', language: 'en' | 'ar', externalOnly = false) =>
    api(who).registerPages.exportLink.mutate({ projectId: P, register, format, language, externalOnly });

  it('writes every register to Excel in both languages, with a frozen header, dates as dates, sources and a key', async () => {
    for (const register of REGISTER_EXPORTS) {
      for (const language of ['en', 'ar'] as const) {
        const res = await download((await link('layla', register, 'xlsx', language)).url);
        expect(res.status, `${register} ${language}`).toBe(200);
        expect(res.headers.get('cache-control')).toBe('private, no-store');
        const name = messages(language).registerPages.names[register];
        expect(decodeURIComponent(res.headers.get('content-disposition')!.split("UTF-8''")[1]!)).toBe(`QPP ${name} ${TODAY} ${language.toUpperCase()}.xlsx`);
        const read = readXlsx(new Uint8Array(await res.arrayBuffer()));
        if (!read.ok) throw new Error(read.reason);
        expect(read.sheets.length, register).toBeGreaterThanOrEqual(3);
        expect(read.sheets.at(-1)!.rows[0]![0]!.value).toBe(name);
      }
    }
    const risks = readXlsx(new Uint8Array(await (await download((await link('layla', 'risks', 'xlsx', 'en')).url)).arrayBuffer()));
    if (!risks.ok) throw new Error(risks.reason);
    const rows = risks.sheets[0]!.rows.map((r) => r.map((c) => c.value));
    const c = messages('en').registerPages.columns;
    expect(rows[0]!.slice(0, 2)).toEqual([c.number, c.risk]);
    expect(rows.slice(1).map((r) => r[0])).toEqual(['R1', 'R2', 'R3', 'R4', 'R5']);
    const hosting = rows.find((r) => r[1] === TITLES.hosting)!;
    expect(hosting.slice(4, 7)).toEqual(['Possible', 'Major', 'Yousef Karim']);
    expect(hosting[9]).toEqual({ date: '2027-03-15' });
    // The set-aside duplicate and the draft never travel.
    expect(rows.some((r) => String(r[1]).includes('(again)'))).toBe(false);
  }, 120_000);

  it('names a clause of an annex with its annex, which a reader can open, and a clause of the contract by its number', async () => {
    const hosting = (await api('layla').registers.entries.query({ projectId: P, view: 'risks' })).entries.find((e) => e.title === TITLES.hosting)!;
    const cited = [randomUUID(), randomUUID()];
    try {
      for (const [i, clause] of ['4.1', 'B.5'].entries())
        await owner.query(
          `insert into citation (id, org_id, project_id, subject_type, subject_id, passage_id, quote, start_offset, end_offset)
           select $1, p.org_id, $2, 'register_entry', $3, p.id, left(p.text, 8), 0, 8 from passage p join source_document d on d.id = p.document_id where d.project_id = $2 and p.clause_ref = $4`,
          [cited[i], P, hosting.id, clause],
        );
      expect((await api('layla').registerPages.clauses.query({ projectId: P })).clauses[hosting.id]).toEqual(expect.arrayContaining(['4.1', 'Annex B, B.5']));
      for (const [language, contract, annex] of [['en', 'Clause 4.1', 'Annex B, B.5'], ['ar', 'البند 4.1', 'الملحق ب، B.5']] as const) {
        const read = readXlsx(new Uint8Array(await (await download((await link('layla', 'risks', 'xlsx', language)).url)).arrayBuffer()));
        if (!read.ok) throw new Error(read.reason);
        const [header, ...rows] = read.sheets[0]!.rows.map((r) => r.map((c) => c.value));
        const sources = rows.find((r) => r[1] === TITLES.hosting)![header!.indexOf(messages(language).registerPages.columns.sources)];
        for (const where of [contract, annex]) expect(String(sources).replace(/[\u2068\u2069]/g, '')).toContain(where);
      }
    } finally {
      await owner.query('delete from citation where id = any($1)', [cited]);
    }
  });

  it('opens on the sentence its page opens on', async () => {
    const ids = await contractScope();
    const scope = await api('layla').registerPages.deliverables.query({ projectId: P });
    const { letters } = await api('layla').matrix.letters.query({ projectId: P });
    const { checks } = await api('layla').quality.checks.query({ projectId: P });
    const accountable = new Set(letters.filter((x) => x.letter === 'A').map((x) => x.subjectKey));
    const checked = new Set(checks.map((c) => c.subjectKey));
    for (const language of ['en', 'ar'] as const) {
      const w = { m: messages(language), locale: language };
      const log = async (kind: 'issue' | 'dependency') => {
        const view = kind === 'issue' ? 'issues' : 'dependencies';
        const { entries } = await api('layla').registers.entries.query({ projectId: P, view });
        return logSentence(w, view, logCounts(entries, kind, TODAY));
      };
      const pages: [(typeof REGISTER_EXPORTS)[number], string][] = [
        ['issues', await log('issue')],
        ['dependencies', await log('dependency')],
        ['responsibilities', matrixSentence(w, { deliverables: scope.deliverables.length, gaps: scope.deliverables.filter((d) => !accountable.has(d.key)).length, started: letters.length > 0 })],
        [
          'quality',
          deliverablesSentence(w, {
            total: scope.deliverables.length,
            accepted: scope.deliverables.filter((d) => d.acceptedOn).length,
            noCriteria: scope.deliverables.filter((d) => !d.hasCriteria && !checked.has(d.key)).length,
            unlinked: scope.deliverables.filter((d) => d.taskId === null).length,
            unattached: { count: scope.unattached.length, clauses: [] },
          }),
        ],
      ];
      for (const [register, sentence] of pages) {
        const read = readXlsx(new Uint8Array(await (await download((await link('layla', register, 'xlsx', language)).url)).arrayBuffer()));
        if (!read.ok) throw new Error(read.reason);
        expect(read.sheets.at(-1)!.rows.map((r) => r[0]?.value), `${register} ${language}`).toContain(sentence);
      }
    }
    await forget(ids);
  }, 60_000);

  it('holds the 5 by 5 risk map in Word and PDF, in English and Arabic, and each file opens', async () => {
    for (const language of ['en', 'ar'] as const) {
      const m = messages(language);
      const docx = await download((await link('layla', 'risks', 'docx', language)).url);
      expect(docx.status).toBe(200);
      const bytes = new Uint8Array(await docx.arrayBuffer());
      const files = unzipSync(bytes);
      const xml = strFromU8(files['word/document.xml']!);
      expect(xml).toContain('<w:drawing>');
      // A drawing with Arabic in it goes in as a picture alone, since some programs set its letters apart.
      expect(Object.keys(files).some((f) => f.startsWith('word/media/') && f.endsWith('.svg'))).toBe(language === 'en');
      expect(Object.keys(files).some((f) => f.startsWith('word/media/') && f.endsWith('.png'))).toBe(true);
      const parsedDocx = await parseDocument(bytes);
      if (!parsedDocx.ok) throw new Error(parsedDocx.refused);
      expect(parsedDocx.text).toContain(m.registerPages.names.risks);
      expect(parsedDocx.text).toContain(TITLES.hosting);
      const pdf = await download((await link('layla', 'risks', 'pdf', language)).url);
      expect(pdf.status).toBe(200);
      const pdfBytes = new Uint8Array(await pdf.arrayBuffer());
      expect(Buffer.from(pdfBytes).toString('latin1')).toContain('IBMPlexSansArabic');
      const parsed = await parseDocument(pdfBytes);
      if (!parsed.ok) throw new Error(parsed.refused);
      const text = parsed.text.replace(/\s+/g, ' ');
      expect(text).toContain(m.registerPages.names.risks);
      // The map's own words are drawn in the PDF: its axes and the risk's scale words.
      expect(text).toContain(m.registerPages.fields.likelihood);
      expect(text).toContain(m.registerPages.likelihood.almost_certain);
    }
  }, 120_000);

  it('writes every other register to Word and PDF in both languages, and each opens', async () => {
    for (const register of REGISTER_EXPORTS.filter((r) => r !== 'risks')) {
      for (const language of ['en', 'ar'] as const) {
        for (const format of ['docx', 'pdf'] as const) {
          const res = await download((await link('hana', register, format, language)).url);
          expect(res.status, `${register} ${format} ${language}`).toBe(200);
          const parsed = await parseDocument(new Uint8Array(await res.arrayBuffer()));
          if (!parsed.ok) throw new Error(`${register} ${format} ${language}: ${parsed.refused}`);
          expect(parsed.text.replace(/\s+/g, ' '), `${register} ${format} ${language}`).toContain(messages(language).registerPages.names[register].replace(/\s+/g, ' ').slice(0, 12));
        }
      }
    }
  }, 300_000);

  it('lets the project manager export only the entries safe to share outside, and labels the file so', async () => {
    const res = await download((await link('layla', 'risks', 'xlsx', 'en', true)).url);
    const read = readXlsx(new Uint8Array(await res.arrayBuffer()));
    if (!read.ok) throw new Error(read.reason);
    expect(read.sheets[0]!.rows.slice(1).map((r) => r[1]!.value)).toEqual([TITLES.annexA]);
    expect(read.sheets.at(-1)!.rows.map((r) => r[0]!.value)).toContain('Safe to share outside');
    // The co-manager has no such choice, and the stakeholder register is never safe to share outside.
    await expect(link('hana', 'risks', 'xlsx', 'en', true)).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await expect(link('layla', 'stakeholders', 'xlsx', 'en', true)).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
  }, 60_000);

  it('writes only the entries someone chose, counts what the file holds, and says that it is not the whole register', async () => {
    const { entries } = await api('layla').registers.entries.query({ projectId: P, view: 'risks' });
    const [hosting, annexA] = [TITLES.hosting, TITLES.annexA].map((title) => entries.find((e) => e.title === title)!);
    const chosen = (who: Who, register: (typeof REGISTER_EXPORTS)[number], language: 'en' | 'ar', entryIds: string[], externalOnly = false) =>
      api(who).registerPages.exportLink.mutate({ projectId: P, register, format: 'xlsx', language, externalOnly, entryIds });
    const read = async (url: string) => {
      const file = readXlsx(new Uint8Array(await (await download(url)).arrayBuffer()));
      if (!file.ok) throw new Error(file.reason);
      return { titles: file.sheets[0]!.rows.slice(1).map((r) => r[1]!.value), lines: file.sheets.at(-1)!.rows.map((r) => r[0]!.value) };
    };
    const { url } = await chosen('hana', 'risks', 'en', [hosting!.id, annexA!.id]);
    const two = await read(url);
    expect(two.titles.sort()).toEqual([TITLES.annexA, TITLES.hosting].sort());
    expect(two.lines).toContain('2 entries chosen from this register, not all of it');
    expect(two.lines).toContain(risksSentence({ m: messages('en'), locale: 'en' }, { total: 2, attention: 2 }));
    expect((await read((await chosen('hana', 'risks', 'ar', [hosting!.id])).url)).lines).toContain('بند واحد مختار من هذا السجل، لا السجل كله');
    // Chosen and safe to share outside: both hold.
    expect((await read((await chosen('layla', 'risks', 'en', [hosting!.id, annexA!.id], true)).url)).titles).toEqual([TITLES.annexA]);
    // The list is signed with the rest of the link, so nobody adds to it.
    expect((await download(url.replace(annexA!.id, entries.find((e) => e.label === 'R4')!.id))).status).toBe(403);
    // Choosing an entry gives nobody one they may not read: a team member's file leaves it out, and those who read no register get no link.
    const theirs = (await api('yousef').registers.entries.query({ projectId: P, view: 'risks' })).entries.map((e) => e.title);
    expect(theirs.length).toBeLessThan(entries.length);
    expect((await read((await chosen('yousef', 'risks', 'en', entries.map((e) => e.id))).url)).titles.sort()).toEqual([...theirs].sort());
    for (const who of NO_READERS) await expect(chosen(who, 'risks', 'en', [hosting!.id]), who).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    // Only a register of entries has entries to choose from.
    await expect(chosen('layla', 'stakeholders', 'en', [hosting!.id])).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
  }, 60_000);

  it('offers only the entries safe to share outside for each register that can hold one, and refuses the choice for the registers whose rows are always internal', async () => {
    // On the fixture only the Annex A risk is safe to share outside: the risk register and the RAID log hold it, every other register nothing.
    const safe: Partial<Record<(typeof REGISTER_EXPORTS)[number], string[]>> = { risks: [TITLES.annexA], raid: [TITLES.annexA] };
    for (const register of REGISTER_EXPORTS) {
      if ((INTERNAL_ONLY_EXPORTS as readonly string[]).includes(register)) {
        await expect(link('layla', register, 'xlsx', 'en', true), register).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
        // A link signed for it all the same is refused when used.
        const forged = signLink(baseEnv.FILE_SIGNING_SECRET, registerExportPath(P, register), { f: 'xlsx', l: 'en', x: '1' }, { userId: DEMO.users.layla.id, orgId: DEMO.org });
        expect((await download(forged)).status, register).toBe(403);
        continue;
      }
      const read = readXlsx(new Uint8Array(await (await download((await link('layla', register, 'xlsx', 'en', true)).url)).arrayBuffer()));
      if (!read.ok) throw new Error(read.reason);
      const rows = read.sheets[0]!.rows.slice(1).map((r) => r.map((c) => c.value));
      const expected = safe[register] ?? [];
      expect(rows.length, register).toBe(expected.length);
      for (const title of expected) expect(rows.some((r) => r.includes(title)), register).toBe(true);
      expect(read.sheets.at(-1)!.rows.map((r) => r[0]!.value), register).toContain('Safe to share outside');
    }
  }, 120_000);

  it('gives each reader a file of what they may read: the managers’ stakeholder register is internal to them, the sponsor’s holds no assessment', async () => {
    const layla = readXlsx(new Uint8Array(await (await download((await link('layla', 'stakeholders', 'xlsx', 'en')).url)).arrayBuffer()));
    const omar = readXlsx(new Uint8Array(await (await download((await link('omar', 'stakeholders', 'xlsx', 'en')).url)).arrayBuffer()));
    if (!layla.ok || !omar.ok) throw new Error('unreadable');
    const c = messages('en').registerPages.columns;
    expect(layla.sheets[0]!.rows[0]!.map((x) => x.value)).toContain(c.attitude);
    expect(omar.sheets[0]!.rows[0]!.map((x) => x.value)).not.toContain(c.attitude);
    expect(layla.sheets.at(-1)!.rows.map((r) => r[0]!.value)).toContain('Internal: managers only');
    // Omar Saleh rated by a manager: his influence shows to the managers and never to the sponsor.
    // A spreadsheet keeps no empty cell, so an empty rating reads back as nothing at all.
    const ratings = (rows: { value: unknown }[][]) => {
      const row = rows.find((r) => r[0]!.value === 'Omar Saleh')!;
      return [row[3]?.value ?? null, row[4]?.value ?? null];
    };
    expect(ratings(layla.sheets[0]!.rows)).toEqual(['High', 'Medium']);
    expect(ratings(omar.sheets[0]!.rows)).toEqual([null, null]);
    // Yousef reads no stakeholder row, so he cannot export the register; his risks hold only the one he owns.
    await expect(link('yousef', 'stakeholders', 'xlsx', 'en')).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    const yousef = readXlsx(new Uint8Array(await (await download((await link('yousef', 'risks', 'xlsx', 'en')).url)).arrayBuffer()));
    if (!yousef.ok) throw new Error('unreadable');
    expect(yousef.sheets[0]!.rows.slice(1).map((r) => r[1]!.value)).toEqual([TITLES.hosting]);
  }, 60_000);

  it('leaves the reader’s own row in the managers’ file without a place or a word of how they stand, and says none of it anywhere else in the file', async () => {
    const hana = (await api('layla').stakeholders.list.query({ projectId: P })).rows.find((r) => r.person?.id === DEMO.people.hana)!;
    await api('layla').stakeholders.update.mutate({ id: hana.id, version: hana.version, ratings: { role: 'Plans the work', influence: 'high', interest: 'high', relationshipOwnerId: null } });
    await api('layla').stakeholders.assess.mutate({ stakeholderId: hana.id, attitude: 'opposed', engagementNow: 'low', engagementWanted: 'high', needs: 'More time for the plan.', approach: 'A walk after lunch.' });
    const { columns: c, stakeholders: s } = messages('en').registerPages;
    const file = async (who: Who, format: 'xlsx' | 'docx') => new Uint8Array(await (await download((await link(who, 'stakeholders', format, 'en')).url)).arrayBuffer());
    /** A row by its columns' heads, without those that are empty. */
    const row = async (who: Who, name: string) => {
      const read = readXlsx(await file(who, 'xlsx'));
      if (!read.ok) throw new Error(read.reason);
      const [head, ...rows] = read.sheets[0]!.rows.map((r) => r.map((x) => x.value));
      return Object.fromEntries(rows.find((r) => r[0] === name)!.map((value, i) => [head![i], value] as const).filter(([, value]) => value));
    };
    const told = [c.influence, c.interest, c.quarter, c.attitude, c.engagementNow, c.engagementWanted, c.needs, c.approach, c.assessed];
    const [hers, all] = [await row('hana', 'Hana Aziz'), await row('layla', 'Hana Aziz')];
    expect(Object.keys(all)).toEqual(expect.arrayContaining(told));
    expect(all).toMatchObject({ [c.quarter]: s.quarters.manage_closely, [c.needs]: 'More time for the plan.' });
    expect(hers).toEqual(Object.fromEntries(Object.entries(all).filter(([head]) => !told.includes(head as string))));
    expect(await row('hana', 'Salma Rahman')).toEqual(await row('layla', 'Salma Rahman'));
    // The Word file opens with a sentence of whom to manage closely, and the drawing under it is of the same people.
    const text = async (who: Who) => {
      const read = await parseDocument(await file(who, 'docx'));
      if (!read.ok) throw new Error(read.refused);
      return read.text.replace(/\s+/g, ' ');
    };
    const [word, whole] = [await text('hana'), await text('layla')];
    expect(whole).toMatch(/manage closely: [^.]*Hana Aziz/);
    expect(whole).toContain('More time for the plan.');
    expect(word).toMatch(/manage closely: Salma Rahman\./);
    expect(word).not.toContain('More time for the plan.');
  }, 60_000);

  it('refuses everyone who reads no register, and a link that was altered', async () => {
    for (const who of NO_READERS) {
      await expect(link(who, 'risks', 'xlsx', 'en'), who).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    }
    const { url } = await link('layla', 'risks', 'xlsx', 'en');
    expect((await download(url.replace('f=xlsx', 'f=pdf'))).status).toBe(403);
    expect((await download(url.replace('/risks/', '/raid/'))).status).toBe(403);
    // The budget's, the decision log's and the change log's exports share the address: a link of one of these is not theirs,
    // and a name no register has is not found.
    expect((await download(url.replace('/risks/', '/budget/'))).status).toBe(403);
    expect((await download(url.replace('/risks/', '/minutes/'))).status).toBe(404);
  });
});

describe('the next progress report, for the owner’s “Still likely”', () => {
  beforeAll(async () => {
    // The reading's obligation confirmed, a rule every two weeks from 25 February 2027, and the written progress report answering it.
    await owner.query("update contract_item set review_status = 'confirmed', reviewed_by = $2, reviewed_at = now() where id = $1", [READING.item, DEMO.users.layla.id]);
    const fact = (await owner.query('select app.fact_key(kind::text, fields) as key, app.fact_hash(kind::text, fields) as hash from contract_item where id = $1', [READING.item])).rows[0];
    await owner.query(
      `insert into due_rule (id, org_id, project_id, mode, label, owed_by, source, fact_fact_id, fact_fact_key, fact_fact_hash, fact_fact_label,
         every_n, every_unit, first_on, confirmed_by, confirmed_on)
       values (app.uuidv7(), $1, $2, 'repeats', 'Written progress report', 'supplier', 'fact', $3, $4, $5, 'Report progress', 2, 'weeks', '2027-02-25', $6, '2027-02-20')`,
      [DEMO.org, P, READING.item, fact.key, fact.hash, DEMO.users.layla.id],
    );
    await owner.query('update communication_item set obligation_fact_id = $2, obligation_fact_key = $3, obligation_fact_hash = $4, obligation_fact_label = $5 where id = $1', [
      FIXTURE.message('report'), READING.item, fact.key, fact.hash, 'Report progress',
    ]);
  });

  it('gives the managers, Yousef and the sponsor the date the managers’ calendar gives, and nobody else any', async () => {
    const managers = await api('layla').registerPages.messageDates.query({ projectId: P });
    expect(managers.nextReport).toBe('2027-03-11');
    for (const who of ['layla', 'hana', 'yousef', 'omar'] as const) {
      expect([who, (await api(who).registerPages.nextReport.query({ projectId: P })).on]).toEqual([who, managers.nextReport]);
    }
    for (const who of NO_READERS) expect([who, (await api(who).registerPages.nextReport.query({ projectId: P })).on]).toEqual([who, null]);
  });

  it('Yousef records “Still likely” on the hosting risk with that date, and its review date moves there', async () => {
    const yousef = api('yousef');
    const { on } = await yousef.registerPages.nextReport.query({ projectId: P });
    const before = await yousef.registers.entry.query({ entryId: FIXTURE.risk('hosting') });
    await yousef.registers.setStatus.mutate({ entryId: FIXTURE.risk('hosting'), version: before.entry.version, status: null, reviewed: true, reviewOn: on, note: null });
    const after = await yousef.registers.entry.query({ entryId: FIXTURE.risk('hosting') });
    expect(after.entry.reviewOn).toBe('2027-03-11');
    expect(after.entry.lastReviewedOn).toBe(TODAY);
  });
});
