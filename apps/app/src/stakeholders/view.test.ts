import { describe, expect, it } from 'vitest';
import type { DismissedGap, Item, OpenGap, StakeholderRow } from '../registers/data';
import { aheadOf, audiencesOf, headlineFor, leading, lessEngaged, placedOf, reaching, soonest, toDate, undatedAs, unplacedOf } from './view';

const TODAY = '2027-03-10';
const PARTIES = [
  { id: 'sarab', name: 'Sarab Systems', kind: 'internal' },
  { id: 'bayan', name: 'Bayan Hosting', kind: 'vendor' },
  { id: 'qamar', name: 'Qamar Health Cluster', kind: 'client' },
];
const item = (id: string, over: Partial<Item>) => ({ id, what: id, audiencePartyId: null, audiencePartyName: null, audienceGroup: null, frequency: null, kind: null, named: [], ...over }) as unknown as Item;
const gap = (id: string) => ({ check: 'party_not_reached', target: { kind: 'party', id }, key: id }) as unknown as OpenGap & DismissedGap;
const report = item('report', { audiencePartyId: 'qamar', frequency: 'Every two weeks', kind: 'report' });
const breach = item('breach', { audiencePartyId: 'qamar', frequency: 'Within 24 hours of becoming aware of it', kind: 'message' });
const standUp = item('stand-up', { audienceGroup: 'Delivery team', frequency: 'Daily', kind: 'meeting' });

describe('who is told what', () => {
  it('has every party outside our own, the client first, told or not; then the groups', () => {
    const rows = audiencesOf([standUp, report, breach, item('nobody', {})], PARTIES, { open: [gap('bayan')], dismissed: [] });
    expect(rows.map((r) => [r.party?.name ?? r.group, r.messages.map((m) => m.id), !!r.unplanned])).toEqual([
      ['Qamar Health Cluster', ['report', 'breach'], false],
      ['Bayan Hosting', [], true],
      ['Delivery team', ['stand-up'], false],
      [null, ['nobody'], false],
    ]);
  });

  it('puts first whom nothing is planned for, and no longer once somebody has said that nothing is needed', () => {
    const keys = (gaps: Parameters<typeof audiencesOf>[2]) => leading(audiencesOf([report], PARTIES, gaps)).map((a) => a.key);
    expect(keys(null)).toEqual(['bayan', 'qamar']);
    expect(keys({ open: [], dismissed: [gap('bayan')] })).toEqual(['qamar', 'bayan']);
  });

  it('keeps the answer that a party needs no message', () => {
    const [, bayan] = audiencesOf([report], PARTIES, { open: [], dismissed: [gap('bayan')] });
    expect(bayan).toMatchObject({ unplanned: null, unneeded: { key: 'bayan' } });
  });
});

describe('the next message', () => {
  const days = new Map([['report', '2027-03-24'], ['breach', null], ['stand-up', '2027-03-11']]);
  const nextOf = (i: Item) => days.get(i.id) ?? null;

  it('is the soonest that has a day', () => {
    expect(soonest([report, breach], nextOf)).toEqual({ item: report, on: '2027-03-24' });
    expect(soonest([breach], nextOf)).toBeNull();
  });

  it('says why there is no day: it waits for something to happen, for its first day, or nothing says when', () => {
    const notice = (i: Item) => i.id === 'breach';
    expect(undatedAs([breach], notice)).toBe('event');
    expect(undatedAs([breach, standUp], notice)).toBe('rhythm');
    expect(undatedAs([item('vague', {})], notice)).toBe('timing');
  });

  it('can be given a day only where it is a report without one', () => {
    expect(toDate([breach, report], () => null)).toBe(report);
    expect(toDate([breach, report], nextOf)).toBeNull();
    expect(toDate([standUp], () => null)).toBeNull();
  });

  it('is drawn on a line of days once two days near today have one', () => {
    expect(aheadOf([report, standUp, breach], nextOf, TODAY)?.map((d) => [d.on, d.items.map((i) => i.id)])).toEqual([
      ['2027-03-11', ['stand-up']],
      ['2027-03-24', ['report']],
    ]);
    expect(aheadOf([report], nextOf, TODAY)).toBeNull();
    expect(aheadOf([report, standUp], (i) => (i === report ? '2027-09-01' : '2027-03-11'), TODAY)).toBeNull();
  });
});

const person = (id: string, over: Partial<StakeholderRow>) => ({ id, partyId: 'qamar', person: { id, name: id }, quarter: null, ...over }) as unknown as StakeholderRow;

describe('the people', () => {
  it('stand in the order of what each asks of us, and whoever has no place stands apart', () => {
    const rows = [person('khalid', { quarter: 'watch' }), person('yousef', {}), person('rami', { quarter: 'keep_informed' }), person('salma', { quarter: 'manage_closely' })];
    expect(placedOf(rows).map((r) => r.id)).toEqual(['salma', 'rami', 'khalid']);
    expect(unplacedOf(rows, { me: [] }).map((r) => r.id)).toEqual(['yousef']);
  });

  it('don’t say of the reader that they have no place: whether they have one isn’t told to them', () => {
    const rows = [person('hana', {}), person('hana again', {}), person('yousef', {}), person('clinics', { person: null })];
    expect(unplacedOf(rows, { me: ['hana', 'hana again'] }).map((r) => r.id)).toEqual(['yousef', 'clinics']);
  });

  it('are reached by what goes to their party and by what names them', () => {
    const named = item('named', { named: [{ id: 'sami', name: 'Sami', onProject: true }] } as Partial<Item>);
    expect(reaching(person('salma', {}), [report, standUp, named]).map((i) => i.id)).toEqual(['report']);
    expect(reaching(person('sami', { partyId: 'sarab' }), [report, standUp, named]).map((i) => i.id)).toEqual(['named']);
  });
});

describe('someone’s part in the project', () => {
  const stands = (engagementNow: string | null, engagementWanted: string | null) => lessEngaged(person('salma', { assessment: { engagementNow, engagementWanted } } as Partial<StakeholderRow>));
  it('is less than we need only where a manager wrote down both, and the first is the lower', () => {
    expect(stands('medium', 'high')).toBe(true);
    expect(stands('high', 'high')).toBe(false);
    expect(stands('high', 'low')).toBe(false);
    expect(stands(null, 'high')).toBe(false);
    expect(lessEngaged(person('salma', { assessment: null }))).toBe(false);
  });
});

describe('the one large thing', () => {
  const at = { locale: 'en', today: TODAY } as const;
  const said = (h: { lines: readonly string[] }) => h.lines.join(' ').replaceAll('\u00a0', ' ');
  const of = (over: Partial<Parameters<typeof headlineFor>[1]>) => said(headlineFor(at, { manages: true, audiences: [], people: 0, messages: 0, ...over }));

  it('is how many parties no message is planned for, and the good news once there is none', () => {
    expect(of({ audiences: audiencesOf([], PARTIES, { open: [gap('qamar'), gap('bayan')], dismissed: [] }) })).toBe('No message planned for two parties');
    const hosting = item('hosting', { audiencePartyId: 'bayan' } as Partial<Item>);
    expect(of({ audiences: audiencesOf([report, hosting], PARTIES, { open: [], dismissed: [] }) })).toBe('Every party has a planned message');
  });

  it('never says that a party has a message where somebody said it needs none', () => {
    expect(of({ audiences: audiencesOf([report], PARTIES, { open: [], dismissed: [gap('bayan')] }) })).toBe('Everyone who needs a message has one');
    expect(of({ audiences: audiencesOf([], PARTIES, { open: [], dismissed: [gap('qamar'), gap('bayan')] }) })).toBe('No party needs a message from us');
  });

  it('is who has a stake, for whoever reads the page without keeping it, or what goes out with their name', () => {
    expect(of({ manages: false, people: 3 })).toBe('3 people have a stake in this');
    expect(of({ manages: false, messages: 1 })).toBe('One message goes out with your name');
    expect(of({ manages: false })).toBe('No stakeholders yet');
  });

  it('says of an archived project that nobody was recorded, since nobody is to come', () => {
    for (const manages of [true, false]) {
      expect(of({ manages, archived: true })).toBe('No stakeholders were recorded');
      expect(of({ manages, archived: true, people: 3 })).toBe('3 people have a stake in this');
    }
    expect(said(headlineFor({ ...at, locale: 'ar' }, { manages: true, audiences: [], people: 0, messages: 0, archived: true }))).toBe('لم يُسجَّل أي من أصحاب المصلحة');
  });

  it('says nothing of parties where there is nobody outside our own', () => {
    expect(of({ audiences: audiencesOf([standUp], [PARTIES[0]!], null), people: 4 })).toBe('4 people have a stake in this');
  });
});
