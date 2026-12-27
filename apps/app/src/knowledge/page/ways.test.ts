import { describe, expect, it } from 'vitest';
import type { LibraryItem, OrgLesson } from '../data';
import { EMPTY, fieldsOf, found, lacks, lengthOf, linesOf, narrowed, near, newest, sameTitle, saysMore, stepOf, tagsOf, thingsOf, waysToNarrow, WHOLE, withAdvice, withoutAdvice, worstFirst, type Touch } from './ways';

const touch = (of: Partial<Touch>): Touch => ({ entryId: 'e', kind: 'risk', label: 'R-1', title: 'A risk', owner: null, dueOn: null, version: 1, ...of });
const HANA = { personId: 'h', name: 'Hana Aziz' };
const cost = (amountMinor: number, kind: 'cost' | 'saving' = 'cost', currency = 'SAR') => ({ kind, amountMinor, currency, how: null });

const lesson = (of: Partial<OrgLesson>): OrgLesson => ({
  id: '1', projectId: 'p', projectName: 'Qamar lab results app', projectCode: 'QLR', clients: ['Qamar Health Cluster'], approach: 'step_by_step', title: 'Hosting approval took seven weeks',
  whatHappened: 'It was late.', learned: null, nextTime: null, costOrSaving: null, digits: 2, tags: ['hosting'], recordedOn: '2026-11-23', stage: 'executing', ...of,
});
const item = (of: Partial<LibraryItem>): LibraryItem => ({
  id: '9', kind: 'guide', title: 'Getting a hosting environment approved', body: 'Send the form.', answer: 'Send the form.', fields: {}, tags: ['hosting', 'approvals'], keeper: { id: 'h', name: 'Hana Aziz' }, keeperLeft: false,
  reviewOn: null, lastCheckedOn: null, status: 'published', due: false, asked: null, canEdit: false, version: 1, ...of,
});

describe('a risk made of a lesson', () => {
  it('isn’t called what happened in the other project, however that is written again', () => {
    const lesson = 'Hosting approval took seven weeks, not ten working days.';
    expect(sameTitle(' hosting approval took seven weeks,  not ten working days', lesson)).toBe(true);
    expect(sameTitle('استغرقت الموافقة سبعة أسابيع', 'استغرقت الموافقه سبعه اسابيع.')).toBe(true);
    expect(sameTitle(`It could happen here too: ${lesson}`, lesson)).toBe(false);
  });
});

describe('what happened, on a lesson’s own page', () => {
  it('stands there only where it adds to what the page has said', () => {
    const title = 'Hosting approval took seven weeks.';
    expect(saysMore('hosting approval took seven weeks', title, null)).toBe(false);
    expect(saysMore('Qamar approved the environment seven weeks after our request.', title)).toBe(true);
    expect([saysMore(null, title), saysMore('  ', title)]).toEqual([false, false]);
  });
});

describe('a lesson’s advice in a risk that is here already', () => {
  const [ours, advice] = ['Ask the client’s IT office for a date.', 'Send the hosting form in week one.'];
  it('stands after what the risk says, once, and leaves with nothing else', () => {
    const both = withAdvice(ours, advice);
    expect(both).toBe(`${ours}\n${advice}`);
    expect(withAdvice(both, advice)).toBe(both);
    expect([withAdvice('', advice), withoutAdvice(advice, advice)]).toEqual([advice, '']);
    expect(withoutAdvice(`${both}\nHana calls on Sunday.`, advice)).toBe(`${ours}\nHana calls on Sunday.`);
  });
});

describe('what a lesson that fits asks for', () => {
  it('an owner, for the nearest record that has none', () => {
    const [late, soon] = [touch({ entryId: 'late', dueOn: '2027-05-01' }), touch({ entryId: 'soon', kind: 'dependency', dueOn: '2027-03-15' })];
    expect(stepOf([touch({ owner: HANA }), late, soon], cost(1))).toEqual({ is: 'owner', of: soon });
    expect(stepOf([touch({ entryId: 'undated' }), late], null)).toMatchObject({ of: { entryId: 'late' } });
  });
  it('a risk, where nothing here covers it and it went wrong', () => {
    expect(stepOf([], cost(1))).toEqual({ is: 'risk' });
    expect(stepOf([], null)).toEqual({ is: 'risk' });
  });
  it('only an answer, where somebody owns what it is about, and for something that worked', () => {
    expect(stepOf([touch({ owner: HANA })], cost(1))).toEqual({ is: 'useful' });
    expect(stepOf([], cost(1, 'saving'))).toEqual({ is: 'useful' });
  });
});

describe('the lessons side by side', () => {
  it('puts the worst cost first, then what saved, then those with no amount as they came', () => {
    const of = [{ id: 'a', c: null }, { id: 'b', c: cost(90, 'saving') }, { id: 'c', c: cost(5) }, { id: 'd', c: null }, { id: 'e', c: cost(40) }];
    expect(worstFirst(of, (x) => x.c).map((x) => x.id)).toEqual(['e', 'c', 'b', 'a', 'd']);
  });
  it('draws each on one scale, and never against another currency', () => {
    const all = [cost(6400), cost(1600, 'saving'), cost(90000, 'cost', 'JOD'), null];
    expect(lengthOf(cost(6400), all)).toBe(1);
    expect(lengthOf(cost(1600, 'saving'), all)).toBe(0.25);
    expect(lengthOf(cost(90000, 'cost', 'JOD'), all)).toBe(1);
  });
});

describe('finding', () => {
  const all = thingsOf([lesson({}), lesson({ id: '2', title: 'Arabic test scripts came late', tags: ['Testing'], recordedOn: '2026-11-24' })], [item({}), item({ id: '8', kind: 'term', title: 'Go-live', tags: [], fields: { english: 'Go-live', arabic: 'التَّشغيل' } }), item({ id: '7', kind: 'contact', title: 'Khalid Mansour', fields: { organisation: 'Qamar Health Cluster', phone: null }, tags: ['Hosting'] })]);
  const ids = (words: string, tag: string | null = null) => found(all, words, tag).map((t) => t.id);
  it('holds every word that was typed, in either language, whatever its marks', () => {
    expect(ids('hosting')).toEqual(['1', '9', '7']);
    expect(ids('weeks hosting')).toEqual(['1']);
    expect(ids('التشغيل')).toEqual(['8']);
    expect(ids('zebra')).toEqual([]);
  });
  it('by a tag, however it was written', () => expect(ids('', 'hosting')).toEqual(['1', '9', '7']));
  it('offers each tag once, the most used first', () => expect(tagsOf(all)).toEqual(['hosting', 'approvals', 'Testing']));
  it('puts the newest first', () => {
    expect(newest(all.filter((t) => t.is === 'lesson')).map((t) => t.id)).toEqual(['2', '1']);
    expect(newest(all.filter((t) => t.is !== 'lesson')).map((t) => t.id)).toEqual(['9', '8', '7']);
  });
  it('finds what shares a lesson’s tags, and names only the tags that are shared', () => {
    const { things, tags } = near(all, { id: '1', tags: ['hosting', 'approvals', 'forms'] });
    expect(things.map((t) => t.id)).toEqual(['9', '7']);
    expect(tags).toEqual(['hosting', 'approvals']);
  });
});

describe('fewer lessons', () => {
  const of = [lesson({}), lesson({ id: '2', projectId: 'q', projectName: 'Wadi', clients: ['Wadi'], stage: 'planning' }), lesson({ id: '3', stage: null })];
  it('offers only what they differ by', () => {
    const ways = waysToNarrow(of);
    expect(ways.projects.map((p) => [p.name, p.count])).toEqual([['Qamar lab results app', 2], ['Wadi', 1]]);
    expect(ways.stages).toEqual(['planning', 'executing']);
    expect(ways.approaches).toEqual([]);
    expect(waysToNarrow([lesson({})])).toEqual({ projects: [], clients: [], stages: [], approaches: [] });
  });
  it('keeps those that match all of it', () => {
    expect(narrowed(of, WHOLE)).toHaveLength(3);
    expect(narrowed(of, { ...WHOLE, project: 'p', stage: 'executing' }).map((l) => l.id)).toEqual(['1']);
  });
});

describe('an item as it is typed', () => {
  it('says what it still needs', () => {
    expect(lacks('term', { ...EMPTY, english: 'Handover' }, false)).toEqual(['arabic', 'meaning']);
    expect(lacks('template_file', { ...EMPTY, title: ' ' }, true)).toEqual(['title']);
    expect(lacks('guide', { ...EMPTY, title: 'A', body: 'B' }, false)).toEqual([]);
  });
  it('is sent with only its own kind’s fields, an empty one as nothing', () => {
    expect(fieldsOf('contact', { ...EMPTY, organisation: ' Qamar ', askAbout: 'Hosting', phone: ' ' }, null)).toEqual({ organisation: 'Qamar', roleTitle: null, email: null, phone: null, askAbout: 'Hosting' });
    expect(fieldsOf('guide', EMPTY, null)).toEqual({});
  });
  it('a guide is read by its lines', () => {
    expect(linesOf('First.\n\n# What to send\n- The dates\n• The names')).toEqual([
      { as: 'text', text: 'First.' }, { as: 'heading', text: 'What to send' }, { as: 'item', text: 'The dates' }, { as: 'item', text: 'The names' },
    ]);
  });
});
