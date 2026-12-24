/**
 * Phase 5's join on Qamar lab results app as its fixture plays it, with the day pinned to Wednesday 10 March
 * 2027 (docs/closure-and-portfolio.md sections 4.7, 4.8, 6.3 and 17): a closure pack joins project memory once
 * sent, found by its managers and its readers and opening on its own page, never while it is the managers'
 * draft; the party's answer is a line of "Since you last looked" for the managers and the sponsor it was
 * shared with, and for no one else; and the portfolio counts closure work and the packs sent, answered and
 * accepted, moving as the pack is sent and accepted.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { closureLines } from '@almodeer/i18n';
import { playedQamarLab, type PlayedQlr, type Who } from './qamar-lab-setup';

let p: PlayedQlr;
let pack = '';
beforeAll(async () => {
  p = await playedQamarLab();
}, 240_000);
afterAll(async () => p?.close());

const TITLE = 'Closure pack 1 to Qamar Health Cluster';

/** What project memory finds of the pack for `who`, searching its title's words. */
const found = async (who: Who) => (await p.api(who).search.find.query({ projectId: p.qlr.project, query: 'closure pack' })).hits.filter((h) => h.kind === 'document' && h.id === pack);
/** QLR's closure counts as the portfolio lead reads them. */
const closure = async () => {
  const c = (await p.api('noura').portfolio.project.query({ projectId: p.qlr.project })).row.counts!;
  return { closureDone: c.closureDone, closureTotal: c.closureTotal, packsSent: c.packsSent, packsAnswered: c.packsAnswered, packsAccepted: c.packsAccepted };
};

describe('a draft pack is the managers’ work, and is not yet in project memory or counted as sent', () => {
  it('prepares and approves Pack 1 with the go-live photo included on purpose; memory finds nothing of it; the portfolio counts closure work 2 of 4 and no pack sent', async () => {
    pack = (await p.api('hana').closurePack.prepare.mutate({ projectId: p.qlr.project, partyId: p.qlr.partyClient })).id;
    const v = await p.api('hana').closurePack.get.query({ projectId: p.qlr.project, id: pack });
    if (v.view !== 'manager') throw new Error('Hana manages QLR');
    const offers = await p.api('hana').closurePack.offers.query({ id: pack });
    await p.api('hana').closurePack.setItems.mutate({ id: pack, version: v.version, items: offers.offers.filter((o) => o.picked || o.id === p.qlr.files.photo).map((o) => ({ type: o.packType, id: o.id })) });
    const picked = await p.api('hana').closurePack.get.query({ projectId: p.qlr.project, id: pack });
    if (picked.view !== 'manager') throw new Error('Hana manages QLR');
    expect(await p.api('hana').closurePack.approve.mutate({ id: pack, version: picked.version, includeOnPurpose: true })).toMatchObject({ ok: true });
    expect(await found('hana')).toEqual([]);
    expect(await closure()).toEqual({ closureDone: 2, closureTotal: 4, packsSent: 0, packsAnswered: 0, packsAccepted: 0 });
  });
});

describe('a sent pack in project memory (section 4.7)', () => {
  it('is found by Hana, by Salma, whose party it is addressed to, and by Omar, the sponsor it was shared with, and opens as a pack; Yousef finds nothing', async () => {
    const options = await p.api('hana').closurePack.sendOptions.query({ id: pack });
    const v = await p.api('hana').closurePack.get.query({ projectId: p.qlr.project, id: pack });
    if (v.view !== 'manager') throw new Error('Hana manages QLR');
    await p.api('hana').closurePack.markSent.mutate({ id: pack, version: v.version, sentOn: '2027-03-10', share: ['sponsor'], recipients: [options.people[0]!.id] });
    for (const who of ['hana', 'salma', 'omar'] as const) {
      expect([who, await found(who)]).toEqual([who, [expect.objectContaining({ kind: 'document', id: pack, title: TITLE, sent: true, report: false, pack: true })]]);
    }
    expect(await found('yousef')).toEqual([]);
  });

  it('is counted by the portfolio as sent and awaiting an answer', async () => {
    const c = await closure();
    expect(c).toEqual({ closureDone: 2, closureTotal: 4, packsSent: 1, packsAnswered: 0, packsAccepted: 0 });
    expect(closureLines('en', c)).toEqual({ work: '2 of 4 done', packs: '1 given, 1 awaiting an answer' });
  });
});

describe('the party’s answer in “Since you last looked” (section 4.8)', () => {
  it('lists Salma’s acceptance for Hana and for Omar, the sponsor it was shared with, opening the pack; Yousef and Salma herself get no line of it', async () => {
    const lists = { hana: 'today', omar: 'sponsor_home', yousef: 'today', salma: 'today' } as const;
    // Each reader's list starts with their first visit, a day ago.
    for (const [who, space] of Object.entries(lists)) {
      await p.owner.query(
        `insert into last_seen (org_id, project_id, user_id, space, seen_at) values ($1, $2, $3, $4, now() - interval '1 day')
         on conflict (user_id, project_id, space) do update set seen_at = now() - interval '1 day', opened = '{}'`,
        [DEMO.org, p.qlr.project, DEMO.users[who as keyof typeof lists].id, space],
      );
    }
    p.day('2027-03-15');
    await p.api('salma').closurePack.answer.mutate({ projectId: p.qlr.project, id: pack, accept: true, reason: null });
    const answers = async (who: keyof typeof lists) => (await p.api(who).since.list.query({ projectId: p.qlr.project, space: lists[who] })).lines.filter((l) => l.kind === 'pack_answer');
    for (const who of ['hana', 'omar'] as const) {
      expect([who, await answers(who)]).toEqual([who, [expect.objectContaining({ kind: 'pack_answer', title: TITLE, answer: 'accepted', who: 'Salma Rahman', opens: { pack } })]]);
    }
    for (const who of ['yousef', 'salma'] as const) expect([who, await answers(who)]).toEqual([who, []]);
  });

  it('moves the portfolio’s closure counts: handover met, closure work 3 of 4, the pack accepted', async () => {
    const c = await closure();
    expect(c).toEqual({ closureDone: 3, closureTotal: 4, packsSent: 1, packsAnswered: 1, packsAccepted: 1 });
    expect(closureLines('en', c)).toEqual({ work: '3 of 4 done', packs: '1 given, 1 accepted' });
    // QLR is in Closing, so its stage's readiness is closure work itself.
    const counts = (await p.api('noura').portfolio.project.query({ projectId: p.qlr.project })).row.counts!;
    expect([counts.readyNow, counts.readyTotal]).toEqual([3, 4]);
  });
});
