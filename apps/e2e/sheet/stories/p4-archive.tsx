import { ArchivePage } from '@/archive/check/ArchivePage';
import { check, project, type Check } from '../answers/files';
import { as } from '../answers/reports';
import { usePressed } from '../pressed';
import { onceAsked, Refused, served, type Answers } from '../served';

const NONE: readonly RegExp[] = [];
const answers = (over: Answers, press = NONE) =>
  served({ at: '/report/stages/archive', answers: { ...project, 'archive.history': [], ...over } }, function Archive() {
    usePressed(press);
    return <ArchivePage />;
  });
const page = (of: Partial<Check>, who: Answers = {}, press = NONE) => answers({ ...who, 'archive.check': { ...check, ...of } }, press);
type Line = Check['lines'][number];
const line = (key: Line['check'], state: Line['state'], items: [kind: Line['items'][number]['kind'], id: string, label: string][] = [], reason?: string): Line => ({ check: key, state, items: items.map(([kind, id, label]) => ({ kind, id, label })), answer: reason ? { reason, by: 'Hana Aziz', on: '2027-03-08' } : null });
const long = 'The lead of the second building left, and the hospital’s legal team will confirm the last clause after the holiday.';
const every = check.lines.map((l) => line(l.check, 'in_place'));
const replaced = (...of: Line[]) => every.map((l) => of.find((x) => x.check === l.check) ?? l);
const summary = (lines: Line[]) => {
  const [gaps, total, met] = [lines.filter((l) => l.state === 'gap').length, lines.filter((l) => l.state !== 'nothing').length, lines.filter((l) => l.state === 'in_place').length];
  return { lines, summary: { met, total, gaps } };
};
const several = summary(
  replaced(
    line('plan_not_approved', 'gap', [['plan', 'p1', 'risks']]),
    line('acceptance_missing', 'gap', [['task', 't1', 'Training accepted'], ['task', 't2', 'The results screen at the second clinic is accepted']]),
    line('signed_copy_missing', 'answered', [['outgoing', 'o1', 'CR-2']], long),
    line('outgoing_unsent', 'gap', [['outgoing', 'a', 'Letter to the hosting provider about the account'], ['outgoing', 'b', 'Weekly status, 3 March 2027'], ['outgoing', 'c', 'Final acceptance'], ['outgoing', 'd', 'Handover note'], ['outgoing', 'e', 'Thank-you letter']], long),
    line('final_payment_unclaimed', 'nothing'),
    line('drafts_left', 'gap', [['entry', 'x', ''], ['entry', 'y', '']]),
  ),
);
/** The first of the open ones names six papers, and the next two signed copies. */
const six = summary(
  replaced(
    line('plan_not_approved', 'in_place'),
    line('acceptance_missing', 'gap', ['Project kick-off', 'Solution design accepted', 'Integration complete', 'Release for user acceptance testing', 'Training accepted', 'The results screen at the second clinic is accepted'].map((name, i) => ['task', `t${i}`, name])),
    line('signed_copy_missing', 'gap', [['outgoing', 'o1', 'CR-2'], ['outgoing', 'o2', 'CR-3']]),
  ),
);
const packs = [{ id: 'c1', number: 1, party: 'Qamar Health Cluster', sentOn: '2027-03-03' }];
const links = [{ id: 'l1', title: 'Closure report, 3 November 2026', expiresOn: '2027-04-02' }];
const kept = summary(every);
const past = [
  { event: 'archived', on: '2027-03-10', by: 'Hana Aziz', note: long, gaps: 2, guests: 1, deleteAfter: null },
  { event: 'restored', on: '2027-03-10', by: 'Hana Aziz', note: 'Warranty fix for the results screen.', gaps: 0, guests: 0, deleteAfter: null },
];
const restore = { guests: [{ userId: 'u1', name: 'Salma Rahman', party: 'Qamar Health Cluster' }], namesManager: false, managers: [] };

const COPIES = {
  allowed: true,
  exports: [
    { id: 'x3', language: 'ar', state: 'queued', items: null, tooLarge: false, madeOn: null, until: null, download: null },
    { id: 'x2', language: 'en', state: 'ready', items: 19, tooLarge: false, madeOn: '2027-03-10', until: '2027-03-17', download: '#' },
    { id: 'x1', language: 'both', state: 'expired', items: 18, tooLarge: false, madeOn: '2027-02-20', until: '2027-02-27', download: null },
  ],
};

export default {
  /** One thing is open, and a link of the pack still opens. */
  one: page({}),
  /** The checks that are in place, opened from the row that counts them. */
  opened: page({}, {}, [/^9 of 10 checks are in place$|^اكتمل 9 من 10 فحوص$/]),
  several: page({ ...several, packs, links }),
  six: page(six),
  /** The server takes an answer once it is asked to. */
  slow: page(several, { 'archive.dismissCheck': onceAsked(() => ({})) }),
  signed: page(summary(six.lines.map((l) => (l.check === 'acceptance_missing' ? line(l.check, 'in_place') : l)))),
  kept: page({ ...kept, packLinks: [] }),
  /** Nothing holds it back, and one signed copy is still to come. */
  toCome: page({ ...summary(replaced(line('signed_copy_missing', 'answered', [['outgoing', 'o1', 'CR-2']], 'Qamar is posting the signed copy; it is filed on arrival.'))), packLinks: [] }),
  /** What ends with it is said before it is archived: the guests' access, the invitations nobody has answered, and the taking away of what was said in the conversation. */
  archiving: page({ ...kept, packLinks: [], invitations: 2, talked: true }, {}, [/^Archive the project$|^أرشفة المشروع$/]),
  /** The co-manager looks through it, and the project manager archives it. */
  coManager: page({ ...kept, canArchive: false, packs }, { 'archive.items': { ...(project['archive.items'] as object), isProjectManager: false } }),
  /** One copy of every file is ready, one is being prepared and one has gone. */
  copyReady: page({ ...kept, packLinks: [] }, { 'archive.exports': COPIES }, [/^Download every file$|^تنزيل كل الملفات$/]),
  /** Long before the project closes. */
  early: page({ ...several, stage: 'executing', canArchive: false, packLinks: [] }),
  earlyKept: page({ ...kept, stage: 'executing', canArchive: false, packLinks: [] }),
  archived: page({ ...several, archived: true, canArchive: false }, { 'archive.history': past, 'archive.restoreSheet': restore }),
  notShared: answers(as({ myRole: 'team' })),
  failed: answers({ 'archive.check': new Refused('INTERNAL_SERVER_ERROR') }),
  loading: answers({ 'archive.check': undefined }),
};
