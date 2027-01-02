/**
 * What the Commitments page shows of the record, as plain data: every piece with its people, how it stands and what
 * it hangs from, in the shapes the page's drawings take. How a piece stands is the plan's own rule; only its words are
 * chosen here. A sponsor is told why a piece is at risk by its dates alone, and nothing an owner said
 * (docs/prd.md section 3); an owner's word is the owner's and the project manager's.
 */
import type { StoneState } from '@almodeer/charts';
import { calendarDaysBetween, causeGroupOf, datedReasons, downstreamOf, holdingUp, lateOrder, needsSomebody, promisesOf, shouldHaveStarted, waysOf, type CauseGroup, type Confidence, type DayOff, type Delivered, type PartyKind, type RiskReason } from '@almodeer/domain';
import { interpolate as fill, type Awaited, type CommitmentPageWords, type DeliveredHere } from '@almodeer/i18n';
import type { Day, Person } from '../../kit/hand';
import type { PlanLink, PlanTask } from '../../plan/data';
import { dueDay } from '../../today/due';
import { initialsOf } from '../../ui/initials';
import type { CommitmentsData } from '../data';

export interface PagePerson extends Person {
  id: string;
  role: string | null;
  party: string;
  partyId: string;
  /** Works on our side, whichever company. */
  ours: boolean;
  /** Can be asked, and can answer, in the app. */
  account: boolean;
  /** Reads here the day that is given to them. */
  told: boolean;
}

export interface OwnersWord {
  owner: string;
  confidence: Confidence;
  on: Day;
  note: string | null;
  /** The day it is expected, once its owner has said it. */
  expected: Day | null;
  /** Said before its date passed and nothing since, so it answers nothing any more. */
  stale: boolean;
  /** Who wrote it down, where the owner didn't. */
  toldTo: string | null;
}

export interface Piece {
  id: string;
  name: string;
  row: number;
  milestone: boolean;
  owners: readonly PagePerson[];
  due: Day;
  otherDue: Day | null;
  /** The contract's own day, where that is a day off and `due` the working day before it. */
  off?: DayOff;
  /** An item of continuous flow owes no day. */
  owesNoDay: boolean;
  lands: Day | null;
  doneOn: Day | null;
  start: Day;
  finish: Day;
  percent: number;
  group: CauseGroup;
  state: StoneState;
  lateBy: number;
  /** What it waits for before it can start, the nearest first. */
  waitsFor: readonly Awaited[];
  /** Delivered, and waiting for its party (E168): open and on track, and nothing more is asked of its owner. */
  delivered: DeliveredHere | null;
  should: boolean;
  underway: boolean;
  reason: RiskReason | null;
  /** Days between its date and where the plan has it end; 0 while it keeps it. */
  plannedAfter: number;
  /** How many commitments wait for it, directly or further on. */
  downstream: number;
  before: readonly string[];
  /** The next commitments after it: said only of what nobody has, which the record of commitments doesn't hold. */
  after?: readonly string[];
  owedTo: string | null;
  /** The outside party it is owed to, by name. */
  owedToName: string | null;
  word: OwnersWord | null;
  /** The day its owner has given, while it is still to come and as far as the reader is told it. */
  expected: Day | null;
}

/** What stands between us and one outside party, each side by its dates. */
export interface Between {
  id: string;
  name: string;
  they: readonly Piece[];
  /** What it is owed, with what nobody has yet. */
  we: readonly Piece[];
}

export interface Pieces {
  today: Day;
  me: string | null;
  manages: boolean;
  people: ReadonlyMap<string, PagePerson>;
  /** What nobody has yet: what an outside party is owed, and work that somebody's commitment waits for. It is no one's commitment, and it is waited for all the same. */
  unowned: readonly Piece[];
  /** Outside parties, with what stands between us. */
  parties: readonly Between[];
  all: readonly Piece[];
  byId: ReadonlyMap<string, Piece>;
  /** Everyone who has promised something, whoever reads it first and the rest in the plan's order. */
  cast: readonly string[];
  promises: (personId: string) => { now: readonly Piece[]; later: readonly Piece[] };
  /** The late pieces that others wait behind, and all that waits behind them. */
  holding: { roots: readonly Piece[]; behind: readonly Piece[] };
  /** Late work in the order that a manager's Today names it. */
  lateOrder: (a: Pick<Piece, 'id'>, b: Pick<Piece, 'id'>) => number;
}

const SIDES: Record<PartyKind, Person['side']> = { internal: 'us', sponsor: 'us', client: 'client', vendor: 'vendor', partner: 'vendor' };

export function peopleOf(data: Pick<CommitmentsData, 'people' | 'myPersonId'>): Map<string, PagePerson> {
  return new Map(
    data.people.map((p) => [
      p.id,
      { id: p.id, name: p.name, initials: initialsOf(p.name), side: p.id === data.myPersonId ? 'you' : SIDES[p.partyKind], role: p.roleTitle, party: p.partyName, partyId: p.partyId, ours: p.partyKind === 'internal', account: p.hasAccount, told: p.told },
    ]),
  );
}

interface Reader {
  /** Runs the project, so reads every owner's word. */
  manages: boolean;
  /** Told why a piece is at risk by its dates alone. */
  dated: boolean;
}

/** `links`: the plan's, for a page that says what waits for work nobody has. */
export function piecesOf(data: CommitmentsData, tasks: readonly PlanTask[], { manages, dated }: Reader, links: readonly Pick<PlanLink, 'predecessorId' | 'successorId' | 'type'>[] = []): Pieces {
  const people = peopleOf(data);
  const task = new Map(tasks.map((t) => [t.id, t]));
  const partyName = new Map(data.parties.map((p) => [p.id, p.name]));
  const owedTo = new Map([...tasks.map((t) => [t.id, t.owedToPartyId] as const), ...data.commitments.map((c) => [c.taskId, c.owedToPartyId] as const)]);
  const waitsWith = (id: string, d: Delivered | null | undefined) => (d ? { ...d, party: partyName.get(owedTo.get(id) ?? '') ?? null } : null);
  const told = new Map(data.told.map((d) => [d.taskId, d.expectedOn]));
  const outside = new Map(data.parties.filter((p) => p.kind !== 'internal').map((p) => [p.id, p.name]));
  const index = new Map(data.commitments.map((c) => [c.taskId, c]));
  const all = data.commitments.map((c): Piece => {
    const t = task.get(c.taskId);
    const read = dated ? { ...c, reasons: datedReasons(c.reasons) } : c;
    const group = causeGroupOf(read);
    const underway = t?.status === 'in_progress';
    const reasons = read.reasons.filter((r) => r !== 'overdue' && r !== 'held_up' && r !== 'lands_late');
    const said = [...c.owners].filter((o) => o.confidence && o.checkedOn && (manages || o.personId === data.myPersonId)).sort((a, b) => b.checkedOn!.localeCompare(a.checkedOn!))[0];
    return {
      id: c.taskId,
      name: c.name,
      row: c.row,
      milestone: c.milestone,
      owners: c.owners.flatMap((o) => people.get(o.personId) ?? []),
      due: c.due,
      otherDue: c.otherDue,
      ...(c.off ? { off: c.off } : {}),
      owesNoDay: !!c.inProgressSince,
      lands: c.kept ? null : (t?.expected ?? null),
      doneOn: c.doneOn,
      start: c.start,
      finish: c.finish,
      percent: c.percentComplete,
      group,
      state: c.kept ? 'done' : c.overdue ? 'late' : group === 'risk' || group === 'behind' ? 'risk' : 'open',
      lateBy: c.overdue ? c.lateBy : 0,
      waitsFor: c.waitsFor.map((w) => ({ name: w.name, delivered: waitsWith(w.taskId, w.delivered) })),
      delivered: waitsWith(c.taskId, c.delivered),
      should: shouldHaveStarted(c, underway, data.today),
      underway,
      reason: c.kept || c.overdue ? null : (reasons[0] ?? null),
      plannedAfter: !c.kept && !c.overdue && read.reasons.includes('lands_late') ? c.lateBy : 0,
      downstream: downstreamOf(index, c.taskId).length,
      before: c.waitsOn,
      owedTo: c.owedToPartyId,
      owedToName: outside.get(c.owedToPartyId ?? '') ?? null,
      word:
        !said || c.kept
          ? null
          : { owner: people.get(said.personId)?.name ?? '', confidence: said.confidence!, on: said.checkedOn!, note: said.note, expected: said.expectedOn, stale: said.stale || c.overdue, toldTo: said.recordedBy },
      expected: c.kept ? null : said?.expectedOn && said.expectedOn >= data.today ? said.expectedOn : (told.get(c.taskId) ?? null),
    };
  });
  const byId = new Map(all.map((c) => [c.id, c]));
  const ways = waysOf(tasks, links);
  const free = tasks
    .filter((t) => ((outside.has(t.owedToPartyId ?? '') && !t.summary && t.assignees.length === 0) || needsSomebody(t)) && !byId.has(t.id))
    .flatMap((t): Piece[] => {
      const after = t.status === 'done' ? [] : ways.after(t.id).flatMap(({ id }) => (index.has(id) ? [id] : []));
      const owed = outside.get(t.owedToPartyId ?? '') ?? null;
      if (owed === null && after.length === 0) return [];
      return [{ ...unowned(t, data.today, owed, waitsWith(t.id, t.delivered)), after, downstream: new Set(after.flatMap((id) => [id, ...downstreamOf(index, id)])).size }];
    });
  const pick = (list: readonly { taskId: string }[]) => list.map((c) => byId.get(c.taskId)!);
  const { roots, behind } = holdingUp(data.commitments);
  const byPath = lateOrder(data.commitments);
  const cast = [...new Set([...data.commitments].sort((a, b) => a.row - b.row).flatMap((c) => c.owners.map((o) => o.personId)))].filter((id) => people.has(id));
  return {
    today: data.today,
    me: data.myPersonId,
    manages,
    people,
    cast: [...cast.filter((id) => id === data.myPersonId), ...cast.filter((id) => id !== data.myPersonId)],
    promises: (personId) => {
      const { now, later } = promisesOf(data.commitments, personId, data.today);
      return { now: pick(now), later: pick(later) };
    },
    holding: { roots: pick(roots), behind: pick(behind) },
    lateOrder: (a, b) => byPath(a.id, b.id),
    parties: data.parties
      .filter((p) => p.kind !== 'internal')
      .map((p) => {
        const they = all.filter((c) => c.owners.some((o) => o.partyId === p.id));
        return { id: p.id, name: p.name, they: they.sort(byDue), we: [...all, ...free].filter((c) => c.owedTo === p.id && !they.includes(c)).sort(byDue) };
      })
      .filter((p) => p.they.length + p.we.length > 0),
    unowned: free,
    all,
    byId,
  };
}

const byDue = (a: Piece, b: Piece) => a.due.localeCompare(b.due) || a.row - b.row;

/** Something that nobody has yet, and the outside party it is owed to, where there is one. */
function unowned(t: PlanTask, today: Day, party: string | null, delivered: DeliveredHere | null): Omit<Piece, 'downstream'> {
  const kept = t.status === 'done';
  const due = t.due ?? t.finish;
  return {
    id: t.id,
    name: t.name,
    row: t.row,
    milestone: t.milestone,
    owners: [],
    due,
    otherDue: t.deadlines.length > 1 ? t.deadlines.at(-1)!.date : null,
    ...(t.off ? { off: t.off } : {}),
    owesNoDay: false,
    lands: kept ? null : t.expected,
    doneOn: t.doneOn,
    start: t.start,
    finish: t.finish,
    percent: t.percentComplete,
    group: kept ? 'kept' : delivered ? 'delivered' : t.late ? 'own' : 'open',
    state: kept ? 'done' : t.late ? 'late' : 'open',
    lateBy: t.late ? calendarDaysBetween(due, today) : 0,
    waitsFor: [],
    delivered,
    should: false,
    underway: t.status === 'in_progress',
    reason: null,
    plannedAfter: 0,
    before: [],
    owedTo: t.owedToPartyId,
    owedToName: party,
    word: null,
    expected: null,
  };
}

/** A few words of a line: what they weigh and whether they are late or at risk. */
export interface Bit {
  words: string;
  tone?: 'ink' | 'mute' | 'late' | 'risk';
  strong?: boolean;
}

/** Words that follow others elsewhere, where they open the line. */
const startOf = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** A line of its own opens as a sentence does. */
export const opened = (line: Bit[]): Bit[] => line.map((bit, i) => (i ? bit : { ...bit, words: startOf(bit.words) }));

/** Between two parts of a line, as the language has it. */
export const comma = (w: CommitmentPageWords) => w.after.slice(0, 1) + ' ';

const mute = (words: string): Bit => ({ words, tone: 'mute' });

/** The day it ends, where that is known: the day it lands if the rest goes to plan, or the plan's own while that comes after its date. */
const endOf = (c: Piece): { on: Day; planned: boolean } | null => (c.lands ? { on: c.lands, planned: false } : c.plannedAfter > 0 ? { on: c.finish, planned: true } : null);

/** How far past its date a piece lands that isn't late yet: "42 days late". Null while it keeps it, and where it is late already, which is said as that. */
export function landsLate(w: CommitmentPageWords, c: Piece): string | null {
  const end = c.state === 'open' || c.state === 'risk' ? endOf(c) : null;
  return end && !c.delivered && !c.owesNoDay ? w.pastDate(end.on, c) : null;
}

/** Where a piece ends, with how far past its date that is: "lands 30 May, 42 days late". What the day rests on is said once, beside the whole. */
export function landing(w: CommitmentPageWords, c: Piece): Bit[] {
  const end = endOf(c);
  if (!end || c.owesNoDay || (end.on === c.due && !c.otherDue)) return [];
  const past = landsLate(w, c);
  const day: Bit = { words: fill(end.planned ? w.plannedOn : w.lands, { date: w.day(end.on) }), tone: past ? 'ink' : 'mute' };
  return past ? [day, mute(comma(w)), { words: past, tone: 'late', strong: true }] : [day];
}

const REASONS = { will_miss: 'miss', at_risk: 'risk', stuck_today: 'stuck', behind: 'behind' } as const;

/** Why a piece that isn't late needs a look: what it waits for, that it should have begun, or what its owner said. Null where only its day says it. */
function why(w: CommitmentPageWords, c: Piece, brief: boolean): string | null {
  if (c.group === 'behind') return fill(w.waitsOnAlone, { what: w.awaited(c.waitsFor.slice(0, brief ? 1 : 2)) });
  if (c.should) return fill(w.started, { date: w.day(c.start) });
  return c.reason && c.reason in REASONS ? w.late[REASONS[c.reason as keyof typeof REASONS]] : null;
}

interface Standing {
  /** Beside others in a drawing or a list: one thing it waits for, and no more. */
  brief?: boolean;
  /** What it waits for is drawn beside it, so its dates are said and not that. */
  tied?: boolean;
}

/** How a piece stands, in a line of words: how late it is and what it waits for; why it needs a look; or its date. Where it lands after that, how far after is said with it. */
export function standing(w: CommitmentPageWords, c: Piece, { brief = false, tied = false }: Standing = {}): Bit[] {
  if (c.group === 'kept') return [mute(c.doneOn ? fill(w.kept, { date: w.day(c.doneOn) }) : w.keptAlone)];
  if (c.delivered) return [{ words: w.delivered(c.delivered) }];
  if (c.state === 'late') {
    const late: Bit = { words: w.lateBy(c.lateBy, c.milestone), tone: 'late', strong: true };
    return c.group === 'behind' && c.waitsFor.length > 0 ? [late, mute(comma(w) + fill(w.waitsOn, { what: w.awaited(c.waitsFor.slice(0, brief ? 1 : 2)) }))] : [late];
  }
  const ends = landing(w, c);
  const reason = c.state === 'risk' && !(tied && c.group === 'behind') ? why(w, c, brief) : null;
  if (reason) return landsLate(w, c) ? [{ words: reason }, mute(comma(w)), ...ends] : [{ words: reason }];
  if (c.owesNoDay) return [mute(c.underway ? w.underway : w.canStart)];
  const due = fill(w.dueLine, { due: w.due(dueDay(c)) });
  return ends.length ? [mute(due + comma(w)), ...ends] : [mute(due)];
}

/** What the table's own column of state says: the word for how it stands, and under it why, with what its owner has said of it. */
export function listState(w: CommitmentPageWords, c: Piece): { first: Bit; under: readonly Bit[][] } {
  if (c.group === 'kept' || c.delivered) return { first: standing(w, c)[0]!, under: [] };
  if (c.state === 'late') {
    const waits = c.group === 'behind' && c.waitsFor.length > 0 ? startOf(fill(w.waitsOn, { what: w.awaited(c.waitsFor.slice(0, 1)) })) : null;
    const under = [waits, c.expected ? fill(w.land.expected, { date: w.day(c.expected) }) : null, c.percent > 0 ? w.percentDone(c.percent) : null, c.word?.note ? w.quoted(c.word.note) : null];
    return { first: { words: w.lateBy(c.lateBy, c.milestone), tone: 'late', strong: true }, under: under.flatMap((line) => (line ? [[mute(line)]] : [])) };
  }
  if (c.state === 'risk') {
    // Where its owner's word is the reason, what they wrote with it says the most.
    const note = c.reason === 'at_risk' || c.reason === 'will_miss' ? c.word?.note : null;
    const theirs = c.reason === 'at_risk' && c.group !== 'behind' && !c.should;
    const reason = theirs ? (note ? null : w.late.theirs) : why(w, c, true);
    // Where it lands has a column of its own; the plan's day, where that is all there is, has none.
    const ends = c.lands ? [] : opened(landing(w, c));
    return { first: { words: w.filters.risk, strong: true }, under: [...(reason ? [[mute(reason)]] : []), ...(note ? [[mute(w.quoted(note))]] : []), ...(ends.length ? [ends] : [])] };
  }
  if (c.underway) return { first: { words: w.underway }, under: [] };
  const [first] = c.waitsFor;
  if (first) return { first: mute(first.delivered ? fill(w.waitsOnAlone, { what: w.awaited([first]) }) : fill(w.afterAlone, { name: w.awaited([first]) })), under: [] };
  return { first: { words: w.canStart }, under: [] };
}

/** The same on a phone, where the list has no columns: one line, or for what is late or at risk the word for it, why, and where it lands. */
export function listLines(w: CommitmentPageWords, c: Piece): readonly Bit[][] {
  if (c.state !== 'risk' && c.state !== 'late') return [standing(w, c, { brief: true })];
  const { first, under } = listState(w, c);
  return [[first], ...under, ...(c.state === 'risk' && c.lands ? [opened(landing(w, c))] : [])].filter((line) => line.length > 0);
}

/** The list's kinds, as its words say them. */
export const SHOWN = ['all', 'late', 'risk', 'delivered', 'open', 'kept'] as const;
export type Shown = (typeof SHOWN)[number];

export function isShown(c: Piece, show: Shown): boolean {
  if (show === 'all') return true;
  if (show === 'kept') return c.state === 'done';
  if (show === 'delivered') return !!c.delivered;
  if (show === 'open') return c.state === 'open' && !c.delivered;
  return c.state === show;
}

export const countOf = (all: readonly Piece[]) => ({ open: all.filter((c) => c.state !== 'done').length, late: all.filter((c) => c.state === 'late').length, risk: all.filter((c) => c.state === 'risk').length });

/**
 * Whose lists the page shows, and everyone whose can be read: the reader first, also where nothing is promised by them. A
 * sponsor owes nothing and waits for the whole of it, so theirs are the project manager's lists.
 */
export function listsOf({ me, cast }: Pick<Pieces, 'me' | 'cast'>, { sponsor, managerPersonId, asked }: { sponsor: boolean; managerPersonId: string | null; asked: string | null }): { own: string | null; who: string; cast: readonly string[] } {
  const own = me && (!sponsor || cast.includes(me)) ? me : (managerPersonId ?? cast[0] ?? me);
  return { own, who: asked ?? own ?? '', cast: own ? [own, ...cast.filter((id) => id !== own)] : cast };
}
