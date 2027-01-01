/**
 * Project memory through the command palette, and the four plans drawn from the registers, on the
 * server (docs/spaces-and-registers.md sections 11 and 13, journeys R8 and R9), over the HAND-WRITTEN
 * register fixture of the database tests; and the fact keys migration 0023 computes in SQL, which must
 * be the server's own.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { factHash, itemKey } from '@almodeer/ai';
import { createPool, DEMO } from '@almodeer/db';
import { parseDocument } from '@almodeer/documents';
import type { AnyItem } from '@almodeer/domain';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { FIXTURE, OBSERVER, TITLES, addObserver, insertRegisterFixture } from '../../../packages/db/test/registers-fixture';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import type { SearchHit } from '../src/routers/search';
import { baseEnv, client as clientFor, code, message, signIn } from './helpers';

const TODAY = '2027-03-10';
const P = DEMO.project;
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;

const WHO = ['layla', 'hana', 'yousef', 'omar', 'salma', 'rami', 'faris', 'observer'] as const;
type Who = (typeof WHO)[number];
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who]);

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

const find = async (who: Who, query: string) => (await api(who).search.find.query({ projectId: P, query, browse: [] })).hits;
const of = <K extends SearchHit['kind']>(hits: SearchHit[], kind: K) => hits.filter((h): h is Extract<SearchHit, { kind: K }> => h.kind === kind);

describe('project memory in the command palette', () => {
  it('"Annex" finds the risk for Layla, with a snippet around the word; Yousef, who neither owns it nor is named in it, does not', async () => {
    const layla = await find('layla', 'Annex');
    expect(of(layla, 'risk').map((r) => r.risk)).toContain(TITLES.annexA);
    expect(of(layla, 'passage').length).toBeGreaterThan(0);
    expect(of(await find('yousef', 'Annex'), 'risk').map((r) => r.risk)).not.toContain(TITLES.annexA);
    // The other kinds of memory each come as their own group.
    expect(of(await find('layla', 'trainers'), 'request')).toEqual([expect.objectContaining({ label: 'CR-1' })]);
    expect(of(await find('layla', 'hosting approval'), 'decision').map((d) => [d.question, d.decisionKind])).toEqual([['Who asks Qamar for the hosting approval?', 'general']]);
    expect(of(await find('layla', 'workshop'), 'entry')).toEqual([expect.objectContaining({ entryKind: 'lesson', label: 'L1', draft: false })]);
  });

  it('shows an entry in its own words, never the keys and dates it is kept with', async () => {
    const found = of(await find('layla', 'hosting'), 'entry').concat(of(await find('layla', 'interface'), 'entry'));
    const dependencies = found.filter((h) => h.entryKind === 'dependency');
    expect(dependencies.length).toBeGreaterThan(0);
    for (const h of found) expect(`${h.title} ${h.snippet}`).not.toMatch(/we_wait|they_wait|\d{4}-\d{2}-\d{2}/);
    // Found by one of its fields, it says which.
    const [lesson] = of(await find('layla', 'workshop'), 'entry');
    expect(lesson).toMatchObject({ field: expect.stringMatching(/^(whatHappened|learned|nextTime)$/), snippet: expect.stringMatching(/workshop/i) });
  });

  it('each role finds only what it may read', async () => {
    // Yousef finds the lesson they are named in, no change request, and no stakeholder.
    expect(of(await find('yousef', 'workshop'), 'entry')).toHaveLength(1);
    expect(of(await find('yousef', 'trainers'), 'request')).toEqual([]);
    expect(of(await find('yousef', 'Salma'), 'stakeholder')).toEqual([]);
    // The sponsor finds stakeholders through the shared view, and the decision that involves them.
    expect(of(await find('omar', 'Salma'), 'stakeholder')).toEqual([expect.objectContaining({ name: 'Salma Rahman', party: 'Qamar Health Cluster' })]);
    expect(of(await find('omar', 'hosting approval'), 'decision')).toHaveLength(1);
    // Client and vendor representatives, the observer and the owner without a project role find no register row or decision.
    for (const who of ['salma', 'rami', 'observer', 'faris'] as const) {
      for (const words of ['Annex', 'hosting', 'Salma', 'workshop']) {
        const hits = await find(who, words);
        expect([who, words, hits.filter((h) => ['risk', 'entry', 'decision', 'stakeholder', 'request', 'issue'].includes(h.kind))]).toEqual([who, words, []]);
      }
    }
  });
});

describe('the four plans drawn from the registers', () => {
  const plan = (who: Who, kind: 'risks' | 'stakeholders' | 'responsibilities' | 'communication', versionId?: string) =>
    api(who).plans.get.query({ projectId: P, kind, versionId, language: 'en' });

  it('opening the risk register composes its draft from the confirmed risks, each row keeping its entry’s id', async () => {
    const risks = await plan('layla', 'risks');
    expect(risks.fromRegister).toBe(true);
    expect(risks.version).toMatchObject({ status: 'draft', composed: true });
    const rows = risks.version!.content.sections.register!.block === 'table' ? risks.version!.content.sections.register!.rows : [];
    expect(rows.map((r) => r.id)).toEqual(['testing', 'annex', 'hosting', 'integration', 'penalty'].map((k) => FIXTURE.risk(k)));
    // A draft entry and the risk set aside are not in it.
    expect(rows.map((r) => r.cells.risk)).not.toContain(`${TITLES.hosting} (again)`);
    // Opening it again changes nothing.
    expect((await plan('layla', 'risks')).version!.rowVersion).toBe(risks.version!.rowVersion);
  });

  it('is approved as now, keeps a frozen copy while the register moves on, and says what changed since', async () => {
    let risks = await plan('layla', 'risks');
    await api('layla').plans.approve.mutate({ versionId: risks.version!.id, rowVersion: risks.version!.rowVersion, withoutReview: true });
    risks = await plan('layla', 'risks');
    expect(risks.version).toMatchObject({ status: 'approved', composed: true });
    expect(risks.changed).toEqual([]);
    const approvedId = risks.version!.id;

    // Layla edits a risk in the register: a new composed draft, and the frozen copy as it was.
    const annex = (await api('layla').registers.entries.query({ projectId: P, view: 'risks' })).entries.find((e) => e.id === FIXTURE.risk('annex'))!;
    await api('layla').registers.correct.mutate({
      entryId: annex.id,
      version: annex.version,
      entry: { title: 'Scope disputes while Annex A is missing.', description: null, ownerPersonId: annex.owner!.id, namedPersonIds: [], reviewOn: annex.reviewOn, sharing: annex.sharing },
      fields: annex.fields,
      status: 'open',
      closedOn: null,
    });
    const frozen = await plan('layla', 'risks', approvedId);
    const frozenRows = frozen.version!.content.sections.register!.block === 'table' ? frozen.version!.content.sections.register!.rows : [];
    expect(frozenRows.find((r) => r.id === annex.id)!.cells.risk).toBe(TITLES.annexA);
    expect(frozen.changed).toEqual([{ kind: 'changed', id: annex.id, label: 'Scope disputes while Annex A is missing.' }]);
    const list = await api('layla').plans.list.query({ projectId: P });
    expect(list.visible && list.plans.find((p) => p.kind === 'risks')).toMatchObject({ status: 'changes', fromRegister: true });

    // The draft composed since says the same of itself: what approving it changes in the frozen copy.
    const next = await plan('layla', 'risks');
    expect(next.version).toMatchObject({ status: 'draft', composed: true });
    expect(next.changed).toEqual([{ kind: 'changed', id: annex.id, label: 'Scope disputes while Annex A is missing.' }]);

    // They are edited in the register only: never here, and never drafted by Deputy.
    const draft = next.version!;
    await expect(api('layla').plans.editSection.mutate({ versionId: draft.id, rowVersion: draft.rowVersion, section: 'register', value: draft.content.sections.register })).rejects.toSatisfy(
      (e) => message(e) === 'fromRegisters',
    );
  });

  it('the stakeholder register’s copy holds no assessment and no rating of anyone on our side, and the sponsor reads it once approved', async () => {
    const s = await plan('layla', 'stakeholders');
    const rows = s.version!.content.sections.register!.block === 'table' ? s.version!.content.sections.register!.rows : [];
    expect(rows.find((r) => r.cells.name === 'Omar Saleh')!.cells.influence).toBe('');
    expect(rows.find((r) => r.cells.name === 'Salma Rahman')!.cells).toMatchObject({ influence: 'high', needs: '', engagement: '' });
    expect(JSON.stringify(s.version!.content)).not.toContain('A short call before each review.');
    // The second opinion's engagement check reads the assessments: only the rows assessed with a way to engage pass, and it says nothing of the co-manager, who would read there whether something was written of her.
    await api('layla').plans.challenge.mutate({ versionId: s.version!.id });
    const points = (await plan('layla', 'stakeholders')).points.filter((p) => p.code === 'stakeholder_without_engagement');
    expect(points.some((p) => p.entryId === FIXTURE.stakeholder('salma'))).toBe(false);
    expect(rows.map((r) => r.id).filter((id) => !points.some((p) => p.entryId === id)).sort()).toEqual([FIXTURE.stakeholder('hana'), FIXTURE.stakeholder('salma')].sort());
    await api('layla').plans.respondAll.mutate({ challengeIds: points.map((p) => p.id), response: 'dismissed', reason: 'Assessed with the managers before approval.' });
    const v = (await plan('layla', 'stakeholders')).version!;
    await api('layla').plans.approve.mutate({ versionId: v.id, rowVersion: v.rowVersion });
    const forOmar = await plan('omar', 'stakeholders');
    expect(forOmar.version).toMatchObject({ status: 'approved', composed: true });
    expect(JSON.stringify(forOmar.version!.content)).not.toContain('A short call before each review.');
  });

  it('a version approved before the registers, which says what each needs and how to engage them, leaves that out for the co-manager on her own line', async () => {
    const line = (id: string, name: string) => ({ id, cells: { name, organisation: 'Sarab Systems', role: 'On the project', needs: `What ${name} needs.`, influence: 'high', engagement: `How to win ${name} over.` }, origin: 'deputy', refs: [], why: `${name} decides.`, check: null });
    const doc = (await owner.query("select id from plan_document where project_id = $1 and kind = 'stakeholders'", [P])).rows[0].id;
    const content = {
      ...(await plan('layla', 'stakeholders')).version!.content,
      sections: { register: { block: 'table', rows: [line(DEMO.people.hana, 'Hana Aziz'), line('01a2309f-0000-7000-8000-000000200011', 'Hana Aziz'), line(DEMO.people.salma, 'Salma Rahman')] } },
    };
    const old = '01a2309f-0000-7000-8000-000000200010';
    await owner.query(
      `insert into plan_version (id, org_id, project_id, document_id, number, content, summary, status, composed, created_by, approved_by, approved_at, approved_on)
       select $1, org_id, project_id, document_id, 99, $2, summary, 'superseded', false, created_by, approved_by, approved_at, approved_on from plan_version where document_id = $3 and status = 'approved' limit 1`,
      [old, content, doc],
    );
    const read = async (who: Who) => {
      const { register } = (await plan(who, 'stakeholders', old)).version!.content.sections;
      return register!.block === 'table' ? register!.rows.map((r) => [r.cells.name, r.cells.needs, r.cells.influence, r.cells.engagement, r.why]) : [];
    };
    const all = (name: string) => [name, `What ${name} needs.`, 'high', `How to win ${name} over.`, `${name} decides.`];
    expect(await read('layla')).toEqual([all('Hana Aziz'), all('Hana Aziz'), all('Salma Rahman')]);
    expect(await read('hana')).toEqual([['Hana Aziz', '', '', '', null], ['Hana Aziz', '', '', '', null], all('Salma Rahman')]);
    const { url } = await api('hana').plans.export.mutate({ versionId: old, format: 'docx', language: 'en' });
    const file = await parseDocument(new Uint8Array(await (await built.app.fetch(new Request(`http://localhost:8787${url}`))).arrayBuffer()));
    if (!file.ok) throw new Error(file.refused);
    expect(file.text).toContain('How to win Salma Rahman over.');
    expect(file.text).not.toContain('How to win Hana Aziz over.');
  });

  it('Yousef reads every approved version of the matrix and no version of the risk register', async () => {
    const m = await plan('layla', 'responsibilities');
    await api('layla').plans.approve.mutate({ versionId: m.version!.id, rowVersion: m.version!.rowVersion, withoutReview: true });
    expect((await plan('yousef', 'responsibilities')).version).toMatchObject({ status: 'approved', composed: true });
    expect((await plan('yousef', 'risks')).version).toBeNull();
    await expect(plan('salma', 'risks')).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
  });
});

describe('fact keys in SQL', () => {
  it('are the server’s own, so the carry-over and readiness name a deliverable as the server does', async () => {
    const items: AnyItem[] = [
      { kind: 'deliverable', fields: { title: 'Solution design document', description: null, dueDate: null, dueRule: '45 days after the Start Date' } },
      { kind: 'deliverable', fields: { title: 'وثيقة  تصميم الحل', description: 'تُسلَّم “كاملة” — مع الملاحق', dueDate: '2027-02-14', dueRule: null } },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'notice', description: 'Notify the Client\tof any breach', dueRule: 'Within 24 hours', recurrence: null, noticeDays: 1 } },
    ];
    for (const item of items) {
      const row = (await owner.query('select app.fact_key($1, $2) as key, app.fact_hash($1, $2) as hash', [item.kind, item.fields])).rows[0];
      expect(row).toEqual({ key: itemKey(item), hash: factHash(item) });
    }
  });
});
