import { openingOf } from '@almodeer/domain';
import { LivePage } from '@/reports/paper/LivePage';
import { ReportPage } from '@/reports/paper/ReportPage';
import { LOGO } from '../answers/logo';
import { as, CLIENTS, links, live, lists, open, pages, project, rules, type Both, type Managed, type ReportPage as Served } from '../answers/reports';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { Refused, served, type Answers } from '../served';

const { draft, risk, flagged, edited, hana, approved, sent, monthly, weekly, steering, sponsor, closure, salma, omar } = pages;
const page = (answers: Answers, params: Record<string, string> = {}) => served({ at: '/report/reports/r1', params: { id: 'r1', ...params }, answers: { ...project, 'reports.rules': rules, 'reports.list': ({ view }: { view: 'drafts' | 'sent' }) => lists.scheduled[view], ...answers } }, () => <ReportPage id="r1" />);
/** The sheet opens with the words of the report. Without them it keeps what the rule says. */
const opened = (was: Served, { words }: { words?: Managed['words'] }): Pick<Served, 'papers'> => ({
  papers: words ? was.papers.map((paper) => ({ ...paper, ...(words[paper.language]?.summary ? openingOf(words[paper.language]!.summary!.text) : null), points: words[paper.language]?.points.map((p) => p.text) ?? [] })) : was.papers,
});
/** What an opening leaves out: a day of ours that has passed. */
const PASSED = [{ id: 'm2', name: 'Solution design accepted', due: '2027-03-07' }];
/** The notes are in the reader's language, so each has its own answer. An opening given here says the day that has passed, unless it is `silent` on it. */
const got = <P extends Served>(of: Both<P>, over: Partial<P> = {}, silent = false): Answers => ({
  'reports.get': ({ locale }: { locale: 'en' | 'ar' }) => {
    const was: Served = of[locale];
    return { ...was, ended: {}, ...(was.view === 'manager' ? { notes: { ...was.notes, unsaid: silent ? { en: PASSED, ar: PASSED } : {} } } : null), ...opened(was, over as Partial<Managed>), ...over };
  },
});
const words = (of: Both<Managed>, over: Partial<NonNullable<Managed['words']['en']>> | null) => ({ words: Object.fromEntries((['en', 'ar'] as const).map((l) => [l, over && of.en.words[l] ? { ...of.en.words[l], ...over } : null])) as Managed['words'] });
const nothing = Object.fromEntries(Object.keys(draft.en.actions).map((k) => [k, false])) as Managed['actions'];
const deputyWrote = (text: string) => ({ text, origin: 'deputy' as const, by: null, refs: [] });
const SUMMARY = {
  en: { summary: deputyWrote('The solution design was due on 7 March and is still being written. It hasn’t reached you for review yet.'), points: [deputyWrote('Integration, the next milestone, is due on 30 April 2027.'), deputyWrote('We need your review of the design within 10 working days of getting it.')] },
  ar: { summary: deputyWrote('كان موعد تصميم الحل 7 مارس، وما زال قيد الكتابة، ولم يصلكم للمراجعة بعد.'), points: [deputyWrote('موعد اكتمال التكامل، وهو المَعلَم التالي، 30 أبريل 2027.')] },
};
const written = (of: Both<Managed>, over: Partial<NonNullable<Managed['words']['en']>> = {}): Partial<Managed> => ({ words: { en: { ...of.en.words.en!, ...SUMMARY.en, handWritten: false, dropped: 0, stale: false, ...over }, ar: { ...of.en.words.ar!, ...SUMMARY.ar, handWritten: false, dropped: 0, stale: false, ...over } } });

const silent = ((all: Partial<Managed>): Partial<Managed> => ({
  words: {
    en: { ...all.words!.en!, summary: deputyWrote('The solution design is still being written. It hasn’t reached you for review yet.') },
    ar: { ...all.words!.ar!, summary: deputyWrote('ما زال تصميم الحل قيد الكتابة، ولم يصلكم للمراجعة بعد.') },
  },
}))(written(draft));

/** The whole course of one report: what is pressed is kept, as the server would. */
const course = (): Answers => {
  let at: Both<Managed> = flagged;
  const to = (next: Both<Managed>) => {
    at = next;
    return { version: next.en.version, title: next.en.title };
  };
  return {
    'reports.get': ({ locale }: { locale: 'en' | 'ar' }) => ({ ...at[locale], ended: {}, notes: { ...at[locale].notes, unsaid: {} }, ...opened(at[locale], written(at)), ...written(at) }),
    'reports.approve': () => to(approved),
    'reports.setEntries': () => to(draft),
    'reports.setBlocks': () => to(edited),
    'reports.editFigure': () => to(edited),
    'reports.editWords': () => to(draft),
    'reports.reopen': () => to(draft),
    'reports.composeAgain': () => to(draft),
    'reportDelivery.makeLink': { linkId: 'l1', url: `https://almodeer.example/r/${'k'.repeat(43)}` },
    'reportDelivery.exportLink': { url: '#' },
    'reportDelivery.markSent': () => to(sent),
  };
};
/** Given by a link a week ago and opened, then reopened: the link still shows that version, and the sheet says what this one replaces. */
const LINK = { id: 'l1', madeOn: '2027-03-03' };
const MEANWHILE = { approvedOn: '2027-03-03', links: [LINK] };
const again = (of: Both<Managed>, over: Partial<Managed> = {}): Answers => {
  const all = got(of, { ...written(of), ...over });
  const read = all['reports.get'] as (input: { locale: 'en' | 'ar' }) => Managed;
  const says = { en: 'Corrected on 10 March 2027. This version replaces the one of 3 March.', ar: 'نسخة مصحّحة في 10 مارس 2027، تحلّ محل نسخة 3 مارس.' };
  return { ...all, 'reports.get': (input: { locale: 'en' | 'ar' }) => { const was = read(input); return { ...was, papers: was.papers.map((p) => ({ ...p, corrected: says[p.language] })) }; } };
};
/** The project's dates have moved since it was approved, and nobody has it yet. */
type Changed = NonNullable<AppRouterOutputs['reports']['since']>['facts'][number];
const changed = (facts: { en: Changed[]; ar: Changed[] }): Answers => ({ 'reports.since': ({ locale }: { locale: 'en' | 'ar' }) => ({ mark: 'm1', facts: facts[locale] }) });
const integration = { en: { id: 'dates:m3', how: 'changed', name: 'Integration complete', was: '30 April', now: '6 May' }, ar: { id: 'dates:m3', how: 'changed', name: 'Integration complete', was: '30 أبريل', now: '6 مايو' } } as const;
const payment = { en: { id: 'payments:p1', how: 'new', name: 'Solution design accepted', was: null, now: 'SAR 540,000' }, ar: { id: 'payments:p1', how: 'new', name: 'Solution design accepted', was: null, now: '540,000 ريال' } } as const;
const link = (answers: Answers) => served({ at: '/r/token', params: { token: 'token' }, outside: true, answers }, () => <LivePage token="token" />);
const both = { 'reportDelivery.links': links.live };

export default {
  /** As it was written from the records, with an opening of Deputy's. */
  draft: page(got(draft, written(draft))),
  /** While Deputy is off, only what is written by rule stands there. Its opening is silent on the day that has passed. */
  byHand: page(got(draft)),
  /** Deputy's opening tells of the work and not of its day, which has passed. */
  silent: page(got(draft, silent, true)),
  /** Pressing goes all the way: settle, approve, take it, mark it as sent. */
  course: page(course()),
  /** A risk that is marked safe to share outside goes with it by default, which is said before it is approved. */
  risk: page(got(risk, written(risk))),
  /** Something of ours is in it, and the opening was written before the records changed. */
  settle: page(got(flagged, written(flagged, { stale: true }))),
  edited: page(got(edited, written(edited))),
  writing: page(got(draft, { ...words(draft, null), drafting: true })),
  /** Asked for again, over an opening from before the records changed: it can be kept, changed or approved all the same. */
  writingAgain: page(got(draft, { ...written(draft, { stale: true }), drafting: true })),
  noWords: page(got(draft, words(draft, null))),
  coManager: page({ ...as({ myRole: 'co_manager' }), ...got(hana, written(hana)) }),
  late: page(got(draft, { ...written(draft), late: true, occursOn: '2027-03-08' })),
  /** With the organisation's logo, as it will be sent. */
  logo: page(got(draft, { ...written(draft), logo: LOGO })),
  approved: page(got(approved, written(approved))),
  /** Reopened after its link was opened: what its reader sees meanwhile, and the approval that says what the link then does. */
  reopened: page({ ...again(draft, { meanwhile: MEANWHILE }), 'reports.approve': { version: 4, title: draft.en.title } }),
  reopenedTwo: page(again(draft, { meanwhile: { ...MEANWHILE, links: [LINK, { id: 'l2', madeOn: '2027-03-05' }] } })),
  approvedAgain: page({ ...again(approved), ...both }),
  /** The press for today's report found it approved already. */
  again: page(got(approved, { ...written(approved), approvedOn: '2027-03-10' }), { asked: 'again' }),
  since: page({ ...got(approved, written(approved)), ...changed({ en: [integration.en], ar: [integration.ar] }) }),
  sinceMany: page({ ...got(approved, written(approved)), ...changed({ en: [integration.en, payment.en, { id: 'dates:m5', how: 'gone', name: 'User acceptance testing complete', was: '3 August', now: null }], ar: [integration.ar, payment.ar, { id: 'dates:m5', how: 'gone', name: 'User acceptance testing complete', was: '3 أغسطس', now: null }] }) }),
  /** The project has two clients, so whom it is for can be changed too. */
  companies: page(got(draft, { ...written(draft), setUp: { ...draft.en.setUp, companies: CLIENTS } })),
  approvedCo: page({ ...as({ myRole: 'co_manager' }), ...got(approved, { ...written(approved), actions: { ...approved.en.actions, deliver: false, reopen: false, cancel: false } }) }),
  stale: page(got(approved, { ...written(approved), approvalMatches: false })),
  sent: page({ ...got(sent, written(sent)), ...both }),
  /** Under today's figures. */
  today: page({ ...got(sent, written(sent)), ...both, 'reports.live': ({ locale }: { locale: 'en' | 'ar' }) => live[locale] }, { view: 'live' }),
  cancelled: page(got(draft, { ...written(draft), status: 'cancelled', actions: nothing })),
  archived: page({ ...as({ archivedOn: '2027-03-01', archivedBy: 'Layla Haddad' }), ...got(sent, written(sent)), ...both }),
  /** Our own reports, with their figures, their tables and their drawings. */
  monthly: page(got(monthly)),
  weekly: page(got(weekly)),
  steering: page(got(steering)),
  sponsorOurs: page(got(sponsor)),
  closure: page(got(closure)),
  /** Whoever it was given to. */
  client: page({ ...as({ myRole: 'client_rep' }), ...got(salma) }),
  sponsor: page({ ...as({ myRole: 'sponsor' }), ...got(omar) }),
  link: link({ 'liveLink.open': open, 'liveLink.file': { url: '#' } }),
  linkGone: link({ 'liveLink.open': { available: false, organisation: 'Sarab Systems' } }),
  linkUnknown: link({ 'liveLink.open': { available: false, organisation: null } }),
  linkFailed: link({ 'liveLink.open': new Refused('INTERNAL_SERVER_ERROR') }),
  loading: page({ 'reports.get': undefined }),
  notShared: page({ 'reports.get': new Refused('notFound', 404) }),
  failed: page({ 'reports.get': new Refused('INTERNAL_SERVER_ERROR') }),
};
