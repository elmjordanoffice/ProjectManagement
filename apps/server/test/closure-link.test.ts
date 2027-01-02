/**
 * The closure pack's link, its answers on paper and in the app, and archiving with a pack (docs/closure-and-
 * portfolio.md gate items 5, 7, 9 and 10, sections 4.4 and 4.6 to 4.9), on Qamar lab results app as its fixture
 * plays it, with the day pinned to 10 March 2027: the pack link made for 30 days, opened with no account and
 * counted, its items served, a token refused for anything else, revoked; Pack 1 sent and unanswered listed by
 * the archive check beneath its ten checks; archiving QLR, after which Salma's access ends, the link still
 * serves and no answer is recorded; restored, Pack 1 returned with comments and Pack 2 prepared from it; an
 * item changed after approval refusing export, the link and "Mark as sent", naming it; and Pack 2 signed on
 * paper with its signed copy, meeting closing's handover; and, for Phase 5's join, the return and the paper
 * signature in the sponsor's "Since you last looked".
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { code, message } from './helpers';
import { playedQamarLab, type PlayedQlr } from './qamar-lab-setup';

let p: PlayedQlr;
let pack1 = '';
let pack2 = '';
let token = '';
beforeAll(async () => {
  p = await playedQamarLab();
}, 240_000);
afterAll(async () => p?.close());

const fetchPath = (path: string) => p.built.app.fetch(new Request(`http://localhost:8787${path}`));
const manager = async (id: string) => {
  const v = await p.api('hana').closurePack.get.query({ projectId: p.qlr.project, id });
  if (v.view !== 'manager') throw new Error('Hana manages QLR');
  return v;
};
const anonymous = () => p.api('hana'); // tRPC client; openLink is public and ignores the session.
const salmaId = async () => (await p.api('hana').closurePack.sendOptions.query({ id: pack1 })).people[0]!.id;

/** Prepares a pack with the go-live photo picked too, and approves it with the photo included on purpose. */
async function approvedPack(id: string | null): Promise<string> {
  const made = id ?? (await p.api('hana').closurePack.prepare.mutate({ projectId: p.qlr.project, partyId: p.qlr.partyClient })).id;
  let v = await manager(made);
  if (!v.documents[0]!.sections.find((s) => s.key === 'handed')!.lines.some((l) => l.id === p.qlr.files.photo)) {
    const offers = await p.api('hana').closurePack.offers.query({ id: made });
    await p.api('hana').closurePack.setItems.mutate({ id: made, version: v.version, items: offers.offers.filter((o) => o.picked || o.id === p.qlr.files.photo).map((o) => ({ type: o.packType, id: o.id })) });
    v = await manager(made);
  }
  const approved = await p.api('hana').closurePack.approve.mutate({ id: made, version: v.version, includeOnPurpose: true });
  if (!approved.ok) throw new Error(`not approved: ${approved.problem}`);
  return made;
}

describe('the pack link (gate item 7)', () => {
  it('is made for 30 days, expiring on 9 April 2027, opened with no account, and counted', async () => {
    pack1 = await approvedPack(null);
    const made = await p.api('hana').closurePack.makeLink.mutate({ id: pack1, days: 30 });
    if (!made.ok) throw new Error('every item holds');
    expect(made.expiresOn).toBe('2027-04-09');
    token = made.url.split('/p/')[1]!;
    // The co-manager reads the links and never makes one.
    const opened = await anonymous().closurePack.openLink.mutate({ token });
    if (!opened.available) throw new Error('the link serves');
    expect([opened.organisation, opened.party, opened.approvedBy, opened.approvedOn, opened.expiresOn, opened.items.length, opened.files.map((f) => f.language)]).toEqual([
      'Sarab Systems', 'Qamar Health Cluster', 'Hana Aziz', '2027-03-10', '2027-04-09', 9, ['en', 'ar', 'both'],
    ]);
    const links = await p.api('hana').closurePack.links.query({ id: pack1 });
    // The page draws the pack from the same records, with nothing that the managers alone see.
    expect(opened.id).toBe(pack1);
    expect([opened.sheet.items.length, opened.sheet.items.some((i) => i.flagged), opened.sheet.milestones[0]!.name]).toEqual([9, false, 'Go-live']);
    // Each file on the sheet has its own copy to take.
    expect(opened.items.map((i) => i.record).sort()).toEqual(opened.sheet.items.map((i) => i.id).sort());
    expect(links.links).toMatchObject([{ madeBy: 'Hana Aziz', madeOn: '2027-03-10', expiresOn: '2027-04-09', opens: 1, state: 'live' }]);
  });

  it('serves the pack’s PDF and each item through links signed for five minutes, and a token opens nothing else', async () => {
    const opened = await anonymous().closurePack.openLink.mutate({ token });
    if (!opened.available) throw new Error('the link serves');
    expect((await fetchPath(opened.files.find((f) => f.language === 'both')!.url)).headers.get('content-type')).toBe('application/pdf');
    const photo = opened.items.find((i) => i.description === 'The results screen at the first clinic on go-live day.')!;
    expect((await fetchPath(photo.url)).status).toBe(200);
    const sent = opened.items.find((i) => i.type === 'outgoing')!;
    expect((await fetchPath(sent.url)).headers.get('content-type')).toBe('application/pdf');
    // An altered signature, and an item that is not this pack's.
    expect((await fetchPath(photo.url.replace(/s=[^&]+/, 's=AAAA'))).status).toBe(403);
    expect((await fetchPath(`/api/p/${token}/items/${p.qlr.files.photo}`)).status).toBe(403);
    expect((await p.owner.query('select download_count from closure_pack_link where pack_id = $1', [pack1])).rows[0].download_count).toBe(3);

    // Someone who reads for longer than that is given a fresh address, which counts as nothing until the file is taken.
    const again = (language: 'en' | 'ar' | 'both', item: string | null) => anonymous().closurePack.linkFile.mutate({ token, language, item });
    const before = (await p.owner.query('select open_count, download_count from closure_pack_link where pack_id = $1', [pack1])).rows[0];
    const [whole, one] = [await again('ar', null), await again('en', photo.id)];
    expect((await p.owner.query('select open_count, download_count from closure_pack_link where pack_id = $1', [pack1])).rows[0]).toEqual(before);
    expect([(await fetchPath(whole!.url)).status, (await fetchPath(one!.url)).status]).toEqual([200, 200]);
    expect([await again('en', p.qlr.files.photo), await anonymous().closurePack.linkFile.mutate({ token: 'x'.repeat(43), language: 'en', item: null })]).toEqual([null, null]);
  });
});

describe('archiving with a pack (gate item 10)', () => {
  it('lists Pack 1, sent and unanswered, beneath the ten checks, and the link beside the report links', async () => {
    const v = await manager(pack1);
    await p.api('hana').closurePack.markSent.mutate({ id: pack1, version: v.version, sentOn: '2027-03-10', share: ['sponsor'], recipients: [await salmaId()] });
    const check = await p.api('hana').archive.check.query({ projectId: p.qlr.project });
    expect(check.lines).toHaveLength(10);
    expect(check.packs).toEqual([{ id: pack1, number: 1, party: 'Qamar Health Cluster', sentOn: '2027-03-10' }]);
    expect(check.packLinks).toMatchObject([{ number: 1, party: 'Qamar Health Cluster', expiresOn: expect.any(String) }]);
  });

  it('archives QLR: Salma’s access ends, the link still serves its items and says that the project is archived, and no answer is recorded until restored', async () => {
    await p.api('hana').archive.archive.mutate({ projectId: p.qlr.project, note: 'Handover pack sent; closing the project.' });
    expect(code(await p.api('salma').closurePack.get.query({ projectId: p.qlr.project, id: pack1 }).catch((e: unknown) => e))).toMatch(/NOT_FOUND|FORBIDDEN/);
    const opened = await anonymous().closurePack.openLink.mutate({ token });
    // With no answer to it, the page is told that none can be given any more.
    expect(opened).toMatchObject({ available: true, answer: null, archived: true });
    if (opened.available) expect((await fetchPath(opened.items[0]!.url)).status).toBe(200);
    const v = await manager(pack1);
    expect(v.actions.recordAnswer).toBe(false);
    const refused = await p.api('hana').closurePack.recordAnswer.mutate({ id: pack1, version: v.version, signed: true, on: '2027-03-10', reason: null }).catch((e: unknown) => e);
    expect(message(refused)).toBe('projectArchived');
    const answered = await p.api('salma').closurePack.answer.mutate({ projectId: p.qlr.project, id: pack1, accept: true, reason: null }).catch((e: unknown) => e);
    expect(code(answered)).toMatch(/NOT_FOUND|FORBIDDEN/);
    await p.api('hana').archive.restore.mutate({ projectId: p.qlr.project, note: 'The handover is still to be answered.', guests: [DEMO.users.salma.id], managerId: null });
    expect(await anonymous().closurePack.openLink.mutate({ token })).toMatchObject({ available: true, answer: null, archived: false });
  });
});

describe('a return, a new pack, and a signed copy on paper (gate items 5 and 9)', () => {
  it('records Salma’s return with comments, leaves handover unmet, and prepares Pack 2 from Pack 1 with the same picks and nothing approved', async () => {
    p.day('2027-03-15');
    const empty = await p.api('salma').closurePack.answer.mutate({ projectId: p.qlr.project, id: pack1, accept: false, reason: null }).catch((e: unknown) => e);
    expect(message(empty)).toBe('reasonNeeded');
    await p.api('salma').closurePack.answer.mutate({ projectId: p.qlr.project, id: pack1, accept: false, reason: 'The user guide has no Arabic edition.' });
    const v = await manager(pack1);
    expect([v.state, v.answer, v.actions.prepareFrom]).toEqual(['returned', { outcome: 'declined', on: '2027-03-15', by: 'Salma Rahman', role: 'Director of digital health', via: 'app', reason: 'The user guide has no Arabic edition.' }, true]);
    const readiness = await p.api('hana').readiness.get.query({ projectId: p.qlr.project });
    if (!readiness.visible) throw new Error('Hana reads readiness');
    expect(readiness.lists.find((l) => l.stage === 'closing')!.items.find((i) => i.key === 'handover')).toMatchObject({ status: 'missing', reason: 'handover_waiting', count: 1 });
    pack2 = (await p.api('hana').closurePack.prepareFrom.mutate({ id: pack1 })).id;
    const next = await manager(pack2);
    expect([next.number, next.state, next.preparedFrom, next.counts, next.approvedOn]).toEqual([2, 'draft', 1, { items: 9, milestones: 1, done: 1, flags: 1 }, null]);
  });

  it('refuses export, the link and Mark as sent once a picked file changed after approval, naming it', async () => {
    await approvedPack(pack2);
    const sha = (await p.owner.query('select sha256 from source_document where id = $1', [p.qlr.files.photo])).rows[0].sha256 as string;
    await p.owner.query('update source_document set sha256 = $2 where id = $1', [p.qlr.files.photo, 'f'.repeat(64)]);
    try {
      const item = 'The results screen at the first clinic on go-live day.';
      expect(await p.api('hana').closurePack.exportLink.mutate({ id: pack2, format: 'pdf', language: 'en' })).toEqual({ ok: false, item });
      expect(await p.api('hana').closurePack.makeLink.mutate({ id: pack2, days: 30 })).toEqual({ ok: false, item });
      const v = await manager(pack2);
      expect(await p.api('hana').closurePack.markSent.mutate({ id: pack2, version: v.version, sentOn: '2027-03-15', share: [], recipients: [await salmaId()] })).toEqual({ ok: false, item });
      expect(await p.api('hana').closurePack.requestPackage.mutate({ id: pack2, language: 'en' })).toEqual({ ok: false, item });
    } finally {
      await p.owner.query('update source_document set sha256 = $2 where id = $1', [p.qlr.files.photo, sha]);
    }
  });

  it('records Pack 2 signed on paper with the signed copy attached, which meets handover as accepting does', async () => {
    const v = await manager(pack2);
    await p.api('hana').closurePack.markSent.mutate({ id: pack2, version: v.version, sentOn: '2027-03-15', share: ['sponsor'], recipients: [await salmaId()] });
    const sent = await manager(pack2);
    // The co-manager never records the answer, and the party's own tap is never a manager's.
    await p.api('hana').closurePack.recordAnswer.mutate({ id: pack2, version: sent.version, signed: true, on: '2027-03-15', reason: null });
    const res = await p.addFile('hana', 'archive/qlr-handover-signed-scan.pdf', 'qlr-handover-signed-scan.pdf', { signedCopyOf: pack2, description: 'The handover certificate of closure pack 2, signed by Qamar Health Cluster.' });
    expect(res.status).toBe(201);
    const signed = await manager(pack2);
    expect([signed.state, signed.signedCopy, signed.answer?.via]).toEqual(['signed', true, 'paper']);
    const readiness = await p.api('hana').readiness.get.query({ projectId: p.qlr.project });
    if (!readiness.visible) throw new Error('Hana reads readiness');
    expect(readiness.lists.find((l) => l.stage === 'closing')!.items.find((i) => i.key === 'handover')).toMatchObject({
      status: 'ready',
      reason: 'handover_met',
      handover: { on: '2027-03-15', party: 'Qamar Health Cluster', via: 'paper' },
    });
    const check = await p.api('hana').archive.check.query({ projectId: p.qlr.project });
    expect(check.lines.find((l) => l.check === 'signed_copy_missing')!.items.map((i) => i.label)).not.toContain('Closure pack 2 to Qamar Health Cluster');
  });

  it('says the return in the app and the paper signature to Omar, the sponsor both packs were shared with, in “Since you last looked” (Phase 5’s join)', async () => {
    await p.owner.query(
      `insert into last_seen (org_id, project_id, user_id, space, seen_at) values ($1, $2, $3, 'sponsor_home', now() - interval '1 day')
       on conflict (user_id, project_id, space) do update set seen_at = now() - interval '1 day', opened = '{}'`,
      [DEMO.org, p.qlr.project, DEMO.users.omar.id],
    );
    const lines = (await p.api('omar').since.list.query({ projectId: p.qlr.project, space: 'sponsor_home' })).lines.filter((l) => l.kind === 'pack_answer');
    expect(lines).toEqual([
      expect.objectContaining({ kind: 'pack_answer', title: 'Closure pack 2 to Qamar Health Cluster', answer: 'signed', who: 'Hana Aziz', opens: { pack: pack2 } }),
      expect.objectContaining({ kind: 'pack_answer', title: 'Closure pack 1 to Qamar Health Cluster', answer: 'returned', who: 'Salma Rahman', opens: { pack: pack1 } }),
    ]);
  });

  it('stops the link once revoked, naming the organisation to ask for a new one', async () => {
    const link = (await p.api('hana').closurePack.links.query({ id: pack1 })).links[0]!;
    await p.api('hana').closurePack.revokeLink.mutate({ linkId: link.id });
    expect(await anonymous().closurePack.openLink.mutate({ token })).toEqual({ available: false, organisation: 'Sarab Systems' });
  });
});
