/**
 * What a task's panel says of it, from what the project holds: how it stands for the person who opened it, the one thing
 * to do about it, and what waits on it. Apart from React, so that it can be tested.
 */
import type { Confidence } from '@almodeer/domain';
import type { TaskPanelWords } from '@almodeer/i18n';
import type { StoneState } from '@almodeer/charts';
import type { Commitment, CommitmentsData } from '../commitments/data';
import type { Due } from '../kit/hand';
import type { PlanSnapshot, PlanTask } from '../plan/data';
import { pastDates } from '../schedule/work';
import type { ActivityItem } from './useTask';

export type FaceSide = 'you' | 'us' | 'client' | 'vendor';

/** One of the people a task is given to, with the last thing they said of it. */
export interface Owner {
  id: string;
  name: string;
  side: FaceSide;
  me: boolean;
  hasAccount: boolean;
  /** How much of their time it takes, in percent. */
  share: number;
  confidence: Confidence | null;
  checkedOn: string | null;
  expectedOn: string | null;
  stale: boolean;
  note: string | null;
  /** Whoever wrote the answer down for them. */
  recordedBy: string | null;
}

/** Who said something of a task last, and when. What was changed of it, or that it was added, is among the items but was said by nobody. */
export function lastSaid(items: readonly ActivityItem[]): { by: string | null; on: string } | null {
  const last = items.findLast((i) => i.kind !== 'change');
  return last ? { by: last.kind === 'comment' ? last.authorName : last.personName, on: last.on } : null;
}

type People = Pick<PlanSnapshot, 'people' | 'myPersonId'>;

export const sideOf = (person: Pick<PlanSnapshot['people'][number], 'id' | 'partyKind'>, me: string | null): FaceSide =>
  person.id === me ? 'you' : person.partyKind === 'client' || person.partyKind === 'vendor' ? person.partyKind : 'us';

export function ownersOf(task: Pick<PlanTask, 'assignees'>, { people, myPersonId }: People, c: Pick<Commitment, 'owners'> | null): Owner[] {
  return task.assignees.flatMap((a) => {
    const person = people.find((p) => p.id === a.personId);
    if (!person) return [];
    const said = c?.owners.find((o) => o.personId === a.personId);
    return [
      {
        id: person.id,
        name: person.name,
        side: sideOf(person, myPersonId),
        me: person.id === myPersonId,
        hasAccount: person.hasAccount,
        share: a.allocation,
        confidence: said?.confidence ?? null,
        checkedOn: said?.checkedOn ?? null,
        expectedOn: said?.expectedOn ?? null,
        stale: said?.stale ?? false,
        note: said?.note ?? null,
        recordedBy: said?.recordedBy ?? null,
      },
    ];
  });
}

/** What an owner last said of it, while it still holds: how sure they are, or the day they gave. */
export function sayingOf(o: Pick<Owner, 'checkedOn' | 'stale' | 'expectedOn' | 'confidence' | 'recordedBy'>, today: string, w: TaskPanelWords): string | null {
  if (!o.checkedOn || o.stale) return null;
  const date = w.day(o.checkedOn);
  const s = w.who;
  if (o.expectedOn) return o.expectedOn < today ? null : o.recordedBy ? w.person(s.toldLand, o.recordedBy, { date: w.day(o.expectedOn), on: date }) : w.fill(s.willLand, { date: w.day(o.expectedOn), on: date });
  if (!o.confidence) return null;
  const level = w.question.levels[o.confidence].words;
  return o.recordedBy ? w.person(s.told, o.recordedBy, { level, date }) : w.fill(s.said, { level, date });
}

/** Whether this person may tick the task done or set its percent (the database checks the same). */
export const canUpdateProgress = (snapshot: Pick<PlanSnapshot, 'canEdit' | 'myPersonId'>, task: Pick<PlanTask, 'summary' | 'assignees'>): boolean =>
  !task.summary && (snapshot.canEdit || (snapshot.myPersonId !== null && task.assignees.some((a) => a.personId === snapshot.myPersonId)));

/** What the panel is there for: a phase, the way of a milestone to its acceptance, or one of the things said or asked of a piece of work. */
export type Lead =
  | 'phase'
  | 'path'
  | 'done'
  /** Delivered, and its party's to answer: nothing more is asked of anyone here (E168). */
  | 'delivered'
  | 'nobody'
  /** The day its owner gave is still to come. */
  | 'lands'
  /** It can't move until earlier late work is done. */
  | 'held'
  /** Late, and the reader's own to date. */
  | 'give'
  /** Late, and the reader may ask its owner. */
  | 'ask'
  /** Ahead, and the reader's own to answer for. */
  | 'question'
  | 'still';

export interface LeadOf {
  task: Pick<PlanTask, 'summary' | 'status' | 'assignees'> & Partial<Pick<PlanTask, 'delivered'>>;
  c: Pick<Commitment, 'overdue' | 'heldUp' | 'expectedOn'> | null;
  today: string;
  mine: boolean;
  manages: boolean;
  /** The reader sees how its delivery and acceptance stand. */
  path: boolean;
}

export function leadOf({ task, c, today, mine, manages, path }: LeadOf): Lead {
  if (task.summary) return 'phase';
  if (path) return 'path';
  if (task.status === 'done') return 'done';
  if (task.delivered) return 'delivered';
  if (!task.assignees.length) return 'nobody';
  if (!c) return 'still';
  if (c.expectedOn !== null && c.expectedOn >= today) return 'lands';
  if (c.overdue && c.heldUp) return 'held';
  if (c.overdue) return mine ? 'give' : manages ? 'ask' : 'still';
  return mine ? 'question' : 'still';
}

/** Whose answers the manager writes down: those who can't sign in to give them. */
export const toRecord = (owners: readonly Owner[], canRecordFor: boolean): Owner[] => (canRecordFor ? owners.filter((o) => !o.hasAccount && !o.me) : []);

/** Its stone: the owner's own fresh word turns it before its date does. */
export function stoneOf(standing: StoneState, owners: readonly Pick<Owner, 'confidence' | 'stale'>[]): StoneState {
  if (standing !== 'open') return standing;
  const fresh = owners.filter((o) => !o.stale).map((o) => o.confidence);
  return fresh.includes('will_miss') ? 'late' : fresh.includes('at_risk') ? 'risk' : standing;
}

/** Of the owners' fresh answers, the one that says the most trouble. Nothing said of its date holds once it is done or delivered. */
export function troubled(task: Pick<PlanTask, 'status'> & Partial<Pick<PlanTask, 'delivered'>>, owners: readonly Pick<Owner, 'confidence' | 'stale'>[]): 'will_miss' | 'at_risk' | null {
  if (task.status === 'done' || task.delivered) return null;
  const fresh = owners.filter((o) => !o.stale).map((o) => o.confidence);
  return fresh.includes('will_miss') ? 'will_miss' : fresh.includes('at_risk') ? 'at_risk' : null;
}

/** That it is done: the day, and how late that was. */
export function doneWords(task: Pick<PlanTask, 'milestone' | 'doneOn'>, c: Pick<Commitment, 'due' | 'otherDue'> | null, w: TaskPanelWords): string {
  const d = w.done;
  if (!task.doneOn) return task.milestone ? d.met : d.plain;
  const late = c ? pastDates(task.doneOn, c.otherDue ? [c.due, c.otherDue] : [c.due], w.schedule, task.milestone) : null;
  return `${w.fill(task.milestone ? d.metOn : d.on, { date: w.long(task.doneOn) })}${late ? `${w.comma}${late}` : ''}`;
}

/** A piece of work that waits on this one, as a row says it. */
export interface Waiter {
  id: string;
  name: string;
  owners: string[];
  state: StoneState;
  end: string;
  late: boolean;
  /** What it waits for, where the piece is another company's and only waits for us: under how late it is. */
  waits: string | null;
  /** How many pieces of late work it waits for. */
  roots: number;
}

type Listed = Pick<CommitmentsData, 'commitments' | 'people'>;

/** Everything after a piece of work that isn't done, the nearest first, each with how many steps after it stands. */
export function after(taskId: string, list: readonly Pick<Commitment, 'taskId' | 'waitedOnBy' | 'kept' | 'start'>[]): { id: string; step: number }[] {
  const byId = new Map(list.map((c) => [c.taskId, c]));
  const seen = new Set([taskId]);
  const found: { id: string; step: number }[] = [];
  let at = [taskId];
  for (let step = 1; at.length; step += 1) {
    const next = [...new Set(at.flatMap((id) => byId.get(id)?.waitedOnBy ?? []))].filter((id) => !seen.has(id));
    for (const id of next) seen.add(id);
    const open = next.filter((id) => byId.get(id)?.kept === false).sort((a, b) => byId.get(a)!.start.localeCompare(byId.get(b)!.start));
    found.push(...open.map((id) => ({ id, step })));
    at = next;
  }
  return found;
}

/** How a piece that waits on others is told: how late it is, and beside that whom it waits for where its owner is another company's and it only waits for us. */
export function waiterOf(c: CommitmentsData['commitments'][number], data: Listed & Pick<CommitmentsData, 'parties'>, w: TaskPanelWords, me: string | null, off?: Due['off']): Waiter {
  const people = new Map(data.people.map((p) => [p.id, p]));
  const outside = (id: string) => {
    const kind = data.parties.find((p) => p.id === people.get(id)?.partyId)?.kind;
    return kind !== undefined && kind !== 'internal';
  };
  const roots = c.heldUpBy.length;
  const theirs = c.owners.length > 0 && c.owners.every((o) => outside(o.personId));
  // Nobody outside is told that their own side's work is late while it only waits for ours.
  const late = c.overdue && !(theirs && roots > 0 && me !== null && outside(me));
  const waits = roots > 2 ? w.waits.several : roots === 2 ? w.waits.both : w.waits.it;
  const given = c.kept ? null : (c.delivered ?? null);
  const due = w.schedule.fill(w.schedule.dueStart, { date: w.schedule.dueDays({ on: c.due, or: c.otherDue, off }) });
  return {
    id: c.taskId,
    name: c.name,
    owners: c.owners.map((o) => people.get(o.personId)?.name ?? '').filter(Boolean),
    state: c.kept ? 'done' : late ? 'late' : 'open',
    end: c.kept ? w.done.plain : given ? w.schedule.deliveredOn(given.on) : late ? w.late(c.lateBy, undefined, c.milestone) : theirs && roots > 0 ? waits : due,
    late,
    waits: late && theirs && roots > 0 ? waits : null,
    roots,
  };
}

/** The other late work that what waits on this one waits for as well. */
export function alsoHolding(taskId: string, waiters: readonly Pick<Commitment, 'heldUpBy'>[]): number {
  return new Set(waiters.flatMap((c) => c.heldUpBy.map((h) => h.taskId)).filter((id) => id !== taskId)).size;
}
