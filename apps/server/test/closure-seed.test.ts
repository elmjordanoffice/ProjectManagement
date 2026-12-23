/**
 * The closure pack on the Qamar patient portal as seeded (docs/closure-and-portfolio.md gate item 1): its card
 * shows under Closing because no space is locked by stage, and preparing a pack for Qamar Health Cluster works
 * on a project whose archive holds nothing that can be handed over yet. The seed's contract and annex are shared
 * with Qamar but have no stored file, so "What goes in" offers neither: it offers only what picking takes.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { startLiving, stopLiving, type Living } from './living-setup';

let l: Living;
beforeAll(async () => {
  l = await startLiving();
}, 240_000);
afterAll(() => stopLiving(l));

describe('a closure pack on QPP as seeded', () => {
  it('prepares Pack 1 for Qamar with its six milestones and nothing offered that picking would refuse', async () => {
    const card = await l.api('layla').closurePack.card.query({ projectId: DEMO.project });
    expect(card.parties).toEqual([{ id: DEMO.partyClient, name: 'Qamar Health Cluster' }]);
    const { id } = await l.api('layla').closurePack.prepare.mutate({ projectId: DEMO.project, partyId: DEMO.partyClient });
    const pack = await l.api('layla').closurePack.get.query({ projectId: DEMO.project, id });
    if (pack.view !== 'manager') throw new Error('Layla manages QPP');
    expect([pack.number, pack.state, pack.counts]).toEqual([1, 'draft', { items: 0, milestones: 6, done: 1, flags: 0 }]);
    const offers = await l.api('layla').closurePack.offers.query({ id });
    expect(offers.offers.map((o) => o.id)).not.toContain(DEMO.docContract);
    expect(offers.offers.map((o) => o.id)).not.toContain(DEMO.docAnnex);
  });
});
