import { describe, expect, it } from 'vitest';
import { composeEdge, composeScope, requestStones, standingRequest, type ScopeReads } from './compose';
import { byHand, check, contract, dates, deliverables, deliveredWork, excusedGap, gaps, handedOver, item, ITEMS, keyOf, linked, openGap, reads, request, TEST, TITLE, TODAY } from './test/qamar';

const one = (seen: ReturnType<typeof composeScope>, id: string) => seen.deliverables.find((x) => x.id === id)!;

describe('composeScope', () => {
  const start = composeScope(reads());

  it('offers the contract’s test to the releases that it is about, and to nothing else', () => {
    expect(start.tests.map(({ words, at, for: about }) => [words, at?.clause, about.map(({ id }) => id)])).toEqual([[TEST, '7.2', ['uat', 'production']]]);
    expect(start.deliverables.map(({ test }) => test?.clause ?? null)).toEqual([null, '7.2', '7.2', null, null]);
    expect(start.lacking).toBe(5);
    expect(start.notBegun).toBe(true);
  });

  it('gives each its clause, its milestone and the share of the fee due with it', () => {
    expect(start.deliverables.map(({ at, work, fee }) => [at?.clause, work?.name, work?.linked, work?.on, work?.or, work?.late, fee])).toEqual([
      ['4.2', 'Solution design accepted', false, '2027-03-07', null, 3, 20],
      ['4.3', 'Release for user acceptance testing', false, '2027-06-15', '2027-06-22', 0, 30],
      ['4.1', 'Go-live', false, '2027-08-31', null, 0, 30],
      ['4.1', 'Train forty client staff as trainers', false, '2027-07-18', null, 0, 0],
      ['4.1', 'Hand over and close the project', false, '2027-09-26', null, 0, 0],
    ]);
  });

  it('gives a milestone’s day as the contract does where it is a day off, and counts how late it is from the working day', () => {
    const off = { on: '2027-03-06', by: '2027-03-04', holiday: false };
    const plan = [{ id: 'm-design', name: 'Solution design accepted', milestone: true, summary: false, deadlines: [{ date: off.by, clause: '4.2' }], off, due: off.by, late: true, delivered: null }];
    const { work } = one(composeScope(reads({ tasks: plan as unknown as ScopeReads['tasks'] })), 'design');
    expect(work).toMatchObject({ on: off.by, or: null, off, late: 6 });
    expect(one(start, 'design').work).not.toHaveProperty('off');
  });

  it('stops offering a test to the one whose check carries it, and offers it no more once all of them do', () => {
    const carried = (id: string, state: 'confirmed' | 'draft') => check(`c-${id}`, id, TEST, 'not_checked', { criterion: TEST.slice(0, 200), state });
    const half = composeScope(reads({ checks: { canManage: true, checks: [carried('uat', 'confirmed')], drafts: [] } }));
    expect(half.tests.flatMap(({ for: about }) => about.map(({ id }) => id))).toEqual(['production']);
    expect(half.lacking).toBe(4);
    expect(half.notBegun).toBe(false);
    const all = composeScope(reads({ checks: { canManage: true, checks: [carried('uat', 'confirmed')], drafts: [carried('production', 'draft')] } }));
    expect(all.tests).toEqual([]);
    expect(all.drafts).toHaveLength(1);
  });

  it('doesn’t count one that someone said needs no criteria, and keeps the reason with its name and day', () => {
    const seen = composeScope(reads({ gaps: gaps([excusedGap('training', 'The trainers sign for them')]) }));
    expect(seen.lacking).toBe(4);
    expect(one(seen, 'training').excused).toEqual({ reason: 'The trainers sign for them', by: 'Layla Haddad', on: '2027-03-09' });
    expect(one(seen, 'training').needs).toEqual(['delivered', 'accepted']);
    const release = composeScope(reads({ gaps: gaps([excusedGap('uat', 'Agreed with the client')]) }));
    expect(release.excused).toBe(1);
    expect(release.tests.flatMap(({ for: about }) => about.map(({ id }) => id))).toEqual(['production']);
  });

  it('isn’t late once it was handed over, and is again when it came back with defects', () => {
    const design = deliverables({ design: linked('design', { deliveredOn: '2027-03-09', reviewEnds: '2027-03-23' }) });
    const waits = composeScope(reads({ deliverables: design, tasks: deliveredWork('design', '2027-03-09'), deliveries: [handedOver('m-design', 'delivered')] }));
    expect(one(waits, 'design')).toMatchObject({ returned: false, work: { late: 0, linked: true, delivered: { on: '2027-03-09', daysAfter: 2, to: 'client' } } });
    const back = composeScope(reads({ deliverables: design, deliveries: [handedOver('m-design', 'defects')] }));
    expect(one(back, 'design')).toMatchObject({ returned: true, work: { late: 3, delivered: null } });
  });

  it('says what was delivered, though the contract gave no deliverable to list', () => {
    const none = composeScope(reads({ items: [], deliverables: { ...deliverables(), deliverables: [] }, deliveries: [handedOver('m-design', 'deemed')] }));
    expect([none.deliverables, none.found, none.handed]).toEqual([[], 0, [{ name: 'Solution design accepted', on: '2027-03-01', status: 'deemed', acceptedOn: '2027-03-09' }]]);
  });

  it('knows that the milestone only suggested for one was delivered and waits', () => {
    const { steps, work } = one(composeScope(reads({ tasks: deliveredWork('design', '2027-03-09') })), 'design');
    expect([steps.deliverable.deliveredOn, work]).toMatchObject([null, { linked: false, late: 0, delivered: { on: '2027-03-09' } }]);
  });

  it('says how many checks were open when it was accepted, until someone says that this is fine', () => {
    const accepted = reads({
      deliverables: deliverables({ design: linked('design', { deliveredOn: '2027-03-01', acceptedOn: '2027-03-09' }) }),
      checks: { canManage: true, checks: [check('c-1', 'design', 'Reviewed by the clinical lead')], drafts: [] },
    });
    expect(one(composeScope({ ...accepted, gaps: gaps([], [openGap('design', 1)]) }), 'design')).toMatchObject({ openWhenAccepted: 1, openFine: null });
    expect(composeScope(accepted).accepted).toBe(1);
  });

  it('knows the link a person made, which can be taken off, from the one the contract’s rule holds', () => {
    const links = [{ id: 'link-1', relation: 'related', from: { type: 'deliverable', id: null, key: keyOf('design'), label: 'What the contract called it when it was linked' }, to: { type: 'plan_task', id: 'm-design', label: 'Solution design accepted' } }];
    const seen = composeScope(reads({ deliverables: deliverables({ design: linked('design'), production: linked('production') }), links: links as never }));
    expect(one(seen, 'design').work?.linkId).toBe('link-1');
    expect(one(seen, 'production').work?.linkId).toBeNull();
  });

  it('reads the rule for an answer from the one a manager confirmed, and says what silence means only then', () => {
    expect(start.way).toMatchObject({ within: { n: 10, unit: 'working_days' }, at: { clause: '7.1' }, written: true, silence: { clause: '7.3' }, every: [] });
    const unconfirmed = composeScope(reads({ dates: dates(false) })).way;
    expect(unconfirmed).toMatchObject({ within: { n: 10, unit: 'working_days' }, at: { clause: '7.1' }, silence: null });
    expect(unconfirmed.every.map(({ at }) => at?.clause)).toEqual(['7.3']);
  });

  it('takes one that somebody added by hand like any other, with the day that it gives and no clause', () => {
    const typed = ITEMS.map((fact) => (fact.id === 'training' ? byHand(fact, { fields: { title: 'Training materials', dueDate: '2027-07-01', dueRule: null, description: null } }) : fact));
    const seen = composeScope(reads({ items: typed }));
    expect([one(seen, 'training').at, one(seen, 'training').due, one(seen, 'training').fact?.added]).toEqual([null, '2027-07-01', { by: 'Layla Haddad', on: '2027-03-04' }]);
    expect(seen.deliverables.map(({ id }) => id)).toEqual(start.deliverables.map(({ id }) => id));
    expect(seen.lacking).toBe(start.lacking);
    expect([one(seen, 'uat').at?.clause, one(seen, 'uat').due, one(seen, 'uat').fact?.added]).toEqual(['4.3', null, null]);
  });

  it('leaves out what nobody confirmed, and says how many were found', () => {
    const found = composeScope(reads({ deliverables: { ...deliverables(), deliverables: [] }, items: ITEMS.map((fact) => ({ ...fact, reviewStatus: 'proposed' as const })), dates: dates(false) }));
    expect(found).toMatchObject({ deliverables: [], tests: [], found: 5, way: { within: null, every: [] } });
  });
});

describe('composeEdge', () => {
  it('quotes what is outside, names the paper that is missing, and finds the clauses a request follows', () => {
    const edge = composeEdge(ITEMS, dates(), [TITLE], contract);
    expect(edge.outside.map(({ clause }) => clause)).toEqual(['2.4']);
    expect(edge).toMatchObject({ missing: 'Annex A', read: true, within: { n: 10, unit: 'working_days' }, weighAt: { clause: '10.1' }, signAt: { clause: '10.2' } });
  });
  it('misses nothing once the paper is here, and gives no clause that no rule names', () => {
    expect(composeEdge(ITEMS, dates(false), [TITLE, 'Annex A: technical interfaces'], contract)).toMatchObject({ missing: null, within: null, weighAt: null, signAt: null });
    expect(composeEdge([item('scope', 'out-2', '2.4', 'is outside', { boundary: 'excluded', statement: 'x' }, 'proposed')], dates(), [], null)).toMatchObject({ outside: [], read: false });
  });
});

describe('a request', () => {
  it('has a stone for each step that it goes through', () => {
    const stones = (status: Parameters<typeof request>[2]) => requestStones(request(1, 'x', status), TODAY).join(' ');
    expect(stones({ status: 'assessing' })).toBe('done open open open');
    expect(stones({ status: 'assessing', assessBy: '2027-03-09' })).toBe('done late open open');
    expect(stones({ status: 'waiting' })).toBe('done done open open');
    expect(stones({ status: 'sent' })).toBe('done done done open');
    expect(stones({ status: 'signed' })).toBe('done done done done');
    expect(stones({ status: 'in_scope' })).toBe('done done done');
  });
  it('stands on the page when it was just recorded, or when it is due first of those that wait', () => {
    const log = [request(1, 'a', { status: 'signed' }), request(2, 'b', { assessBy: null }), request(3, 'c', { assessBy: '2027-03-20' }), request(4, 'd')];
    expect(standingRequest(log, null)?.number).toBe(3);
    expect(standingRequest(log, 'request-4')?.number).toBe(4);
    expect(standingRequest(log, 'request-1')?.number).toBe(3);
    expect(standingRequest(log.slice(0, 1), null)).toBeNull();
  });
});
