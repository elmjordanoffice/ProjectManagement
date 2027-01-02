import { acrossMatters, calendarDaysBetween, type Matter, type NotHeardLine, type ProjectRole, type TodayCommitment, type TodayDigest, type TodayProject } from '@almodeer/domain';
import { joinList, partyDayWords, sponsorDayWords, sprintCardText, sprintCardWarning, unlinkedOfThem, type AllDayWords } from '@almodeer/i18n';
import { PAGE_HREF } from '../../shell/navOrder';
import { asideOf, isAside, type AsideOpens } from '../aside';
import { dueDay, inSchedule } from '../due';
import { howItStands, NAMED } from '../nobody';
import { matterSays, spoken, type SaidAt } from '../says';
import type { Visit } from '../visit';

/** Two projects can each have a matter of the same key, such as "late", so here a key begins with its project. */
const at = (projectId: string, key: string) => `${projectId}/${key}`;

/** The project a matter of this page stands on, and its key there. */
export function placeOf(key: string): { projectId: string; key: string } {
  const end = key.indexOf('/');
  return { projectId: key.slice(0, end), key: key.slice(end + 1) };
}

const renamed = (matter: Matter, name: (key: string) => string): Matter =>
  matter.kind === 'questions' ? { ...matter, key: name(matter.key), questions: matter.questions.map((q) => ({ ...q, key: name(q.key) })) } : { ...matter, key: name(matter.key) };

/** Every project's matters in one list, in the one order the server's rule gives them. */
export const together = (projects: readonly { projectId: string; matters: readonly Matter[] }[]): Matter[] => acrossMatters(projects).map(({ projectId, matter }) => renamed(matter, (key) => at(projectId, key)));

/** What was done on this visit as one of the projects sees it: its own matters, by their own keys. */
export function visitOf(visit: Visit, projectId: string): Visit {
  const its = <T extends { key: string }>(all: readonly T[]) => all.filter((one) => placeOf(one.key).projectId === projectId);
  const own = (key: string) => placeOf(key).key;
  return {
    shown: its(visit.shown).map((m) => renamed(m, own)),
    open: its(visit.open).map((m) => renamed(m, own)),
    questions: its(visit.questions).map((q) => ({ ...q, key: own(q.key) })),
    isOpen: (key) => visit.isOpen(at(projectId, key)),
    settled: (key) => visit.settled(at(projectId, key)),
    back: (key) => visit.back(at(projectId, key)),
    of: (key) => visit.of(at(projectId, key)),
    stands: (key) => visit.stands(at(projectId, key)),
    act: (key, doing, chosen) => visit.act(at(projectId, key), doing, chosen),
    gone: (key) => visit.gone(at(projectId, key)),
    done: its(visit.done).map((one) => ({ ...one, key: own(one.key) })),
  };
}

export interface RowNote {
  words: string;
  /** A name a person typed. */
  record?: boolean;
  late?: boolean;
}

export interface RowSaid {
  name: string;
  /** The row is called by a record's own name. */
  record: boolean;
  notes: RowNote[];
}

export type RowAt = SaidAt & { all: AllDayWords };

/**
 * A matter as a row: what is to be done, and which record it is about. One late task, one's own work, and a decision asked of
 * the reader go by their own names: they are the thing itself. `open` is how many of its questions still wait.
 */
export function rowSaid(matter: Matter, row: RowAt, open?: number): RowSaid {
  const { locale, m, say, today, all } = row;
  const said = (notes: RowNote[], name = spoken(matterSays(matter, row, open))): RowSaid => ({ name, record: false, notes });
  const asked = (by: string | null, on: string | null): RowNote[] => (by && on ? [{ words: all.askedByOf(by, on) }] : []);
  if (matter.kind === 'sprint') {
    const { card } = matter;
    // What may still be changed is said in the place of its day, which stands at the row's end.
    const warning = sprintCardWarning(locale, card);
    const until = (day: string, on: string) => [{ words: warning && on >= today ? warning : day }];
    if (card.kind === 'review_and_retrospective') return said(until(all.ends(card.on), card.on), all.sprintOf('review', card.number));
    if (card.kind === 'plan_sprint') return said(until(all.starts(card.on), card.on), all.sprintOf('plan', card.number));
    if (card.kind === 'start_sprint') return said([{ words: all.starts(card.on) }], all.sprintOf('start', card.number));
    if (card.kind === 'close_sprint') return said([{ words: all.sprint.over }], all.sprintOf('close', card.number));
    return said(card.kind === 'standup' ? [] : [{ words: sprintCardText(locale, card) }]);
  }
  if (isAside(matter)) {
    const { record, words, note } = asideOf(matter, { locale, m, say, today });
    return said([...(record ? [{ words: record, record: true }] : []), ...(words ? [{ words }] : []), ...note]);
  }
  switch (matter.kind) {
    case 'chain':
    case 'late': {
      const { tasks } = matter;
      const how = [{ words: say.late(Math.max(...tasks.map((t) => t.daysLate)), tasks.every((t) => t.milestone)), late: true }, ...(tasks.every((t) => t.askedOn === today) ? [{ words: say.askedToday(false) }] : [])];
      if (tasks.length > 1) return said(how);
      return { name: tasks[0]!.name, record: true, notes: [...tasks[0]!.owners.slice(0, 1).map((who) => ({ words: say.person(who.name) })), ...how] };
    }
    case 'own': {
      const { name, due, otherDue, off, lateBy, milestone } = matter.commitment;
      const day = matter.state === 'late' ? [{ words: say.late(lateBy, milestone), late: true }] : due ? [{ words: all.dueOf(dueDay({ due, otherDue, off })) }] : [];
      return { name, record: true, notes: [...day, ...asked(matter.askedBy, matter.askedOn)] };
    }
    case 'asked':
      return { name: matter.taskName, record: true, notes: asked(matter.askedBy, matter.askedOn) };
    case 'decide':
      return { name: matter.ask.question, record: true, notes: [...(matter.ask.why ? [{ words: matter.ask.why, record: true }] : []), ...(matter.ask.remindedOn ? [{ words: sponsorDayWords(locale, today).reminder(matter.ask.remindedOn) }] : []), ...(matter.ask.askedBack ? [{ words: sponsorDayWords(locale, today).askedBack(matter.ask.askedBack) }] : [])] };
    case 'answer':
      return said([{ words: partyDayWords(locale, today).asked(matter.delivery), record: matter.delivery.things.length > 0 }, { words: say.fill(say.matter.delivered, { date: say.date(matter.delivery.deliveredOn) }) }]);
    case 'look_back':
      return said([{ words: matter.decision.question, record: true }], all.look);
    case 'unassigned': {
      const [one, ...others] = matter.work;
      const more = matter.work.length - NAMED;
      return said([...matter.work.slice(0, NAMED).map(({ name }) => ({ words: name, record: true })), ...(others.length ? [] : [howItStands(one!, { locale, say, today })]), ...(more > 0 ? [{ words: all.moreOf(more) }] : [])]);
    }
    case 'past_contract': {
      const [one, ...others] = matter.milestones;
      return said([
        { words: joinList(locale, matter.milestones.map(({ name }) => name)), record: true },
        ...(others.length ? [] : [{ words: say.plannedPast(one!.planned, one!.daysAfter), late: true }]),
      ]);
    }
    case 'unlinked': {
      const [one, ...others] = matter.milestones;
      const late = calendarDaysBetween(one!.due, today);
      return said([others.length ? { words: joinList(locale, matter.milestones.map(({ name }) => name)), record: true } : late > 0 ? { words: say.late(late, true), late: true } : { words: all.dueOf(dueDay(one!)) }]);
    }
    case 'replan':
      return said(matter.replan.keyDate ? [{ words: all.movesOf(matter.replan.keyDate) }] : [], all.moveOf(matter.replan.plannedBeforeToday));
    default:
      return said([]);
  }
}

/**
 * The one fact that stands under a matter's name in the list. What its day at the row's end says already isn't said again, and
 * what belongs to a decision or a question is read where the row opens it. `waits` is whether any of its questions still does.
 */
export function rowFact(matter: Matter, row: RowAt, waits = true): RowNote | null {
  const { locale, say, today, all } = row;
  const soon = (on: string) => on >= today && calendarDaysBetween(today, on) < 2;
  const words = (of: string | null): RowNote | null => (of ? { words: of } : null);
  switch (matter.kind) {
    case 'questions':
      return waits && matter.on ? words(all.firstNeeded(matter.on)) : null;
    case 'look_back':
      return words(matter.decision.decidedOn && say.decidedOn(matter.decision.decidedOn, false));
    case 'decide':
      return words(matter.ask.remindedOn && sponsorDayWords(locale, today).reminder(matter.ask.remindedOn));
    case 'answer':
      return words(say.fill(say.matter.delivered, { date: say.date(matter.delivery.deliveredOn) }));
    case 'own':
      return words(matter.askedBy && matter.askedOn && all.askedByOf(matter.askedBy, matter.askedOn));
    case 'sprint':
      if ('on' in matter.card && matter.card.on && soon(matter.card.on) && !sprintCardWarning(locale, matter.card)) return null;
  }
  return rowSaid(matter, row).notes.find((note) => !note.late) ?? null;
}

/** What a row's button opens: its project's Today, one of its pages, a task, a form, or the matter itself in a panel. */
export type RowOpens = { today: string } | { panel: true } | AsideOpens;
export interface RowAct {
  words: string;
  opens: RowOpens;
}

const GUESTS: readonly ProjectRole[] = ['client_rep', 'vendor_rep'];

/** What can be done about a matter, the first of it what its row opens: a late task, or that project's Today where there are several. */
export function rowActs(matter: Matter, { locale, m, say, today, all }: RowAt, role: ProjectRole | null, words: { late: string; open: string }): RowAct[] {
  const w = all.act;
  // The project's Today, on its own; or with one of its panels open.
  const project = (act: string, query = ''): RowAct => ({ words: act, opens: { today: query } });
  if (matter.kind === 'sprint') {
    const { card } = matter;
    if (card.kind === 'review_and_retrospective') return [{ words: w.recordReview, opens: { href: `${PAGE_HREF.sprint}/${card.number}/review` } }];
    if (card.kind === 'start_sprint') return [{ words: w.startSprint, opens: { href: `${PAGE_HREF.sprint}/next` } }];
    if (card.kind === 'plan_sprint' || card.kind === 'close_sprint') return [{ words: card.kind === 'plan_sprint' ? w.planSprint : w.closeSprint, opens: { href: PAGE_HREF.sprint } }];
  }
  if (isAside(matter)) return asideOf(matter, { locale, m, say, today }).acts.slice(0, 1);
  // Whoever is asked from outside answers beside what the contract gives them, on the project's own page.
  const guest = role !== null && GUESTS.includes(role);
  switch (matter.kind) {
    case 'chain':
    case 'late':
      return [matter.tasks.length === 1 ? { words: say.openTasks(1), opens: { task: matter.tasks[0]!.taskId } } : project(say.openTasks(matter.tasks.length))];
    case 'own':
    case 'asked':
      return guest ? [project(matter.state === 'late' ? words.late : words.open)] : [{ words: matter.state === 'late' ? words.late : words.open, opens: { panel: true } }];
    case 'decide':
      return [{ words: w.decide, opens: { panel: true } }];
    case 'look_back':
      return [{ words: w.look, opens: { panel: true } }];
    case 'answer':
      return [project(w.answer)];
    case 'questions':
      return [project(w.questions), { words: say.questions.call, opens: { href: '/today/brief/call' } }];
    case 'unassigned':
      return [{ words: say.giveOne(matter.work.length), opens: { task: matter.work[0]!.taskId, part: 'who' } }];
    case 'past_contract':
      return [{ words: say.showPast(matter.milestones.length), opens: { href: inSchedule(matter.milestones[0]!.taskId) } }];
    case 'unlinked':
      return [project(unlinkedOfThem(locale, matter.milestones).act, '?waits=open')];
    case 'replan':
      return [project(w.moves, '?moves=open')];
    case 'facts':
      return [{ words: w.facts, opens: { href: `${PAGE_HREF.documents}/review` } }];
    default:
      return [];
  }
}

interface OnProject {
  project: Pick<TodayProject, 'id' | 'name'>;
}

/** The pieces of work that the list names. */
const toldIn = (matters: readonly Matter[]): Set<string> => new Set(matters.flatMap((m) => ('tasks' in m ? m.tasks.map((t) => t.taskId) : m.kind === 'own' ? [m.commitment.taskId] : m.kind === 'asked' ? [m.taskId] : [])));

/** The reader's own commitments that others wait on and that are no matter yet, the soonest due first. How many wait is all that is told. */
export function waitedOn(digests: readonly TodayDigest[], matters: readonly Matter[]): (OnProject & { of: TodayCommitment })[] {
  const told = toldIn(matters);
  return digests
    .flatMap(({ project, own }) => own.filter((of) => of.waiting > 0 && of.due !== null && !told.has(of.taskId)).map((of) => ({ project, of })))
    .sort((a, b) => a.of.due!.localeCompare(b.of.due!));
}

/**
 * For whoever stands for a client or a vendor: what comes next from them on each project, where it isn't in the list, the soonest
 * first. One whose day went by without being late waits for ours, and is still what comes next, as their project's own page has it.
 */
export function comesNext(digests: readonly TodayDigest[], matters: readonly Matter[], today: string): (OnProject & { of: TodayCommitment })[] {
  const told = toldIn(matters);
  return digests
    .flatMap(({ project, guest }) => {
      const of = guest?.owes.find((c) => c.due !== null && !c.overdue && !told.has(c.taskId) && (c.needs > 0 || (c.otherDue ?? c.due) >= today));
      return of ? [{ project, of }] : [];
    })
    .sort((a, b) => a.of.due!.localeCompare(b.of.due!));
}

/** What hasn't been heard, across the projects, the soonest needed first. Two lines about one silence are one: the other company's own, and what is awaited from it. */
export function silences(digests: readonly TodayDigest[]): (OnProject & { of: NotHeardLine; about: string[] })[] {
  return digests
    .flatMap(({ project, notHeard }) => {
      const lines = notHeard?.lines ?? [];
      return lines.filter((of) => !lines.some((other) => other.key === of.parentKey)).map((of) => ({ project, of, about: lines.filter((line) => line.parentKey === of.key).map((line) => line.name) }));
    })
    .sort((a, b) => a.of.neededOn.localeCompare(b.of.neededOn));
}

/** What hasn't been heard of one of them, and since when. */
export function silenceSaid(line: NotHeardLine, all: AllDayWords): string {
  if (line.kind === 'risk') return all.silence.look;
  if (line.kind === 'reply' && line.sentOn) return all.sentOn(line.sentOn);
  return all.silent(line.kind === 'commitment' ? 'checkIn' : 'word', line.lastWordOn);
}

/** Whether every project began in the last seven days, so that there is nothing to need anyone yet. */
export const beganThisWeek = (projects: readonly { startsOn: string | null }[], today: string): boolean =>
  projects.every(({ startsOn }) => startsOn !== null && startsOn <= today && calendarDaysBetween(startsOn, today) < 7);
