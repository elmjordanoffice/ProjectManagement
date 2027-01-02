import { describe, expect, it } from 'vitest';
import { emptyFields, ENTRY_STATUSES_3B, type RegisterKind } from '@almodeer/domain';
import type { OpenQuestion } from '../../matters/questions';
import type { Entry, Link } from '../data';
import { aheadOf, ANSWERS, cameOf, dateOf, groupsOf, lacksWho, openCounts, openFirst, ownDate, reviewAfter, showFrom, sourcesOf, stoneOf, tasksOf, tiedEntries, told, type Log } from './view';

const TODAY = '2027-03-10';
const yousef = { id: 'yousef', name: 'Yousef Karim', onProject: true };

function entry(id: string, kind: RegisterKind, over: Partial<Entry> = {}): Entry {
  return {
    id, kind, number: Number(id.slice(1)), label: id, title: id, description: null, owner: yousef, named: [], verifier: kind === 'assumption' ? yousef : null, onPerson: null,
    status: 'open', open: true, raisedOn: '2027-03-01', reviewOn: null, lastReviewedOn: null, closedOn: null, note: null,
    fields: { ...emptyFields(kind), ...(kind === 'risk' ? { likelihood: 3, impact: 3, response: 'A response.' } : kind === 'dependency' ? { direction: 'we_wait' } : {}) }, refs: [],
    state: 'confirmed', origin: 'manager', why: null, sharing: 'internal', version: 1, tags: [], scope: 'project', dueOn: null, pastItsDate: false, asksIfHeld: false,
    needsAttention: kind === 'risk' ? false : null, canSetStatus: true, ...over,
  } as Entry;
}

const link = (from: string, to: string, task = false): Link =>
  ({ id: `${from}-${to}`, relation: 'related', from: { type: 'register_entry', id: from, label: from }, to: { type: task ? 'plan_task' : 'register_entry', id: to, label: `Task ${to}` } }) as unknown as Link;

/** The hosting risk, the approval it waits for, two assumptions past their day, a risk with no date and a draft. */
const hosting = entry('R1', 'risk', { needsAttention: true });
const slips = entry('R2', 'risk');
const sponsor = entry('A1', 'assumption', { dueOn: '2027-01-10', pastItsDate: true, verifier: null, owner: null });
const data = entry('A3', 'assumption', { dueOn: '2027-06-07' });
const approval = entry('D1', 'dependency', { dueOn: '2027-03-15', owner: null });
const booking = entry('I1', 'issue', { dueOn: '2027-04-10' });
const draft = entry('A9', 'assumption', { state: 'draft', number: null, label: null, dueOn: '2027-01-01' });
const over = entry('R7', 'risk', { open: false, status: 'closed', dueOn: '2027-02-01' });
const log: Log = { today: TODAY, entries: [hosting, slips, sponsor, data, approval, booking, over], drafts: [draft], links: [link('R1', 'env', true), link('D1', 'env', true)], questions: [] };
const ids = (show: Parameters<typeof groupsOf>[0], of: Log = log) => groupsOf(show, of).map((g) => [g.id, ...g.entries.map((x) => x.entry.id)]);

describe('what the page shows', () => {
  it('opens the same entries from the addresses of the RAID log and its three logs', () => {
    expect([{}, { view: 'raid' }, { view: 'risks' }, { view: 'raid', filter: 'issues' }, { view: 'raid', filter: 'assumptions' }, { filter: 'dependencies' }, { show: 'relied' }, { show: 'other' }].map(showFrom)).toEqual(['all', 'all', 'risks', 'issues', 'relied', 'relied', 'relied', 'all']);
  });

  it('groups the entries by when each bites, drafts first and closed ones last', () => {
    expect(ids('all')).toEqual([['confirm', 'A9'], ['past', 'A1'], ['month', 'R1', 'D1', 'I1'], ['later', 'A3'], ['none', 'R2'], ['closed', 'R7']]);
    expect(ids('relied')).toEqual([['confirm', 'A9'], ['past', 'A1'], ['month', 'D1'], ['later', 'A3']]);
    expect(ids('issues')).toEqual([['month', 'I1']]);
    // Its work is done, so it waits for an answer and isn’t late.
    expect(ids('relied', { ...log, entries: [{ ...sponsor, pastItsDate: false, asksIfHeld: true }, data, approval], drafts: [] })).toEqual([['answer', 'A1'], ['month', 'D1'], ['later', 'A3']]);
  });

  it('has what came of a person’s own answer first among what waits to be confirmed', () => {
    const became = entry('I9', 'issue', { state: 'draft', number: null, label: null, origin: 'entry' });
    expect(ids('all', { ...log, drafts: [draft, became] })[0]).toEqual(['confirm', 'I9', 'A9']);
  });

  it('counts what is open and what needs attention, and drafts apart', () => {
    expect(openCounts('all', log)).toEqual({ all: 6, attention: 3, drafts: 1 });
    expect(openCounts('risks', log)).toEqual({ all: 2, attention: 1, drafts: 0 });
  });
});

describe('one entry', () => {
  it('stands red only past its date, amber where it needs attention, dashed before it is confirmed', () => {
    expect([sponsor, hosting, approval, slips, over, draft].map(stoneOf)).toEqual(['late', 'risk', 'risk', 'open', 'done', 'forecast']);
  });

  it('is short of who answers for it, and an assumption of who can check it', () => {
    expect([sponsor, approval, hosting, over].map(lacksWho)).toEqual(['verifier', 'owner', null, null]);
  });

  it('is tied to what waits on the same task, to a linked entry and to one in the same question', () => {
    expect(tiedEntries(hosting, log).map((e) => e.id)).toEqual(['D1']);
    expect(tiedEntries(slips, { ...log, links: [link('R2', 'I1')] }).map((e) => e.id)).toEqual(['I1']);
    const question = { key: 'q', entries: [{ id: 'R2' }, { id: 'A3' }] } as unknown as OpenQuestion;
    expect(tiedEntries(slips, { ...log, links: [], questions: [question] }).map((e) => e.id)).toEqual(['A3']);
    expect(tasksOf(hosting, [...log.links, link('R1', 'env', true)])).toEqual([{ id: 'env', name: 'Task env' }]);
  });

  it('says which of two entries came of the other, from the side of each', () => {
    const links = [{ ...link('R2', 'I1'), relation: 'became' }];
    expect([cameOf({ id: 'R2' }, { id: 'I1' }, links), cameOf({ id: 'I1' }, { id: 'R2' }, links), cameOf({ id: 'R2' }, { id: 'I1' }, [link('R2', 'I1')])]).toEqual(['became', 'came', null]);
  });

  it('says a source once: not again where its question already stands as a way there', () => {
    const [noDate, comment] = [{ kind: 'finding', id: 'f1', label: 'No date for the approval' }, { kind: 'comment', id: 'c1', label: 'Comment of 4 March 2027' }] as Entry['refs'];
    const raised = { ...hosting, refs: [noDate!, comment!] };
    const asked = (question: { text: string } | null) => ({ questions: [{ key: 'q', question, findings: [{ id: 'f1', title: 'No date for the approval' }], entries: [{ id: 'R1' }] }] as unknown as OpenQuestion[] });
    expect(sourcesOf(raised, log)).toEqual([noDate, comment]);
    expect(sourcesOf(raised, asked(null))).toEqual([comment]);
    // The question is put in words of its own there, so what it came from is still said.
    expect(sourcesOf(raised, asked({ text: 'When will it be approved?' }))).toEqual([noDate, comment]);
  });

  it('bites on the day what it waits for is needed, before the day it is reviewed', () => {
    expect(dateOf({ ...hosting, dueOn: '2027-03-12' }, log)).toEqual({ on: '2027-03-15', for: 'act', by: approval });
    expect(dateOf({ ...booking }, log)).toEqual({ on: '2027-04-10', for: 'review', by: null });
    const met = { ...log, entries: log.entries.map((e) => (e.id === 'D1' ? { ...e, open: false } : e)) };
    expect(dateOf(hosting, met)).toEqual({ on: null, for: 'review', by: null });
    expect(dateOf({ ...approval, fields: { ...approval.fields, direction: 'they_wait' } as Entry['fields'] }, log).for).toBe('give');
  });

  it('says the days to its date as its large thing, within six weeks or past it', () => {
    const at = (e: Entry) => aheadOf(e, dateOf(e, log), TODAY);
    expect([hosting, sponsor, approval, booking].map(at)).toEqual([{ form: 'left', n: 5 }, { form: 'checkOver', n: 59 }, { form: 'needLeft', n: 5 }, { form: 'reviewLeft', n: 31 }]);
    expect([data, slips, over, draft].map(at)).toEqual([null, null, null, null]);
    expect(at({ ...approval, dueOn: TODAY })).toEqual({ form: 'needToday', n: 0 });
    expect(at({ ...data, asksIfHeld: true })).toEqual({ form: 'held', n: 0 });
  });

  it('opens the one asked for, or beside the list what bites first', () => {
    const groups = groupsOf('all', { ...log, drafts: [] });
    expect([openFirst('R2', groups, true), openFirst(undefined, groups, true), openFirst(undefined, groups, false), openFirst(undefined, [], true)]).toEqual(['R2', 'A1', null, null]);
  });

  it('moves a risk that is still likely to the next report, keeps a review still to come, and asks where there is neither', () => {
    expect([reviewAfter({ reviewOn: null }, '2027-03-24', TODAY), reviewAfter({ reviewOn: '2027-03-15' }, null, TODAY), reviewAfter({ reviewOn: '2027-03-01' }, null, TODAY), reviewAfter({ reviewOn: null }, null, TODAY)]).toEqual(['2027-03-24', '2027-03-15', null, null]);
  });

  it('keeps its own date in the field its kind has, and says only what is written', () => {
    expect([ownDate({ ...hosting, reviewOn: '2027-03-12' }), ownDate({ ...approval, fields: { ...approval.fields, neededBy: '2027-03-15' } as Entry['fields'] }), ownDate(sponsor)]).toEqual(['2027-03-12', '2027-03-15', null]);
    expect([told(hosting, 'response'), told({ ...hosting, fields: { ...hosting.fields, response: ' ' } as Entry['fields'] }, 'response'), told(hosting, 'cause')]).toEqual(['A response.', null, null]);
    expect(Object.entries(ANSWERS).every(([kind, all]) => (all as readonly string[]).every((s) => s === 'still' || (ENTRY_STATUSES_3B[kind as RegisterKind] as readonly string[]).includes(s)))).toBe(true);
  });
});
