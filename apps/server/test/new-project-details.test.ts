/**
 * A new project's details from its contract (docs/delivery-and-agile.md sections 4.2 and 4.5):
 * the contract the sheet's first step holds is read for its second, as it is, holding nothing; the
 * name, client, start and contract date come from the reading's own facts, each only where its words
 * or date are in a quote checked word for word, with the clause it is quoted from. Deputy answers from
 * the hand-written end-to-end fixtures (apps/e2e/fixtures/wadi-ghaim-reading.ts), so the real reading
 * and its checks run.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { renderDocuments, verifyItems } from '@almodeer/ai';
import { ORG_HEADER } from '../src/app';
import { detailsFrom } from '../src/newProject/readDetails';
import { baseEnv, signIn } from './helpers';
import { DEPUTY_OFF, deputyOn, startHarness, WADI_CONTRACT, type Harness } from './new-project-setup';

let h: Harness;
const cookies = new Map<string, string>();

beforeAll(async () => {
  h = await startHarness();
  for (const who of ['layla', 'salma', 'yousef', 'maha'] as const) cookies.set(who, await signIn(h.built.app, DEMO.users[who].email));
}, 120_000);

afterAll(async () => {
  await h?.close();
});

const read = (who: string, files: { bytes: Buffer; name: string; kind?: string }[] = [{ bytes: WADI_CONTRACT, name: 'wadi-ghaim-contract.docx' }]) => {
  const form = new FormData();
  for (const f of files) {
    form.append('file', new Blob([new Uint8Array(f.bytes)]), f.name);
    form.append('kind', f.kind ?? 'contract');
  }
  return h.built.app.fetch(
    new Request('http://localhost:8787/api/new-project/details', { method: 'POST', headers: { cookie: cookies.get(who)!, [ORG_HEADER]: DEMO.org, origin: baseEnv.APP_ORIGIN }, body: form }),
  );
};
const count = async () => (await h.owner.query('select (select count(*) from source_document)::int as docs, (select count(*) from contract_item)::int as facts, (select count(*) from project)::int as projects')).rows[0];

describe('reading the contract for a new project’s details (section 4.2)', () => {
  it('fills the name, client, start and contract date from the facts the reading quotes, each with its clause, and keeps nothing', async () => {
    const before = await count();
    const res = await read('layla');
    expect(res.status).toBe(200);
    type Clause = { clause: string | null; quote: string; text: string; document: string };
    const body = (await res.json()) as { details: Record<string, Clause & { value: string }>; ways: Clause[] };
    // Each comes with the whole clause that it is quoted from.
    for (const { quote, text } of [...Object.values(body.details), ...body.ways]) expect(text).toContain(quote);
    expect(Object.fromEntries(Object.entries(body.details).map(([key, { text: _whole, ...rest }]) => [key, rest]))).toEqual({
      name: { value: 'Wadi Ghaim refill app', clause: '1.1', quote: 'for the Wadi Ghaim refill app', document: 'wadi-ghaim-contract' },
      client: { value: 'Wadi Ghaim Pharmacies', clause: '1.1', quote: 'Wadi Ghaim Pharmacies ("the Customer")', document: 'wadi-ghaim-contract' },
      startsOn: { value: '2027-01-03', clause: '2.1', quote: 'The Agreement starts on 3 January 2027', document: 'wadi-ghaim-contract' },
      finishesOn: { value: '2027-07-29', clause: '3.4', quote: 'complete the rollout to every branch by 29 July 2027', document: 'wadi-ghaim-contract' },
    });
    // The clauses that speak of how the work runs, the one that says the most of it first.
    expect(body.ways.map(({ clause, quote }) => [clause, quote])).toEqual([['3.1', 'release'], ['3.2', 'release']]);
    // No file, document, fact or project is held: the contract is uploaded and read again once the project exists.
    expect(await count()).toEqual(before);
  });

  it('is refused to a guest and to a member the organisation does not let create projects, and says when Deputy is off', async () => {
    expect((await read('salma')).status).toBe(403);
    await h.owner.query("update organisation set project_creation = 'listed' where id = $1", [DEMO.org]);
    expect((await read('yousef')).status).toBe(403);
    expect((await read('maha')).status).toBe(200);
    await h.owner.query("update organisation set project_creation = 'members' where id = $1", [DEMO.org]);
    h.setAi(DEPUTY_OFF);
    expect((await read('layla')).status).toBe(409);
    h.setAi(deputyOn());
  });

  it('reads each file as the kind given with it, even when an empty file before it is left out', async () => {
    const seen: string[] = [];
    const inner = deputyOn();
    if (!inner.available) throw new Error('Deputy is on in these tests');
    h.setAi({ ...inner, provider: { name: inner.provider.name, model: inner.provider.model, complete: (request) => (seen.push(request.documents), inner.provider.complete(request)) } });
    try {
      const res = await read('layla', [
        { bytes: Buffer.alloc(0), name: 'empty.docx', kind: 'contract' },
        { bytes: WADI_CONTRACT, name: 'wadi-ghaim-annex.docx', kind: 'annex' },
      ]);
      expect(res.status).toBe(200);
      expect(seen[0]).toMatch(/^Document D1: "[^"]*" \(annex, /m);
    } finally {
      h.setAi(deputyOn());
    }
  });

  it('fills nothing the reading does not hold word for word: a name or date missing from its quotes stays empty', async () => {
    const res = await read('layla');
    expect(res.status).toBe(200);
    const documents = [
      {
        id: 'd1',
        title: 'Agreement',
        kind: 'contract' as const,
        language: 'en' as const,
        passages: [
          { id: 'p1', clauseRef: '1.1', heading: null, pageStart: 1, text: 'This Agreement is made between Sarab Systems and Wadi Ghaim Pharmacies for the refill app.' },
          { id: 'p2', clauseRef: '2.1', heading: null, pageStart: 1, text: 'The Agreement starts on signature.' },
        ],
      },
    ];
    const rendered = renderDocuments(documents);
    const { items } = verifyItems(
      [
        // The name the model gives is not in its quote; the start date is not either: both stay empty.
        { kind: 'agreement', fields: { subject: 'Wadi Ghaim refill app', startDate: '2027-01-03', startRule: null, finishDate: null, finishRule: null }, citations: [{ passage: 'P1', quote: 'for the refill app' }, { passage: 'P2', quote: 'The Agreement starts on signature' }] },
        { kind: 'party', fields: { name: 'Wadi Ghaim Pharmacies', side: 'client' }, citations: [{ passage: 'P1', quote: 'between Sarab Systems and Wadi Ghaim Pharmacies' }] },
      ],
      rendered,
    );
    expect(items.find((i) => i.kind === 'agreement')?.needsConfirmation).toBe('date_not_in_quote');
    expect(detailsFrom(items, rendered, new Map([['d1', 'Agreement']]))).toEqual({
      name: null,
      client: { value: 'Wadi Ghaim Pharmacies', clause: '1.1', quote: 'between Sarab Systems and Wadi Ghaim Pharmacies', text: documents[0]!.passages[0]!.text, document: 'Agreement' },
      startsOn: null,
      finishesOn: null,
    });
  });

  it('keeps the reading after creation as any reading is: the parties and the agreement are facts to review like the rest', async () => {
    const created = await h.api('layla').newProject.create.mutate({
      name: 'Wadi Ghaim refill app',
      code: 'WGR',
      client: 'Wadi Ghaim Pharmacies',
      ourParty: null,
      startsOn: '2027-01-03',
      finishesOn: '2027-07-29',
      template: 'mixed',
      approach: 'later',
      managerId: null,
      clientPart: 'our_side',
      people: [],
      language: 'en',
    });
    expect((await h.upload('layla', created.projectId, WADI_CONTRACT, 'wadi-ghaim-contract.docx', { read: true })).status).toBe(201);
    await h.built.worker.drain();
    const items = await h.api('layla').reading.items.query({ projectId: created.projectId });
    expect(items.filter((i) => i.kind === 'party').map((i) => [i.fields, i.reviewStatus])).toEqual([
      [{ name: 'Sarab Systems', side: 'supplier' }, 'proposed'],
      [{ name: 'Wadi Ghaim Pharmacies', side: 'client' }, 'proposed'],
    ]);
    expect(items.filter((i) => i.kind === 'agreement').map((i) => i.fields)).toEqual([{ subject: 'Wadi Ghaim refill app', startDate: '2027-01-03', startRule: null, finishDate: '2027-07-29', finishRule: null }]);
  });
});
