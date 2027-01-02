/**
 * The closure pack on Qamar lab results app as its fixture plays it (docs/closure-and-portfolio.md gate items
 * 1 to 9, sections 4.1 to 4.8), with the day pinned to Wednesday 10 March 2027: the card for the managers
 * alone, Pack 1 prepared for Qamar Health Cluster with what it already had ticked, its document composed from
 * records with no quote from the contract, the go-live photo picked and flagged, Deputy's hand-written letter
 * (kept 1, dropped 2) and code's own with Deputy off, a hand edit, approval binding the files, the exports and
 * the package, marking it sent with the team refused, Salma reading it and downloading the photo through it,
 * and her acceptance meeting closing's handover.
 */
import { createHash } from 'node:crypto';
import { readdir, readFile, utimes } from 'node:fs/promises';
import path from 'node:path';
import { unzipSync } from 'fflate';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { readXlsx } from '@almodeer/documents';
import { ClosurePackContent } from '@almodeer/domain';
import { env } from '../../../packages/db/scripts/env';
import { TEST_DB } from '../../../packages/db/test/harness';
import { layoutPack, packExportDoc, packSheet } from '../src/closure/layout';
import { LocalEncryptedStore } from '../src/files';
import { code, message, whileReading } from './helpers';
import { playedQamarLab, type PlayedQlr } from './qamar-lab-setup';

let p: PlayedQlr;
let pack = '';
beforeAll(async () => {
  p = await playedQamarLab();
}, 240_000);
afterAll(async () => p?.close());

const fetchPath = (path: string) => p.built.app.fetch(new Request(`http://localhost:8787${path}`));
const get = (who: Parameters<PlayedQlr['api']>[0] = 'hana') => p.api(who).closurePack.get.query({ projectId: p.qlr.project, id: pack });
const managerView = async () => {
  const v = await get();
  if (v.view !== 'manager') throw new Error('Hana manages QLR');
  return v;
};
/** The pack's own file, as a manager or whoever it was sent to takes it along. */
const taken = async (who: 'hana' | 'salma', format: 'pdf' | 'docx' = 'pdf') => {
  const address = async () => {
    if (who === 'hana') {
      const link = await p.api('hana').closurePack.exportLink.mutate({ id: pack, format, language: 'en' });
      return link.ok ? link.url : '';
    }
    const v = await get('salma');
    return v.view === 'shared' ? v.files.find((f) => f.language === 'en')!.url : '';
  };
  const res = await fetchPath(await address());
  expect(res.status).toBe(200);
  return Buffer.from(await res.arrayBuffer());
};
const lines = (v: Awaited<ReturnType<typeof managerView>>, key: string, language = 'en') => v.documents.find((d) => d.language === language)!.sections.find((s) => s.key === key)!;

describe('the closure card and what goes in (gate items 1 and 2)', () => {
  it('offers the card to the managers alone, and refuses preparing to everyone else', async () => {
    const card = await p.api('hana').closurePack.card.query({ projectId: p.qlr.project });
    expect(card).toMatchObject({ visible: true, parties: [{ name: 'Qamar Health Cluster' }], packs: [], canPrepare: true });
    for (const who of ['yousef', 'omar', 'salma', 'noura'] as const) {
      expect([who, await p.api(who).closurePack.card.query({ projectId: p.qlr.project })]).toEqual([who, { visible: false }]);
      const refused = await p.api(who).closurePack.prepare.mutate({ projectId: p.qlr.project, partyId: p.qlr.partyClient }).catch((e: unknown) => e);
      expect([who, code(refused)]).toEqual([who, 'FORBIDDEN']);
    }
  });

  it('prepares Pack 1 with the 8 items Qamar already had ticked, offers the rest unticked, and asks to keep the task files first', async () => {
    pack = (await p.api('hana').closurePack.prepare.mutate({ projectId: p.qlr.project, partyId: p.qlr.partyClient })).id;
    const offers = await p.api('hana').closurePack.offers.query({ id: pack });
    const label = (o: (typeof offers.offers)[number]) => `${o.itemType}:${o.title ?? o.subKind}`;
    expect(offers.offers.filter((o) => o.picked).map(label).sort()).toEqual(
      [
        'file:Acceptance certificate', 'file:CR-1 signed', 'file:User guide',
        // Payment request 1 is titled by its event, Payment request 2 by the delivery it claims for.
        'outgoing:Change request 1', 'outgoing:Change request 2', 'outgoing:Milestone and closure report: Go-live', 'outgoing:30% of the fee: Signing', 'outgoing:Go-live',
      ].sort(),
    );
    expect(offers.offers.filter((o) => o.offer === 'offered' && !o.picked).map(label).sort()).toEqual(
      ['file:Go-live day', 'file:Hosting approval letter', 'plan:charter', 'plan:schedule', 'plan:schedule', 'plan:scope', 'source:Qamar lab results app agreement'].sort(),
    );
    expect(offers.offers.filter((o) => o.offer === 'keep_first').map(label).sort()).toEqual(['task_file:Results screen.png', 'task_file:Test report.xlsx']);
    const v = await managerView();
    expect([v.counts, v.answerBy, v.state, v.letterFrom]).toEqual([{ items: 8, milestones: 1, done: 1, flags: 0 }, '2027-03-24', 'draft', 'code']);
  });

  it('flags the go-live photo once picked: 9 items and 1 milestone, 1 flag to settle', async () => {
    const v = await managerView();
    const offers = await p.api('hana').closurePack.offers.query({ id: pack });
    const items = offers.offers.filter((o) => o.picked || o.id === p.qlr.files.photo).map((o) => ({ type: o.packType, id: o.id }));
    await p.api('hana').closurePack.setItems.mutate({ id: pack, version: v.version, items });
    const after = await managerView();
    expect(after.counts).toEqual({ items: 9, milestones: 1, done: 1, flags: 1 });
    expect(after.flagged).toEqual([{ id: p.qlr.files.photo, kind: 'item', title: 'The results screen at the first clinic on go-live day.' }]);
    // The photo's own page says so to the managers; anyone else who opens a file is told of no pack.
    const holds = async (who: Parameters<PlayedQlr['api']>[0], id: string) => (await p.api(who).archive.file.query({ id })).packs;
    expect(await holds('hana', p.qlr.files.photo)).toEqual([{ id: pack, number: 1, party: 'Qamar Health Cluster', state: 'draft', sentOn: null, answeredOn: null }]);
    expect(await holds('hana', p.qlr.files.hosting)).toEqual([]);
    expect(await holds('hana', p.qlr.files.userGuide)).toHaveLength(1);
    expect(await holds('yousef', p.qlr.files.userGuide)).toEqual([]);
  });
});

describe('the document, from records (gate item 3)', () => {
  it('lists Go-live with its due date, clause, done day and acceptance, the two payment requests, nothing open, and the answer-by date', async () => {
    const v = await managerView();
    // Done the day it was delivered (E164); Salma's acceptance is its own, later day, said beside it.
    expect(lines(v, 'delivered').lines.map((l) => l.text)).toEqual(['Go-live: due 30 September 2026 (Clause 4.3); delivered on 28 October 2026, 28 days after its contract date; accepted on 3 November 2026 by Salma Rahman.']);
    expect(lines(v, 'payments').lines.map((l) => l.text.replace(/\u00a0/g, ' '))).toEqual([
      'Payment request 1 (Signing): SAR 360,000, sent on 15 March 2026.',
      'Payment request 2 (Acceptance of the delivery under clause 4.3): SAR 840,000, sent on 10 November 2026.',
    ]);
    expect(lines(v, 'open')).toMatchObject({ lines: [], empty: 'Nothing is still open between Qamar Health Cluster and us.' });
    expect(v.documents[0]!.certificate.answerBy).toBe('Please answer by 24 March 2027.');
    // Each line opens its record for Hana.
    expect(lines(v, 'delivered').lines[0]!.record).toEqual({ kind: 'task', id: p.qlr.tasks.goLive });
  });

  it('gives the page the same records whole: what part of the fee each request is and its clause, whose signed copy isn’t kept, and who signs for us', async () => {
    const { sheet } = await managerView();
    expect(sheet.milestones).toMatchObject([{ name: 'Go-live', dueOn: '2026-09-30', clause: 'Clause 4.3', done: true, doneOn: '2026-10-28', acceptance: { how: 'app', on: '2026-11-03', by: 'Salma Rahman' } }]);
    expect(sheet.payments).toMatchObject([
      { number: 1, percentage: 30, clause: expect.stringMatching(/8/), amountMinor: '36000000', sentOn: '2026-03-15', paidOn: null, out: null },
      { number: 2, percentage: 70, clause: expect.stringMatching(/8/), amountMinor: '84000000', sentOn: '2026-11-10', paidOn: null, out: null },
    ]);
    expect(sheet.open).toEqual([]);
    expect(sheet.items.flatMap((i) => (i.copyHeld === null ? [] : [[i.label, i.copyHeld]]))).toEqual([['1', true], ['2', false]]);
    // Hana has no role of their own on this project, so the certificate calls them what they are to it: the project manager.
    expect(sheet.manager).toEqual({ name: 'Hana Aziz', role: null });
  });

  it('says why Go-live was late in a manager’s words, keeps them when the pack is composed again, and takes them out with none', async () => {
    const goLive = async () => (await managerView()).sheet.milestones[0]!;
    const say = async (who: 'hana' | 'yousef', milestoneId: string, why: string) => p.api(who).closurePack.sayWhyLate.mutate({ id: pack, version: (await managerView()).version, late: [{ milestoneId, why }] }).catch((e: unknown) => e);
    const { id } = await goLive();
    await say('hana', id, '  The hosting approval came on 14 October.  ');
    expect((await goLive()).lateWhy).toBe('The hosting approval came on 14 October.');
    await p.api('hana').closurePack.composeAgain.mutate({ id: pack, version: (await managerView()).version });
    expect((await goLive()).lateWhy).toBe('The hosting approval came on 14 October.');
    expect(lines(await managerView(), 'delivered').lines[0]!.text).toMatch(/ by Salma Rahman\. The hosting approval came on 14 October\.$/);
    expect(code(await say('yousef', id, 'Not theirs to say.'))).toBe('NOT_FOUND');
    expect(message(await say('hana', p.qlr.files.photo, 'No such milestone.'))).toBe('unknownItem');
    await say('hana', id, '');
    expect(await goLive()).not.toHaveProperty('lateWhy');
  });

  it('tells its managers of a payment recorded since the pack was put together, until it is put together again', async () => {
    const paid = async (on: string | null) => {
      const root = new pg.Client({ connectionString: env.superuserUrl.replace(/\/[^/]*$/, `/${TEST_DB}`) });
      await root.connect();
      try {
        await root.query("set session_replication_role = 'replica'");
        await root.query("update outgoing set outcome = $2::text::outgoing_outcome, outcome_on = $3, outcome_by = case when $3::date is not null then created_by end where project_id = $1 and kind = 'payment_request' and sequence = 1", [p.qlr.project, on && 'paid', on]);
      } finally {
        await root.end();
      }
    };
    const requests = async () => {
      const { sheet, paidSince } = await managerView();
      return sheet.payments!.map((r) => [r.number, r.paidOn, paidSince.includes(r.id)]);
    };
    const again = async () => p.api('hana').closurePack.composeAgain.mutate({ id: pack, version: (await managerView()).version });
    await paid('2026-04-02');
    expect(await requests()).toEqual([[1, null, true], [2, null, false]]);
    await again();
    expect(await requests()).toEqual([[1, '2026-04-02', false], [2, null, false]]);
    await paid(null);
    await again();
    expect(await requests()).toEqual([[1, null, false], [2, null, false]]);
  });

  it('names a paper by the number it carries now when it is composed again, though it was picked while it went by another', async () => {
    const papers = async () => (await managerView()).sheet.items.flatMap((i) => (i.kind === 'change_request' ? [i.label] : []));
    const files = async () =>
      (await p.owner.query("select x->>'file' as file from outgoing o, jsonb_array_elements(o.content->'items') x where o.id = $1 and x->>'kind' = 'change_request'", [pack])).rows.map((r) => r.file as string);
    const [named, called] = [await papers(), await files()];
    expect(named).toEqual(['1', '2']);
    // As a pack picked before a change request went by its own number still holds it: no role changes a picked item, so the test's superuser does.
    const root = new pg.Client({ connectionString: env.superuserUrl.replace(/\/[^/]*$/, `/${TEST_DB}`) });
    await root.connect();
    try {
      await root.query("set session_replication_role = 'replica'");
      await root.query("update closure_pack_item set label = '27' where pack_id = $1 and kind = 'change_request' and label = '2'", [pack]);
    } finally {
      await root.end();
    }
    await p.api('hana').closurePack.composeAgain.mutate({ id: pack, version: (await managerView()).version });
    expect([await papers(), await files()]).toEqual([named, called]);
  });

  it('holds no quote from the contract, only clause numbers, and no register entry not marked safe to share outside', async () => {
    const content = (await p.owner.query('select content from outgoing where id = $1', [pack])).rows[0].content;
    const text = JSON.stringify(content);
    const passages = (await p.owner.query('select text from passage where document_id = $1 and length(text) > 30', [p.qlr.contract])).rows.map((r) => r.text as string);
    expect(passages.length).toBeGreaterThan(0);
    expect(passages.filter((t) => text.includes(t.slice(0, 40)))).toEqual([]);
    expect(text).toContain('Clause 4.3');
    expect(content.entries).toEqual([]);
    expect(content.open).toEqual([]);
  });

  it('leaves out of the party’s copy a section whose every line was taken out, and never says that nothing is open or no payment was sent', async () => {
    const content = ClosurePackContent.parse((await p.owner.query('select content from outgoing where id = $1', [pack])).rows[0].content);
    const item = { type: 'entry' as const, id: '01a2309e-0000-7000-8000-00000000c0de', text: 'The clinics still send some results by fax.', on: null, flagged: false };
    const taken = (section: 'open' | 'payments', id: string) => ({ section, id, by: 'Hana Aziz' });
    const without = { ...content, open: [item], removed: [taken('open', item.id), ...content.payments.map((x) => taken('payments', x.id))] };
    for (const locale of ['en', 'ar'] as const) {
      const party = layoutPack(without, locale, { outside: true, draft: false });
      expect(party.sections.map((s) => s.key)).toEqual(['summary', 'delivered', 'handed', 'certificate']);
      // Numbered with no gap, which would say that something was taken out.
      expect(party.sections.map((s) => s.heading.slice(0, 2))).toEqual([expect.not.stringMatching(/\d/), '1.', '2.', '3.']);
      const exported = packExportDoc(without, locale);
      expect(exported.sections.map((s) => s.heading)).toEqual(party.sections.map((s) => s.heading));
      expect(JSON.stringify([party, exported])).not.toMatch(/Nothing is still open|No payment request was sent|لا شيء مفتوح|لم يُرسَل طلب دفعة|by fax/);
    }
    // The sheet that the app draws leaves out the same, and says nothing of who took it out.
    const outside = packSheet(without, { outside: true });
    expect([outside.payments, outside.open]).toEqual([null, null]);
    expect(JSON.stringify(outside)).not.toMatch(/by fax/);
    expect(packSheet(without, { outside: false }).open).toEqual([{ ...item, out: 'Hana Aziz' }]);
    // The managers see the lines they took out, and that the section is not in the pack.
    const mine = layoutPack(without, 'en', { outside: false, draft: true });
    expect(mine.sections.filter((s) => s.takenOut).map((s) => [s.key, s.empty, s.lines.map((x) => x.removedBy)])).toEqual([
      ['payments', null, content.payments.map(() => 'Hana Aziz')],
      ['open', null, ['Hana Aziz']],
    ]);
    // With nothing recorded at all, it is still said.
    expect(layoutPack({ ...content, open: [], removed: [] }, 'en', { outside: true, draft: false }).sections.find((s) => s.key === 'open')!.empty).toBe('Nothing is still open between Qamar Health Cluster and us.');
  });

  it('lets a manager change the answer-by date while a draft, and code’s letter says it', async () => {
    const v = await managerView();
    await p.api('hana').closurePack.setAnswerBy.mutate({ id: pack, version: v.version, on: '2027-03-25' });
    const changed = await managerView();
    expect([changed.answerBy, changed.documents[0]!.letter.sentences[0]!.text]).toEqual(['2027-03-25', expect.stringContaining('return it by 25 March 2027')]);
    await p.api('hana').closurePack.setAnswerBy.mutate({ id: pack, version: changed.version, on: '2027-03-24' });
  });
});

describe('the letter (gate item 4)', () => {
  it('carries code’s own letter in English and Arabic with Deputy off', async () => {
    const v = await managerView();
    expect(v.documents.map((d) => [d.language, d.letter.sentences.map((s) => s.origin)])).toEqual([
      ['en', ['code']],
      ['ar', ['code']],
    ]);
    expect(v.documents[0]!.letter.sentences[0]!.text).toBe(
      'This pack sets out what was delivered to Qamar Health Cluster by Sarab Systems under Qamar lab results app agreement, the acceptance recorded for each milestone, and the files handed over. Please review it, sign the certificate at the end and return it by 24 March 2027.',
    );
    expect(message(await p.api('hana').closurePack.draftLetter.mutate({ id: pack }).catch((e: unknown) => e))).toBe('deputyOff');
  });

  it('keeps Deputy’s sentence on Go-live and drops the two that rest on the heading alone, “hands over” and “serves 14 clinics”, in English; keeps one of two in Arabic; labelled hand-written', async () => {
    p.deputy(true);
    try {
      await p.api('hana').closurePack.draftLetter.mutate({ id: pack });
      // The letter arrives while Hana's page is being read: the page never says that the drafting is over beside the letter from before.
      const during = await whileReading('decision', managerView, () => p.built.worker.drain());
      expect(during.letter.drafting || during.letterFrom === 'deputy').toBe(true);
    } finally {
      p.deputy(false);
    }
    const v = await managerView();
    const en = v.documents.find((d) => d.language === 'en')!.letter;
    const ar = v.documents.find((d) => d.language === 'ar')!.letter;
    // The heading names the document; since the review of Phase 5 (finding 3) it licenses no state, so "This pack hands
    // over the lab results app…", citing it alone, is dropped as the figure is.
    expect([en.kept, en.dropped, en.handWritten, en.sentences.map((s) => s.text)]).toEqual([1, 2, true, ['Go-live was accepted on 3 November 2026.']]);
    expect([ar.kept, ar.dropped, ar.sentences.every((s) => s.origin === 'deputy')]).toEqual([1, 1, true]);
    expect(v.letterFrom).toBe('deputy');
    const action = (await p.owner.query("select status, kept, dropped from assistant_action where task = 'draft_handover_letter' and subject_id = $1", [pack])).rows;
    expect(action).toEqual([{ status: 'succeeded', kept: 2, dropped: 3 }]);
  });

  it('marks a sentence Hana edits “Edited by Hana Aziz”', async () => {
    const v = await managerView();
    const en = v.documents.find((d) => d.language === 'en')!.letter;
    await p.api('hana').closurePack.editLetter.mutate({
      id: pack,
      version: v.version,
      language: 'en',
      sentences: [{ text: 'Go-live was accepted on 3 November 2026 by Qamar Health Cluster.', from: 0 }],
    });
    expect(en.sentences.map((s) => s.origin)).toEqual(['deputy']);
    const after = (await managerView()).documents.find((d) => d.language === 'en')!.letter.sentences;
    expect(after.map((s) => [s.origin, s.by])).toEqual([['edited', 'Hana Aziz']]);
  });
});

describe('approval, export and the package (gate items 5 and 6)', () => {
  it('refuses approval until the go-live photo is included on purpose, then approves it; the co-manager never approves', async () => {
    // A draft is shown with the organisation's logo as it is now, and approved with it.
    expect((await managerView()).logo).toBeNull();
    const logo = new Uint8Array(await readFile(new URL('../../e2e/fixtures/templates/sarab-logo.png', import.meta.url)));
    const stored = await new LocalEncryptedStore(p.env.FILE_STORAGE_DIR, p.env.FILE_ENCRYPTION_KEY).put(DEMO.org, logo);
    await p.owner.query("update organisation set logo_key = $2, logo_sha256 = $3, logo_type = 'image/png' where id = $1", [DEMO.org, stored.key, stored.sha256]);
    const v = await managerView();
    expect(v.logo).toMatchObject({ width: 600, height: 200 });
    expect(await p.api('hana').closurePack.approve.mutate({ id: pack, version: v.version, includeOnPurpose: false })).toEqual({ ok: false, problem: 'flaggedNotIncluded', item: null });
    const approved = await p.api('hana').closurePack.approve.mutate({ id: pack, version: v.version, includeOnPurpose: true });
    expect(approved.ok).toBe(true);
    const after = await managerView();
    expect([after.state, after.approvedOn, after.approvedBy, after.actions.markSent, after.actions.edit]).toEqual(['approved', '2027-03-10', 'Hana Aziz', true, false]);
  });

  it('heads its own files with the logo it was approved with, though the organisation has another since', async () => {
    const stored = (await p.owner.query('select logo_key, logo_sha256, logo_type from organisation where id = $1', [DEMO.org])).rows[0];
    await p.owner.query('update organisation set logo_key = null, logo_sha256 = null, logo_type = null where id = $1', [DEMO.org]);
    try {
      expect((await managerView()).logo).toMatchObject({ width: 600, height: 200 });
      const link = await p.api('hana').closurePack.exportLink.mutate({ id: pack, format: 'docx', language: 'en' });
      if (!link.ok) throw new Error('every item holds');
      const word = unzipSync(new Uint8Array(await (await fetchPath(link.url)).arrayBuffer()));
      const pictures = Object.entries(word).flatMap(([name, bytes]) => (name.startsWith('word/media/') ? [createHash('sha256').update(bytes).digest('hex')] : []));
      expect(pictures).toContain(stored.logo_sha256);
      // What its party reads in it is what the page says.
      const text = Buffer.from(word['word/document.xml']!).toString('utf8').replace(/<[^>]+>/g, '');
      expect(text).toContain('28 days after its contract date');
      expect(text).not.toMatch(/no payment recorded|accepted in Almodeer/);
    } finally {
      await p.owner.query('update organisation set logo_key = $2, logo_sha256 = $3, logo_type = $4 where id = $1', [DEMO.org, stored.logo_key, stored.logo_sha256, stored.logo_type]);
    }
  });

  it('composes a pack approved while a paper went by another number again as it is reopened, and keeps what a manager wrote and included', async () => {
    const root = new pg.Client({ connectionString: env.superuserUrl.replace(/\/[^/]*$/, `/${TEST_DB}`) });
    const contentNow = async () => ClosurePackContent.parse((await p.owner.query('select content from outgoing where id = $1', [pack])).rows[0].content);
    const was = await contentNow();
    // As an approved pack from before a change request went by its own number holds it: nobody changes an approved one, so the test's superuser does.
    const paper = was.items.find((i) => i.kind === 'change_request' && i.label === '2')!;
    const arabic = { ...was.letter.ar!, sentences: [{ text: 'وُقّع CR-27.', refs: ['H2'], origin: 'deputy' as const, by: null }] };
    const before = { ...was, items: was.items.map((i) => (i.id === paper.id ? { ...i, label: '27', file: i.file.replace('CR-2', 'CR-27') } : i)), letter: { ...was.letter, ar: arabic } };
    await root.connect();
    try {
      await root.query("set session_replication_role = 'replica'");
      await root.query('update outgoing set content = $2 where id = $1', [pack, JSON.stringify(before)]);
    } finally {
      await root.end();
    }
    const reopen = async () => p.api('hana').closurePack.reopen.mutate({ id: pack, version: (await managerView()).version });
    const approve = async () => p.api('hana').closurePack.approve.mutate({ id: pack, version: (await managerView()).version, includeOnPurpose: true });
    const reopened = await reopen();
    const now = await contentNow();
    expect(now.items).toEqual(was.items);
    expect(now.includedOnPurpose).toEqual(was.includedOnPurpose);
    // What was let go with it isn't asked again.
    expect((await managerView()).flagged).toEqual([]);
    expect([now.letter.en, now.letter.ar!.sentences.map((s) => s.text)]).toEqual([was.letter.en, ['وُقّع CR-2.']]);
    expect(reopened).toMatchObject({ composed: true });
    expect(await approve()).toMatchObject({ ok: true });
  });

  it('reopens a pack that can’t be composed again as it was approved, and says so', async () => {
    const held = async () => (await p.owner.query('select status::text as status, content from outgoing where id = $1', [pack])).rows[0];
    const { content } = await held();
    const { version } = await managerView();
    await p.owner.query('alter function app.pack_items(uuid) rename to pack_items_away');
    try {
      expect(await p.api('hana').closurePack.reopen.mutate({ id: pack, version })).toEqual({ version: version + 1, composed: false });
    } finally {
      await p.owner.query('alter function app.pack_items_away(uuid) rename to pack_items');
    }
    expect(await held()).toEqual({ status: 'draft', content });
    expect(await p.api('hana').closurePack.approve.mutate({ id: pack, version: version + 1, includeOnPurpose: true })).toMatchObject({ ok: true });
  });

  it('exports the pack as PDF in English, Arabic and both side by side, and as Word', async () => {
    for (const [format, language] of [['pdf', 'en'], ['pdf', 'ar'], ['pdf', 'both'], ['docx', 'en']] as const) {
      const link = await p.api('hana').closurePack.exportLink.mutate({ id: pack, format, language });
      if (!link.ok) throw new Error('every item holds');
      const res = await fetchPath(link.url);
      expect([format, language, res.status, res.headers.get('content-type')]).toEqual([format, language, 200, format === 'pdf' ? 'application/pdf' : expect.stringContaining('wordprocessingml')]);
      const bytes = new Uint8Array(await res.arrayBuffer());
      expect(bytes.byteLength).toBeGreaterThan(1000);
    }
  });

  it('builds the package: the pack’s PDF, the 9 items in the folders the index names with the same SHA-256, and an index for Qamar with nothing internal', async () => {
    const asked = await p.api('hana').closurePack.requestPackage.mutate({ id: pack, language: 'en' });
    expect(asked.ok).toBe(true);
    await p.built.worker.drain();
    const ready = (await p.api('hana').closurePack.packages.query({ id: pack }))[0]!;
    expect([ready.state, ready.items]).toEqual(['ready', 9]);
    const zip = unzipSync(new Uint8Array(await (await fetchPath(ready.download!)).arrayBuffer()));
    const names = Object.keys(zip).sort();
    expect(names).toContain('Handover and acceptance.pdf');
    // The pack in it is the very file its managers take on its own.
    expect(Buffer.from(zip['Handover and acceptance.pdf']!).equals(await taken('hana'))).toBe(true);
    expect(names).toContain('Index.xlsx');
    expect(names).toContain('Index.pdf');
    const index = readXlsx(zip['Index.xlsx']!);
    if (!index.ok) throw new Error('the index reads');
    const rows = index.sheets[0]!.rows.map((r) => r.map((c) => (c && typeof c === 'object' && 'value' in c ? c.value : c)));
    expect(rows[0]![0]).toBe('For Qamar Health Cluster');
    const header = rows[3]!.map(String);
    const listed = rows.slice(4).filter((r) => r.length > 1);
    expect(listed).toHaveLength(9);
    const sha = header.indexOf('SHA-256 in the package');
    const path = header.indexOf('Path in the package');
    for (const r of listed) {
      const bytes = zip[String(r[path])]!;
      expect([r[path], createHash('sha256').update(bytes).digest('hex')]).toEqual([r[path], String(r[sha])]);
    }
    // Nothing but the pack's own file, its 9 items and the index: no register export, no file outside the pack, no "Internal".
    expect(names.length).toBe(12);
    expect(JSON.stringify(rows)).not.toMatch(/Internal/);
    const photo = listed.find((r) => String(r[path]).includes('Go-live day'))!;
    expect(String(photo[path])).toMatch(/^Files\//);
  });

  it('removes the package’s file after its seven days and marks it expired', async () => {
    const [ready] = (await p.owner.query("select file_key from closure_pack_export where pack_id = $1 and state = 'ready'", [pack])).rows as { file_key: string }[];
    const when = new Date(Date.now() - 3600 * 1000);
    for (const entry of await readdir(p.env.FILE_STORAGE_DIR, { recursive: true, withFileTypes: true })) {
      if (entry.isFile()) await utimes(path.join(entry.parentPath, entry.name), when, when);
    }
    await p.owner.query("update closure_pack_export set expires_at = now() - interval '1 minute' where pack_id = $1", [pack]);
    expect(await p.built.worker.sweepPackages()).toBe(1);
    expect((await p.api('hana').closurePack.packages.query({ id: pack })).map((x) => [x.state, x.download])).toEqual([['expired', null]]);
    await expect(new LocalEncryptedStore(p.env.FILE_STORAGE_DIR, p.env.FILE_ENCRYPTION_KEY).get(ready!.file_key)).rejects.toThrow();
  });
});

/** The packs among what needs this person on the project, each with the day it is asked for by. */
const packsWaiting = async (who: 'salma' | 'omar') => (await p.api(who).matters.list.query({ projectId: p.qlr.project })).matters.flatMap((m) => (m.kind === 'pack' ? [[m.pack.id, m.on]] : []));

describe('sending and reading (gate item 8)', () => {
  it('refuses ticking the team, as the pack holds payments, and marks it sent to Salma Rahman with the sponsor ticked', async () => {
    const options = await p.api('hana').closurePack.sendOptions.query({ id: pack });
    expect(options.refusals).toEqual([
      { role: 'team', reason: 'payments' },
      { role: 'team', reason: 'changes' },
      { role: 'observer', reason: 'payments' },
      { role: 'observer', reason: 'changes' },
    ].sort((a, b) => (a.role === b.role ? a.reason.localeCompare(b.reason) : a.role === 'team' ? -1 : 1)));
    expect(options.people.map((x) => x.name)).toEqual(['Salma Rahman']);
    expect(options.proposed).toBe(options.people[0]!.id);
    const v = await managerView();
    const salma = options.people[0]!.id;
    const team = await p.api('hana').closurePack.markSent.mutate({ id: pack, version: v.version, sentOn: '2027-03-10', share: ['team'], recipients: [salma] }).catch((e: unknown) => e);
    expect(message(team)).toBe('shareRefused');
    expect(await p.api('hana').closurePack.markSent.mutate({ id: pack, version: v.version, sentOn: '2027-03-10', share: ['sponsor'], recipients: [salma] })).toMatchObject({ ok: true });
    expect((await managerView()).state).toBe('sent');
  });

  it('gives Salma the pack from Reports → Sent, with the photo through it, while Documents still does not list it and its own file stays hers to be refused', async () => {
    const sent = await p.api('salma').reports.list.query({ projectId: p.qlr.project, view: 'sent' });
    expect(sent.others.map((o) => [o.kind, o.title])).toEqual([['closure_pack', 'Closure pack 1 to Qamar Health Cluster']]);
    // She answers it, so the list says by which day; the sponsor, who only reads it, is asked for nothing.
    expect(sent.others[0]!.answerBy).toBe((await get('salma')).answerBy);
    expect((await p.api('omar').reports.list.query({ projectId: p.qlr.project, view: 'sent' })).others.map((o) => [o.kind, o.answerBy])).toEqual([['closure_pack', null]]);
    // It is what needs her on the project, with its day, and nothing that needs him.
    expect(await packsWaiting('salma')).toEqual([[pack, (await get('salma')).answerBy]]);
    expect(await packsWaiting('omar')).toEqual([]);
    const v = await get('salma');
    if (v.view !== 'shared') throw new Error('Salma reads the sent pack');
    // Her own name and role stand on the certificate before she answers; which files were new to her stays ours.
    expect([v.me, v.answer]).toEqual([{ name: 'Salma Rahman', role: 'Director of digital health' }, null]);
    expect([v.sheet.items.length, v.sheet.items.some((i) => i.flagged)]).toEqual([9, false]);
    expect([v.items.length, v.canAnswer, v.isParty]).toEqual([9, true, true]);
    expect(v.logo).toMatchObject({ width: 600, height: 200 });
    // The foot of her sheet says who approved it, as the managers' does, and each file on it has its own copy to take.
    expect([v.approvedBy, v.approvedOn]).toEqual(['Hana Aziz', '2027-03-10']);
    expect(v.items.map((i) => i.record).sort()).toEqual(v.sheet.items.map((i) => i.id).sort());
    const photo = v.items.find((i) => i.description === 'The results screen at the first clinic on go-live day.')!;
    const res = await fetchPath(photo.url);
    expect(res.status).toBe(200);
    expect(createHash('sha256').update(new Uint8Array(await res.arrayBuffer())).digest('hex')).toBe((await p.owner.query('select sha256 from source_document where id = $1', [p.qlr.files.photo])).rows[0].sha256);
    const report = v.items.find((i) => i.type === 'outgoing' && i.kind === 'report')!;
    expect((await fetchPath(report.url)).headers.get('content-type')).toBe('application/pdf');
    expect((await p.api('salma').archive.items.query({ projectId: p.qlr.project })).items.some((i) => i.id === p.qlr.files.photo)).toBe(false);
    expect(code(await p.api('salma').archive.file.query({ id: p.qlr.files.photo }).catch((e: unknown) => e))).toMatch(/NOT_FOUND|FORBIDDEN/);
  });

  it('is the same file each time it is downloaded, by whoever downloads it', async () => {
    const first = { pdf: await taken('hana'), docx: await taken('hana', 'docx') };
    expect((await taken('salma')).equals(first.pdf)).toBe(true);
    expect((await taken('hana', 'docx')).equals(first.docx)).toBe(true);
  });

  it('lets Omar, the sponsor ticked, read it, and Yousef see nothing of it', async () => {
    expect(await get('omar')).toMatchObject({ view: 'shared', me: null, canAnswer: false });
    expect(code(await get('yousef').catch((e: unknown) => e))).toBe('NOT_FOUND');
    expect((await p.api('yousef').reports.list.query({ projectId: p.qlr.project, view: 'sent' })).others).toEqual([]);
  });
});

describe('the answer (gate item 9, first run)', () => {
  it('records Salma’s acceptance on 15 March 2027 and meets closing’s handover from it', async () => {
    const [sentPdf, sentWord] = [await taken('hana'), await taken('hana', 'docx')];
    p.day('2027-03-15');
    await p.api('salma').closurePack.answer.mutate({ projectId: p.qlr.project, id: pack, accept: true, reason: 'The Arabic user guide follows in April.' });
    expect(await packsWaiting('salma')).toEqual([]);
    const v = await managerView();
    const answer = { outcome: 'signed', on: '2027-03-15', by: 'Salma Rahman', role: 'Director of digital health', via: 'app', reason: 'The Arabic user guide follows in April.' };
    expect([v.state, v.answer]).toEqual(['accepted', answer]);
    // The file that is taken from now on says so on its certificate.
    const content = ClosurePackContent.parse((await p.owner.query('select content from outgoing where id = $1', [pack])).rows[0].content);
    const certificate = JSON.stringify(packExportDoc(content, 'en', { answered: v.answer }).sections.at(-1));
    for (const said of ['Exceptions: The Arabic user guide follows in April.', 'Name: Salma Rahman', 'Role: Director of digital health', 'Accepted: 15 March 2027', 'Role: Project manager']) expect(certificate).toContain(said);
    expect(certificate).not.toMatch(/Please answer/);
    // It is another paper than the one that was sent, and the same one for both sides from now on.
    const answered = await taken('hana');
    expect(answered.equals(sentPdf)).toBe(false);
    expect((await taken('salma')).equals(answered)).toBe(true);
    const wordsOf = (docx: Buffer) => Buffer.from(unzipSync(new Uint8Array(docx))['word/document.xml']!).toString('utf8').replace(/<[^>]+>/g, '');
    expect([wordsOf(sentWord).includes('15 March 2027'), wordsOf(await taken('hana', 'docx')).includes('15 March 2027')]).toEqual([false, true]);
    // The photo's page says how far the pack got.
    expect((await p.api('hana').archive.file.query({ id: p.qlr.files.photo })).packs).toEqual([
      { id: pack, number: 1, party: 'Qamar Health Cluster', state: 'accepted', sentOn: v.sentOn, answeredOn: '2027-03-15' },
    ]);
    // Salma's own page says what the managers' says: accepted in the app, and by whom.
    const own = await get('salma');
    if (own.view !== 'shared') throw new Error('Salma reads the sent pack');
    expect([own.state, own.answer]).toEqual(['accepted', answer]);
    expect((await p.api('salma').reports.list.query({ projectId: p.qlr.project, view: 'sent' })).others.map((o) => [o.kind, o.answerBy])).toEqual([['closure_pack', null]]);
    const readiness = await p.api('hana').readiness.get.query({ projectId: p.qlr.project });
    if (!readiness.visible) throw new Error('Hana reads readiness');
    const handover = readiness.lists.find((l) => l.stage === 'closing')!.items.find((i) => i.key === 'handover')!;
    expect(handover).toMatchObject({ status: 'ready', reason: 'handover_met', handover: { on: '2027-03-15', party: 'Qamar Health Cluster', via: 'app' } });
    // Answered once; the archive check asks no signed copy of a pack accepted in the app.
    expect(message(await p.api('salma').closurePack.answer.mutate({ projectId: p.qlr.project, id: pack, accept: true, reason: null }).catch((e: unknown) => e))).toBe('alreadyAnswered');
    const check = await p.api('hana').archive.check.query({ projectId: p.qlr.project });
    const signed = check.lines.find((l) => l.check === 'signed_copy_missing')!;
    expect(signed.items.map((i) => i.label)).not.toContain('Closure pack 1 to Qamar Health Cluster');
  });

  it('is said to whoever opens the link from then on, as the certificate says it', async () => {
    const link = await p.api('hana').closurePack.makeLink.mutate({ id: pack });
    if (!link.ok) throw new Error('every item holds');
    const opened = await p.api('salma').closurePack.openLink.mutate({ token: link.url.split('/p/')[1]! });
    if (!opened.available) throw new Error('the link serves');
    expect(opened.answer).toEqual({ outcome: 'signed', on: '2027-03-15', by: 'Salma Rahman', role: 'Director of digital health', via: 'app', reason: 'The Arabic user guide follows in April.' });
  });

  it('leaves the managers its exceptions, until one of them makes a task of them, and again once that task is deleted', async () => {
    const waiting = async (who: 'hana' | 'omar' | 'salma') => (await p.api(who).matters.list.query({ projectId: p.qlr.project })).matters.flatMap((m) => (m.kind === 'exceptions' ? [m.pack] : []));
    const exceptions = { packId: pack, party: 'Qamar Health Cluster', words: 'The Arabic user guide follows in April.', acceptedOn: '2027-03-15' };
    expect(await waiting('hana')).toEqual([exceptions]);
    for (const who of ['omar', 'salma'] as const) expect([who, await waiting(who)]).toEqual([who, []]);
    const make = (who: 'hana' | 'omar' | 'salma') => p.api(who).closurePack.exceptionsTask.mutate({ projectId: p.qlr.project, id: pack });
    for (const who of ['omar', 'salma'] as const) await expect(make(who)).rejects.toThrow();
    const { id } = await make('hana');
    const task = async () => (await p.api('hana').plan.get.query({ projectId: p.qlr.project })).tasks.find((t) => t.id === id);
    expect(await task()).toMatchObject({ name: 'The Arabic user guide follows in April.', start: '2027-03-15', assignees: [] });
    expect(await waiting('hana')).toEqual([]);
    expect(message(await make('hana').catch((e: unknown) => e))).toBe('noLongerValid');
    await p.api('hana').plan.deleteTasks.mutate({ projectId: p.qlr.project, tasks: [{ taskId: id, version: 1 }] });
    expect(await waiting('hana')).toEqual([exceptions]);
  });
});
