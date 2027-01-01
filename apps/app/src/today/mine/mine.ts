import { addCalendarDays, calendarDaysBetween, type Confidence, type Matter, type MatterTask } from '@almodeer/domain';
import type { Commitment, CommitmentsData } from '../../commitments/data';
import { isAside } from '../aside';
import { pathOfWork, type PathFrom, type PathOfWork } from '../chain';
import { sideOf } from '../faces';

export type Work = Pick<CommitmentsData, 'today' | 'myPersonId' | 'commitments' | 'people' | 'parties' | 'chains'>;
type OwnMatter = Extract<Matter, { kind: 'own' | 'asked' }>;

const soonest = (a: Commitment, b: Commitment) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name);
export const isMine = (work: Work, c: Commitment): boolean => c.owners.some((o) => o.personId === work.myPersonId);
/** The reader's open work, the soonest due first. What they delivered is still open, and nothing of it is theirs to do: `stillMine` leaves it out. */
export const ownOpen = (work: Work): Commitment[] => work.commitments.filter((c) => !c.kept && isMine(work, c)).sort(soonest);
export const stillMine = (work: Work): Commitment[] => ownOpen(work).filter((c) => !c.delivered);
/** The next of a piece's dates: its second once the first has passed. */
export const dateOf = (work: Work, c: Commitment): string => (c.due < work.today && c.otherDue && c.otherDue >= work.today ? c.otherDue : c.due);
/** An answer about a piece that was begun: null for whatever wasn't chosen, which follows the piece. */
export interface Begun {
  on: string | null;
  level: Confidence | null;
  share: string | null;
  help: string | null;
}
export const NOT_BEGUN: Begun = { on: null, level: null, share: null, help: null };
export const isBegun = (it: Begun): boolean => !!(it.on ?? it.level ?? it.share ?? it.help?.trim());
/** What is offered of it on another day: all but a day that has passed since, which can't be promised any more. */
export const begunStill = (was: Begun, today: string): Begun => (was.on !== null && was.on < today ? { ...was, on: null } : was);

/** A piece of the reader's own, as far as a question about it goes: the plan's, or one a client or vendor owes. */
export type OwnPiece = Pick<Commitment, 'taskId' | 'name' | 'due' | 'otherDue' | 'off' | 'overdue' | 'milestone' | 'kept' | 'doneOn' | 'percentComplete'> & { owners: readonly Pick<Commitment['owners'][number], 'personId' | 'confidence' | 'checkedOn' | 'expectedOn'>[] };
/** What the reader last said about a piece of theirs. */
export const lastWord = <O extends { personId: string | null }>({ myPersonId }: { myPersonId: string | null }, c: { owners: readonly O[] }): O | null => c.owners.find((o) => o.personId === myPersonId) ?? null;

export const ownMatter = (matters: readonly Matter[], taskId: string): OwnMatter | null =>
  matters.find((m): m is OwnMatter => (m.kind === 'own' && m.commitment.taskId === taskId) || (m.kind === 'asked' && m.taskId === taskId)) ?? null;

/** The large thing of the page: the first of these that is true. */
export type MineLead =
  /** Their own late work that can move, what holds the most first. */
  | { kind: 'past'; late: Commitment[] }
  /** Work that isn't late: they were asked about it, or its day may not hold. */
  | { kind: 'word'; about: Commitment; asked: boolean }
  /** A moment of the sprint, or a benefit's value, by its own words. */
  | { kind: 'aside'; key: string }
  | { kind: 'none' }
  | { kind: 'done' }
  /** Nothing of theirs has come due yet. */
  | { kind: 'first'; next: Commitment }
  /** The next piece is due this week. */
  | { kind: 'next'; next: Commitment }
  /** `next` is null where all that is open was delivered and waits to be accepted. */
  | { kind: 'clear' | 'rest'; next: Commitment | null };

/** How near a date has to be to lead the page. */
const SOON = 7;

/**
 * What the page opens with, from the matters it began with and those answered on this visit. Late work that was put off is
 * no matter until it comes back: it stands in "Next for you" then, and doesn't lead.
 */
export function mineLead(work: Work, matters: readonly Matter[]): MineLead {
  const byId = new Map(work.commitments.map((c) => [c.taskId, c]));
  const own = matters.filter((m): m is OwnMatter => m.kind === 'own' || m.kind === 'asked');
  const of = (m: OwnMatter) => byId.get(m.kind === 'own' ? m.commitment.taskId : m.taskId);
  const late = own.filter((m) => m.state === 'late').flatMap((m) => of(m) ?? []);
  // What was answered today is no matter any more, and is still past its date.
  const answered = ownOpen(work).filter((c) => c.overdue && !c.heldUp && lastWord(work, c)?.checkedOn === work.today && !late.includes(c));
  if (late.length + answered.length > 0) return { kind: 'past', late: [...late, ...answered].sort((a, b) => b.downstream - a.downstream || soonest(a, b)) };
  const word = own.find((m) => of(m));
  if (word) return { kind: 'word', about: of(word)!, asked: word.kind === 'asked' || word.askedBy !== null };
  const aside = matters.find(isAside);
  if (aside) return { kind: 'aside', key: aside.key };
  const mine = work.commitments.filter((c) => isMine(work, c));
  if (!mine.length) return { kind: 'none' };
  // Work that waits for others has no date of its own to lead with while something else can move.
  const [next] = stillMine(work).filter((c) => !c.overdue);
  // Late work that isn't theirs to move is no reason to say more is due; late work they put off is.
  const quiet = ownOpen(work).some((c) => c.overdue && !c.heldUp) ? 'rest' : 'clear';
  if (!next) return ownOpen(work).length ? { kind: quiet, next: stillMine(work)[0] ?? null } : { kind: 'done' };
  if (calendarDaysBetween(work.today, dateOf(work, next)) <= SOON && !next.waitsToStart) return { kind: 'next', next };
  return mine.some((c) => c.kept || c.overdue) ? { kind: quiet, next } : { kind: 'first', next };
}

/** As many tiles as the first group has, whatever else the page has. */
const FIRST = 4;

/** What else needs them, a tile each while there is room beside the `taken`, and the rest in the last one together. */
export function tilesOf<T>(rest: readonly T[], taken: number): { own: T[]; stacked: T[] } {
  // The pile always has its place, whatever stands before it.
  const room = Math.max(1, FIRST - taken);
  const own = rest.length <= room ? room : room - 1;
  return { own: rest.slice(0, own), stacked: rest.slice(own) };
}

/** The piece the page asks about: late work, one it was asked about, or the next one that can be worked on and is due soon. */
export function askedAbout(lead: MineLead): Commitment[] {
  if (lead.kind === 'past') return lead.late;
  if (lead.kind === 'word') return [lead.about];
  return lead.kind === 'next' ? [lead.next] : [];
}

/** The reader's late work with what stands behind it, as the chain draws it. */
export function pathOfMine(work: Work, late: readonly Commitment[], from: PathFrom): PathOfWork {
  const people = new Map(work.people.map((p) => [p.id, p]));
  const [first] = late;
  const steps = work.chains.find((chain) => chain.steps[0] === first?.taskId)?.steps.slice(1) ?? first?.waitedOnBy.slice(0, 1) ?? [];
  const byId = new Map(work.commitments.map((c) => [c.taskId, c]));
  const tasks = late.map((c): MatterTask => ({
    taskId: c.taskId,
    name: c.name,
    milestone: c.milestone,
    due: c.due,
    otherDue: c.otherDue,
    daysLate: calendarDaysBetween(c.due, work.today),
    percent: c.percentComplete,
    owners: [...c.owners].sort((a, b) => Number(b.personId === work.myPersonId) - Number(a.personId === work.myPersonId)).flatMap((o) => (people.has(o.personId) ? [{ name: people.get(o.personId)!.name, side: sideOf(people.get(o.personId)!.partyKind) }] : [])),
    reached: [],
    askedOn: null,
    expectedOn: null,
    needsDay: false,
  }));
  return pathOfWork({ tasks, next: steps.flatMap((id) => (byId.has(id) && !late.some((c) => c.taskId === id) ? [{ taskId: id, name: byId.get(id)!.name }] : [])) }, from);
}

/** How much waits on the late work, however far behind it: what one piece holds, or everything behind several of them once each, when the plan is here to say. */
export const heldBy = (late: readonly Commitment[], path: Pick<PathOfWork, 'then' | 'waits'> | null): number => (late.length === 1 ? late[0]!.downstream : path ? path.then.length + path.waits.length : 0);

/** What else a piece waits for beside the ones named, by name, what nobody has last. */
export function othersBefore(work: Work, taskId: string, but: readonly string[]): string[] {
  const byId = new Map(work.commitments.map((c) => [c.taskId, c]));
  const { waitsOn = [], waitsFor = [] } = byId.get(taskId) ?? {};
  return [...waitsOn.flatMap((id) => (!but.includes(id) && byId.get(id)?.kept === false ? [byId.get(id)!.name] : [])), ...waitsFor.flatMap((w) => (w.owners.length === 0 ? [w.name] : []))];
}

/** What can start once a piece is done, and what else that waits for. */
export function startsAfter(work: Work, taskId: string): { name: string; others: string[] } | null {
  const byId = new Map(work.commitments.map((x) => [x.taskId, x]));
  const chain = work.chains.find((x) => x.steps[0] === taskId)?.steps[1];
  const next = byId.get(chain ?? byId.get(taskId)?.waitedOnBy[0] ?? '');
  if (!next || next.kept || next.delivered) return null;
  return { name: next.name, others: othersBefore(work, next.taskId, [taskId]) };
}

/** A piece the reader's work waits for, and which of theirs it is for. */
export interface WaitedFor {
  piece: Commitment;
  owners: string[];
  mine: Commitment;
  /** 0 for work that itself waits, unless the contract sets its day. */
  daysLate: number;
}

/** What the reader's open work waits for that isn't theirs, the soonest due first. */
export function waitedFor(work: Work): WaitedFor[] {
  const byId = new Map(work.commitments.map((c) => [c.taskId, c]));
  const names = new Map(work.people.map((p) => [p.id, p.name]));
  const found = new Map<string, WaitedFor>();
  for (const mine of ownOpen(work)) {
    for (const id of [...mine.heldUpBy.map((h) => h.taskId), ...mine.waitsOn]) {
      const piece = byId.get(id);
      if (!piece || piece.kept || isMine(work, piece) || found.has(id)) continue;
      found.set(id, { piece, owners: piece.owners.flatMap((o) => names.get(o.personId) ?? []), mine, daysLate: piece.overdue && (!piece.heldUp || piece.dueSource === 'deadline') ? calendarDaysBetween(piece.due, work.today) : 0 });
    }
  }
  return [...found.values()].sort((a, b) => soonest(a.piece, b.piece));
}

/** The same, each under the piece of theirs that waits for it, so that piece is named once however much it waits for. */
export function waitsOfEach(waits: readonly WaitedFor[]): { mine: Commitment; waits: WaitedFor[] }[] {
  const each = new Map<string, { mine: Commitment; waits: WaitedFor[] }>();
  for (const one of waits) {
    const of = each.get(one.mine.taskId);
    if (of) of.waits.push(one);
    else each.set(one.mine.taskId, { mine: one.mine, waits: [one] });
  }
  return [...each.values()];
}

/** The answers to "How far is it?": what is recorded now and up to three steps on, before Done. */
export function sharesFrom(percent: number): number[] {
  const tens = Array.from({ length: 9 }, (_, i) => (i + 1) * 10).filter((n) => n > percent);
  const more = tens.length <= 3 ? tens : [0, 1, 2].map((i) => tens[Math.round((i * (tens.length - 1)) / 2)]!);
  return percent >= 100 ? [] : [percent, ...more];
}

/** How sure they are that it lands on its day. Will miss is an answer too: the manager plans with it. */
export const LEVELS: readonly Confidence[] = ['sure', 'likely', 'at_risk', 'will_miss'];

/** As many as "Next for you" has room for: what is theirs to do, then what they delivered and waits to be accepted. */
export const NEXT_SHOWN = 3;
export const shownNext = (work: Work, but: readonly Commitment[]): Commitment[] =>
  [...stillMine(work), ...ownOpen(work).filter((c) => c.delivered)].filter((c) => !but.some((b) => b.taskId === c.taskId)).slice(0, NEXT_SHOWN);

/** The first days a phone offers are the next seven. */
export const inFirstRow = (today: string, day: string | null): boolean => day === null || day < addCalendarDays(today, 7);
