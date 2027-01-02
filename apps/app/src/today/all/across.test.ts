import { describe, expect, it } from 'vitest';
import type { Matter, NotHeardLine, TodayDigest } from '@almodeer/domain';
import { allDayWords, ar, dayWords, en, type Locale } from '@almodeer/i18n';
import type { Visit } from '../visit';
import { beganThisWeek, comesNext, placeOf, rowActs, rowFact, rowSaid, silences, silenceSaid, together, visitOf, waitedOn, type RowAt } from './across';

const TODAY = '2027-03-10';
const at = (locale: Locale): RowAt => ({ locale, m: locale === 'ar' ? ar : en, today: TODAY, say: dayWords(locale, TODAY), all: allDayWords(locale, TODAY) });
const strip = (s: string) => s.replace(/[\u2066-\u2069\u200e\u200f]/g, '').replaceAll('\u00a0', ' ');

const matter = (kind: Matter['kind'], over: object = {}) => ({ kind, key: kind, state: 'open', on: null, parts: [kind], ...over }) as unknown as Matter;
const late = matter('late', { state: 'late', on: '2027-02-10', tasks: [{ taskId: 'design', name: 'Design', daysLate: 28, milestone: false, askedOn: null, owners: [{ name: 'Yousef Karim' }] }] });
const questions = matter('questions', { key: 'questions:qamar', on: '2027-03-15', person: { name: 'Salma Rahman' }, questions: [{ key: 'q1' }, { key: 'q2' }] });
const review = matter('sprint', { key: 'review', on: '2027-03-11', card: { kind: 'review_and_retrospective', number: 4, on: '2027-03-11' } });
const replan = matter('replan', { replan: { plannedBeforeToday: 8, keyDate: { name: 'Go-live', before: '2027-09-16', after: '2027-09-26' } } });

const stone = (name: string, due: string, goLive = false) => ({ taskId: name, name, due, otherDue: null, source: 'Annex B, M3', goLive });
const apart = matter('unlinked', { milestones: [stone('Design accepted', '2027-04-30'), stone('Service in use', '2027-08-31', true)] });

/** Work that nobody has, as the server names it: the work alone, and nobody. */
const free = (name: string, over: object = {}) => ({ taskId: name, name, start: TODAY, begun: false, waits: false, daysLate: 0, ...over });
const nobodys = (...work: ReturnType<typeof free>[]) => matter('unassigned', { on: TODAY, work });

const visit = (shown: Matter[], settled: string[] = []): Visit =>
  ({ shown, open: shown, questions: [], done: settled.map((key) => ({ key })), isOpen: () => true, settled: (key: string) => settled.includes(key), gone: (key: string) => settled.includes(key), of: (key: string) => key, act: async (key: string) => key }) as unknown as Visit;

describe('several projects in one list', () => {
  it('reads late, then dated, then any day, and keeps two projects’ matters of one name apart', () => {
    const list = together([
      { projectId: 'qpp', matters: [late, questions, replan] },
      { projectId: 'wgr', matters: [late, review] },
    ]);
    expect(list.map((m) => m.key)).toEqual(['qpp/late', 'wgr/late', 'wgr/review', 'qpp/questions:qamar', 'qpp/replan']);
    expect(list.map((m) => placeOf(m.key))).toContainEqual({ projectId: 'qpp', key: 'questions:qamar' });
    expect(list.find((m) => m.kind === 'questions')).toMatchObject({ questions: [{ key: 'qpp/q1' }, { key: 'qpp/q2' }] });
  });

  it('gives each project its own matters by their own keys, and what it does lands on them', async () => {
    const own = visitOf(visit(together([{ projectId: 'qpp', matters: [late, questions] }, { projectId: 'wgr', matters: [late] }]), ['wgr/late']), 'wgr');
    expect(own.shown.map((m) => m.key)).toEqual(['late']);
    expect([own.settled('late'), own.settled('review')]).toEqual([true, false]);
    expect(own.of('late')).toBe('wgr/late');
    expect(await own.act('late', async () => null)).toBe('wgr/late');
    // What was done is told on its own project's page alone.
    expect([own.gone('late'), own.gone('review'), own.done.map((one) => one.key)]).toEqual([true, false, ['late']]);
  });

});

describe('a matter as a row', () => {
  const said = (m: Matter, locale: Locale = 'en') => {
    const { name, notes } = rowSaid(m, at(locale));
    return [name, ...notes.map((n) => n.words)].map(strip);
  };

  it('says the next thing and which record it is about', () => {
    expect(said(review)).toEqual(['Record the review of Sprint 4', 'Ends tomorrow']);
    expect(said(replan)).toEqual(['Move 8 tasks still planned before today', 'Planned go-live: 26 September']);
    expect(said(late)).toEqual(['Design', 'Yousef Karim', '28 days late']);
    const two = (askedOn: string | null) => ({ tasks: [3, 9].map((daysLate) => ({ taskId: `${daysLate}`, daysLate, milestone: false, askedOn })) });
    expect([said(matter('late', { state: 'late', ...two(null) })), said(matter('late', { state: 'late', ...two(TODAY) }))].map(([, ...notes]) => notes)).toEqual([['9 days late'], ['9 days late', 'Asked today']]);
    expect(said(apart)).toEqual(['2 contract milestones have no work before them yet', 'Design accepted and Service in use']);
    const beyond = (name: string) => ({ ...stone(name, '2027-06-15'), planned: '2027-08-03', daysAfter: 49 });
    expect(said(matter('past_contract', { milestones: [beyond('Beta version')] }))).toEqual(['The plan goes past one contract date', 'Beta version', 'Planned for 3 August, 49 days late']);
    expect(said(matter('past_contract', { milestones: [beyond('Beta version'), beyond('User guide')] }))).toEqual(['The plan goes past 2 contract dates', 'Beta version and User guide']);
    expect(said(matter('unlinked', { milestones: [stone('Service in use', '2027-08-31', true)] }))).toEqual(['No work leads to go-live yet', 'Due 31 August']);
    const past = matter('unlinked', { state: 'late', on: '2027-03-07', milestones: [stone('Design accepted', '2027-03-07')] });
    expect([said(past), said(past, 'ar')]).toEqual([['No work leads to Design accepted yet', '3 days late'], ['لا عمل يوصل إلى Design accepted بعد', 'متأخر 3 أيام']]);
    expect(said(nobodys(free('Test the sign-in'), free('Train the clinics')))).toEqual(['2 tasks need someone on them now', 'Test the sign-in', 'Train the clinics']);
    expect(said(nobodys(...['One', 'Two', 'Three', 'Four', 'Five'].map((name) => free(name)))).slice(1)).toEqual(['One', 'Two', 'Three', 'and 2 more']);
    expect(said(nobodys(free('Test the sign-in')))).toEqual(['One task needs someone on it now', 'Test the sign-in', 'Starts today']);
    const stands = (locale: Locale) => [{ start: '2027-03-04' }, { begun: true }, { start: '2027-03-04', waits: true }, { daysLate: 3, waits: true }].map((over) => said(nobodys(free('Test', over)), locale).at(-1));
    expect(stands('en')).toEqual(['Should have started 4 Mar', 'In progress', 'Waiting', '3 days late']);
    expect(stands('ar')).toEqual(['كان بدؤها مقررًا في 4 مارس', 'قيد التنفيذ', 'بانتظار غيرها', 'متأخرة 3 أيام']);
    expect(said(matter('look_back', { decision: { question: 'One workshop, or comments?', decidedOn: '2027-02-24' } }))).toEqual(['How did a decision turn out?', 'One workshop, or comments?']);
    expect(said(review, 'ar')).toEqual(['تسجيل مراجعة الدورة 4', 'تنتهي غدًا']);
    // What may still be changed before the moment comes is said in place of its day; once the day has passed, the day is.
    expect(said(matter('sprint', { card: { kind: 'review_and_retrospective', number: 4, on: '2027-03-11', undone: { amount: 9, unit: 'points' } } }))).toEqual(['Record the review of Sprint 4', '9 points left']);
    expect(said(matter('sprint', { card: { kind: 'review_and_retrospective', number: 4, on: '2027-03-08', undone: { amount: 9, unit: 'points' } } }))).toEqual(['Record the review of Sprint 4', 'Ended on 8 March']);
    expect(said(matter('sprint', { card: { kind: 'close_sprint', number: 4 } }))).toEqual(['Close Sprint 4', 'Its days are over']);
    expect(said(matter('sprint', { card: { kind: 'plan_sprint', number: 5, on: '2027-03-14', unestimated: 3 } }))[1]).toBe('3 of the first items have no estimate');
  });

  it('has one fact under its name in the list, and never what its day at the end says already', () => {
    const fact = (m: Matter, locale: Locale = 'en') => {
      const of = rowFact(m, at(locale));
      return of && strip(of.words);
    };
    expect([fact(matter('look_back', { decision: { question: 'One workshop, or comments?', decidedOn: '2027-02-24' } })), fact(matter('look_back', { decision: { question: 'One workshop?', decidedOn: null } }))]).toEqual(['Decided 24 February', null]);
    expect([fact(questions), fact(questions, 'ar')]).toEqual(['First needed in 5 days', 'أولها مطلوب بعد 5 أيام']);
    expect(rowFact(questions, at('en'), false)).toBeNull();
    const sprint = (on: string, over: object = {}) => fact(matter('sprint', { on, card: { kind: 'review_and_retrospective', number: 4, on, ...over } }));
    expect([sprint('2027-03-11'), sprint(TODAY), sprint('2027-03-14'), sprint('2027-03-08'), sprint('2027-03-11', { undone: { amount: 9, unit: 'points' } })]).toEqual([null, null, 'Ends on Sunday', 'Ended on 8 March', '9 points left']);
    expect([fact(late), fact(replan)]).toEqual(['Yousef Karim', 'Planned go-live: 26 September']);
    const own = { state: 'late', commitment: { taskId: 't', name: 'Write the solution design', due: '2027-02-14', otherDue: null, lateBy: 24 }, askedBy: null, askedOn: null };
    expect([fact(matter('own', own)), fact(matter('own', { ...own, askedBy: 'Layla Haddad', askedOn: TODAY }))]).toEqual([null, 'Layla Haddad asked today']);
    const decide = (remindedOn: string | null) => fact(matter('decide', { ask: { question: 'Add a second developer', why: 'It needs 40 days.', remindedOn } }));
    expect([decide(null), decide('2027-03-08')]).toEqual([null, 'Reminded 8 March']);
  });

  it('calls one’s own work and a decision asked of the reader by their own names', () => {
    const own = matter('own', { state: 'late', commitment: { taskId: 't', name: 'Write the solution design', due: '2027-02-14', otherDue: null, lateBy: 24 }, askedBy: null, askedOn: null });
    expect(rowSaid(own, at('en'))).toMatchObject({ name: 'Write the solution design', record: true, notes: [{ words: '24 days late', late: true }] });
    const decide = matter('decide', { ask: { question: 'Add a second developer', why: 'It needs 40 days.', remindedOn: null } });
    expect(rowSaid(decide, at('en'))).toEqual({ name: 'Add a second developer', record: true, notes: [{ words: 'It needs 40 days.', record: true }] });
  });

  it('opens the matter itself, its project’s Today, or the page that does it', () => {
    const words = { late: 'When?', open: 'How?' };
    const opens = (m: Matter, role: 'manager' | 'client_rep' = 'manager') => rowActs(m, at('en'), role, words).map((act) => act.opens);
    expect(opens(matter('look_back'))).toEqual([{ panel: true }]);
    expect(rowActs(nobodys(free('a'), free('b')), at('en'), 'manager', words)).toEqual([{ words: 'Give the first one to someone', opens: { task: 'a', part: 'who' } }]);
    expect(opens(questions)).toEqual([{ today: '' }, { href: '/today/brief/call' }]);
    expect(opens(replan)).toEqual([{ today: '?moves=open' }]);
    expect(opens(apart)).toEqual([{ today: '?waits=open' }]);
    expect(opens(review)).toEqual([{ href: '/run/sprint/4/review' }]);
    expect(opens(matter('own'))).toEqual([{ panel: true }]);
    // Whoever is asked from outside answers on the project's own page.
    expect(opens(matter('own'), 'client_rep')).toEqual([{ today: '' }]);
    // One late task opens itself; several stand on that project's Today, each with its question.
    expect(opens(late)).toEqual([{ task: 'design' }]);
    expect(opens(matter('chain', { tasks: [{ taskId: 'a' }, { taskId: 'b' }] }))).toEqual([{ today: '' }]);
  });
});

const digest = (id: string, over: Partial<TodayDigest>) => ({ project: { id, name: id }, own: [], notHeard: null, ...over }) as TodayDigest;

describe('what is quieter', () => {
  it('lists the reader’s own commitments that others wait on, by day, and none that is a matter already', () => {
    const own = (taskId: string, due: string | null, waiting = 1) => ({ taskId, due, waiting }) as TodayDigest['own'][number];
    const digests = [digest('qpp', { own: [own('design', '2027-02-10'), own('accept', '2027-03-20'), own('alone', '2027-03-11', 0), own('undated', null)] }), digest('wgr', { own: [own('review', '2027-03-12')] })];
    expect(waitedOn(digests, [late]).map(({ project, of }) => `${project.id} ${of.taskId}`)).toEqual(['wgr review', 'qpp accept']);
  });

  it('says what comes next from a guest’s side on each project, where the list doesn’t, and as what waits for ours', () => {
    const owes = (taskId: string, due: string | null, over: object = {}) => ({ taskId, due, otherDue: null, overdue: false, needs: 0, ...over }) as TodayDigest['own'][number];
    const guest = (id: string, ...of: ReturnType<typeof owes>[]) => digest(id, { guest: { partyName: 'Qamar', owes: of, deliveries: [] } });
    const next = (digests: TodayDigest[], matters: Matter[] = []) => comesNext(digests, matters, TODAY).map(({ project, of }) => `${project.id} ${of.taskId}`);
    const late = owes('access', '2027-02-14', { overdue: true });
    const waits = owes('review', '2027-02-28', { needs: 2 });
    expect(next([guest('qlr', owes('undated', null), owes('far', '2027-05-01')), guest('qpp', late, waits, owes('data', '2027-03-20')), digest('wgr', {})])).toEqual(['qpp review', 'qlr far']);
    // A day that went by and waits for nobody isn't what comes next, and what the list says isn't said again.
    expect(next([guest('qpp', owes('passed', '2027-03-01'), owes('data', '2027-03-20'), owes('sign', '2027-03-21'))], [matter('own', { commitment: { taskId: 'data' } })])).toEqual(['qpp sign']);
  });

  it('says a silence once, under the company it is about', () => {
    const line = (key: string, over: Partial<NotHeardLine>) => ({ key, kind: 'commitment', name: key, neededOn: '2027-03-21', lastWordOn: null, parentKey: null, sentOn: null, ...over }) as NotHeardLine;
    const lines = [line('build', {}), line('party', { kind: 'party', neededOn: '2027-02-28', lastWordOn: '2027-02-17' }), line('review', { kind: 'review', parentKey: 'party', neededOn: '2027-02-28' })];
    const heard = silences([digest('qpp', { notHeard: { lines, more: 0 } })]);
    expect(heard.map(({ of, about }) => [of.key, about])).toEqual([['party', ['review']], ['build', []]]);
    expect(heard.map(({ of }) => strip(silenceSaid(of, at('en').all)))).toEqual(['Nothing since 17 February', 'No check-in yet']);
    // Something waited for that isn't in the list still stands on its own.
    expect(silences([digest('qpp', { notHeard: { lines: [line('review', { kind: 'review', parentKey: 'elsewhere' })], more: 0 } })])).toHaveLength(1);
  });

  it('calls it a first week only when every project is in one', () => {
    expect(beganThisWeek([{ startsOn: '2027-03-07' }, { startsOn: '2027-03-10' }], TODAY)).toBe(true);
    expect(beganThisWeek([{ startsOn: '2027-03-07' }, { startsOn: '2027-01-10' }], TODAY)).toBe(false);
    expect(beganThisWeek([{ startsOn: '2027-03-17' }], TODAY)).toBe(false);
    expect(beganThisWeek([{ startsOn: null }], TODAY)).toBe(false);
  });
});
