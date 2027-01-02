import type { AcceptedMilestone, Matter } from '@almodeer/domain';
import { allDayWords, benefitDueLine, dueDays, isolateName, joinList, sprintCardText, sprintCardWarning, waitWords, type DayWords, type Locale, type Messages } from '@almodeer/i18n';
import { sprintCardAction } from '../rituals/words';
import { ENTRY_PLACE, registerHref } from '../registers/registerHref';
import { changeHref } from '../registers/scope/change/hrefs';
import type { Headline } from '../kit';
import { packPage, paperPage, reportPage } from '../reports/page/hrefs';
import { dueDay } from './due';

/** What opens from a matter with no drawing of its own. */
export type AsideOpens = { task: string; /** Where in it. */ part?: 'who' } | { href: string } | { form: 'standup' | 'accept' } | { form: 'value'; benefitId: string };

/** A matter that needs no more than its record, its day and the way to it. */
export interface Aside {
  says: Headline;
  /** The record it is about, by its own name; or the app's words where it is no record. */
  record: string | null;
  words: string | null;
  /** What is said of it, the day it was needed by in red once that has passed. */
  note: { words: string; late: boolean }[];
  acts: { words: string; opens: AsideOpens }[];
  /** The decision the sponsor can be reminded of. */
  remind?: string;
  /** What can be done with it where it stands, before anything that opens: the milestone to mark met. */
  mark?: AcceptedMilestone;
  /** The pack whose exceptions become a task in one press. */
  makes?: string;
}

export type AsideMatter = Extract<Matter, { kind: 'will_miss' | 'delivery' | 'sponsor' | 'asked_back' | 'exceptions' | 'request' | 'carry' | 'decision' | 'entry' | 'sprint' | 'value' | 'accepted' | 'pack' | 'sign' | 'given' }>;
const KINDS: readonly Matter['kind'][] = ['will_miss', 'delivery', 'sponsor', 'asked_back', 'exceptions', 'request', 'carry', 'decision', 'entry', 'sprint', 'value', 'accepted', 'pack', 'sign', 'given'];
export const isAside = (m: Matter): m is AsideMatter => KINDS.includes(m.kind);

export function asideOf(matter: AsideMatter, { locale, m, say, today }: { locale: Locale; m: Messages; say: DayWords; today: string }): Aside {
  const w = say.matter;
  const day = (form: string, on: string | null) => (on === null ? [] : [{ words: say.fill(form, { date: say.date(on) }), late: on < today }]);
  const decision = (id: string) => ({ words: w.openDecision, opens: { href: `/run/decisions/${id}` } });
  switch (matter.kind) {
    case 'will_miss': {
      const [task] = matter.tasks;
      const { name, expectedOn, owners } = task!;
      const { said: miss } = matter;
      const by = miss?.name ?? owners[0]?.name;
      const said = [
        ...(miss ? [{ words: say.fill(w.saidSo, { name: say.person(miss.name), date: say.date(miss.on) }), late: false }] : []),
        ...(expectedOn && by ? [{ words: say.fill(w.says, { name: say.person(by), date: say.date(expectedOn) }), late: false }] : []),
      ];
      const until = { words: say.fill(w.due, { date: dueDays(locale, dueDay(task!), say.date) }), late: false };
      return { says: say.lines(say.lead.willMiss), record: name, words: null, note: [...said, until, ...(matter.holds ? [{ words: waitWords(locale, today).held(matter.holds), late: false }] : [])], acts: [matter.decisionId ? decision(matter.decisionId) : { words: w.openTask, opens: { task: task!.taskId } }] };
    }
    case 'delivery': {
      const { taskId, taskName, deliveredOn, reviewDue } = matter.delivery;
      return { says: say.lines(say.lead.delivery), record: taskName, words: null, note: [{ words: say.fill(w.delivered, { date: say.date(deliveredOn) }), late: false }, ...day(w.reviewEnded, reviewDue)], acts: [{ words: w.openTask, opens: { task: taskId } }] };
    }
    case 'sponsor': {
      const { decisionId, question, decideBy } = matter.decision;
      return { says: say.lines(say.lead.sponsor), record: question, words: null, note: day(w.askedFor, decideBy), acts: [decision(decisionId)], remind: decisionId };
    }
    case 'asked_back': {
      const { decision: { decisionId, question, decideBy }, asked } = matter;
      const about = say.fill(w.askedAbout, { name: say.person(asked.by), date: say.date(asked.on), question });
      return { says: say.lines(say.lead.askedBack), record: asked.words, words: null, note: [{ words: about, late: false }, ...day(w.decideBy, decideBy)], acts: [{ words: w.answerIt, opens: { href: `/run/decisions/${decisionId}?at=comments` } }] };
    }
    case 'exceptions': {
      const { packId, party, words, acceptedOn } = matter.pack;
      return { says: say.lines(say.lead.exceptions), record: words, words: null, note: [{ words: say.fill(w.acceptedIt, { party: isolateName(locale, party), date: say.date(acceptedOn) }), late: false }], acts: [{ words: w.openPack, opens: { href: packPage(packId) } }], makes: packId };
    }
    case 'request': {
      const { changeId, title, assessBy } = matter.request;
      return { says: say.lines(say.lead.request), record: title, words: null, note: day(w.assessBy, assessBy), acts: [{ words: w.openRequest, opens: { href: changeHref(changeId) } }] };
    }
    case 'carry': {
      const { changeId, title, signedOn, parts } = matter.change;
      const left = { words: say.fill(w.left, { list: joinList(locale, parts.map((part) => w.leftParts[part])) }), late: false };
      return { says: say.lines(say.lead.carry), record: title, words: null, note: [...(signedOn ? [{ words: say.fill(w.signed, { date: say.date(signedOn) }), late: false }] : []), left], acts: [{ words: w.openRequest, opens: { href: changeHref(changeId) } }] };
    }
    case 'decision': {
      const { decisionId, question, decideBy } = matter.decision;
      return { says: say.lines(say.lead.decision), record: question, words: null, note: day(w.decideBy, decideBy), acts: [decision(decisionId)] };
    }
    case 'entry': {
      const { entryId, kind, title, dueOn } = matter.entry;
      return { says: say.lines(say.lead.entry[kind]), record: title, words: null, note: day(w.was, dueOn), acts: [{ words: w.openEntry[kind], opens: { href: registerHref(ENTRY_PLACE[kind], entryId) } }] };
    }
    case 'sprint': {
      const { card } = matter;
      const forms = card.kind === 'standup' ? [{ words: w.answerStandup, opens: { form: 'standup' as const } }] : card.kind === 'items_to_accept' ? [{ words: w.acceptItems, opens: { form: 'accept' as const } }] : [];
      const warning = sprintCardWarning(locale, card);
      const all = allDayWords(locale, today);
      // The heading of a stand-up is all there is to say of it. What is to be done with a sprint says its day too.
      const [words, when] =
        card.kind === 'standup' ? [null]
        : card.kind === 'plan_sprint' ? [all.sprintOf('plan', card.number), all.starts(card.on)]
        : card.kind === 'start_sprint' ? [all.sprintOf('start', card.number), all.starts(card.on)]
        : card.kind === 'review_and_retrospective' ? [all.sprintOf('review', card.number), all.ends(card.on)]
        : card.kind === 'close_sprint' ? [all.sprintOf('close', card.number), all.sprint.over]
        : [sprintCardText(locale, card)];
      return { says: say.lines(say.lead.sprint[card.kind]), record: null, words, note: [when, warning].flatMap((said) => (said ? [{ words: said, late: false }] : [])), acts: forms.length ? forms : sprintCardAction(m, card).map(({ label, href }) => ({ words: label, opens: { href } })) };
    }
    case 'value': {
      const { benefitId, title, every, period } = matter.value;
      return { says: say.lines(say.lead.value), record: null, words: benefitDueLine(locale, title, every, period), note: [], acts: [{ words: w.recordValue, opens: { form: 'value', benefitId } }] };
    }
    case 'pack': {
      const { id, title, answerBy } = matter.pack;
      return { says: say.lines(say.lead.pack), record: title, words: null, note: day(w.answerBy, answerBy), acts: [{ words: w.answerPack, opens: { href: packPage(id) } }] };
    }
    case 'sign':
    case 'given': {
      const { id, title, sentOn } = matter.paper;
      const report = matter.kind === 'given' && matter.paper.kind === 'report';
      const lead = matter.kind === 'sign' ? say.lead.sign : say.lead.given[matter.paper.kind];
      return { says: say.lines(lead), record: title, words: null, note: [{ words: say.fill(w.came, { date: say.date(sentOn) }), late: false }], acts: [{ words: report ? w.readReport : w.readPaper, opens: { href: report ? reportPage(id) : paperPage({ id, kind: 'paper', changeRequestId: null }) } }] };
    }
    case 'accepted': {
      const { taskId, name, acceptedOn, deemed } = matter.milestone;
      return { says: say.lines(say.lead.accepted), record: name, words: null, note: [{ words: say.fill(deemed ? w.deemed : w.accepted, { date: say.date(acceptedOn) }), late: false }], acts: [{ words: w.openTask, opens: { task: taskId } }], mark: matter.milestone };
    }
  }
}
