/**
 * What the Commitments page shows of the record, as plain data: every piece with its people, how it stands and what
 * it hangs from, in the shapes the page's drawings take. How a piece stands is the plan's own rule; only its words are
 * chosen here. A sponsor is told why a piece is at risk by its dates alone, and nothing an owner said
 * (docs/prd.md section 3); an owner's word is the owner's and the project manager's.
 */
import type { StoneState } from '@almodeer/charts';
import { calendarDaysBetween, causeGroupOf, datedReasons, holdingUp, inTheWayOf, promisesOf, shouldHaveStarted, type CauseGroup, type Confidence, type Delivered, type InTheWay, type PartyKind, type RiskReason } from '@almodeer/domain';
import { interpolate as fill, type Awaited, type CommitmentPageWords, type DeliveredHere } from '@almodeer/i18n';
import type { Day, Person } from '../../kit/hand';
import type { PlanTask } from '../../plan/data';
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
  downstream: number;
  before: readonly string[];
  after: readonly string[];
  owedTo: string | null;
  word: OwnersWord | null;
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
  /** Outside parties, with what stands between us. */
  parties: readonly Between[];
  all: readonly Piece[];
  byId: ReadonlyMap<string, Piece>;
  /** Everyone who has promised something, whoever reads it first and the rest in the plan's order. */
  cast: readonly string[];
  /** What stands in a person's way. */
  wayOf: (personId: string) => InTheWay | null;
  promises: (personId: string) => { now: readonly Piece[]; later: readonly Piece[] };
  /** The late pieces that others wait behind, and all that waits behind them. */
  holding: { roots: readonly Piece[]; behind: readonly Piece[] };
}

const SIDES: Record<PartyKind, Person['side']> = { internal: 'us', sponsor: 'us', client: 'client', vendor: 'vendor', partner: 'vendor' };

export function peopleOf(data: Pick<CommitmentsData, 'people' | 'myPersonId'>): Map<string, PagePerson> {
  return new Map(
    data.people.map((p) => [
      p.id,
      { id: p.id, name: p.name, initials: initialsOf(p.name), side: p.id === data.myPersonId ? 'you' : SIDES[p.partyKind], role: p.roleTitle, party: p.partyName, partyId: p.partyId, ours: p.partyKind === 'internal', account: p.hasAccount },
    ]),
  );
}

interface Reader {
  /** Runs the project, so reads every owner's word. */
  manages: boolean;
  /** Told why a piece is at risk by its dates alone. */
  dated: boolean;
}

export function piecesOf(data: CommitmentsData, tasks: readonly PlanTask[], { manages, dated }: Reader): Pieces {
  const people = peopleOf(data);
  const task = new Map(tasks.map((t) => [t.id, t]));
  const partyName = new Map(data.parties.map((p) => [p.id, p.name]));
  const owedTo = new Map([...tasks.map((t) => [t.id, t.owedToPartyId] as const), ...data.commitments.map((c) => [c.taskId, c.owedToPartyId] as const)]);
  const waitsWith = (id: string, d: Delivered | null | undefined) => (d ? { ...d, party: partyName.get(owedTo.get(id) ?? '') ?? null } : null);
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
      downstream: c.downstream,
      before: c.waitsOn,
      after: c.waitedOnBy,
      owedTo: c.owedToPartyId,
      word:
        !said || c.kept
          ? null
          : { owner: people.get(said.personId)?.name ?? '', confidence: said.confidence!, on: said.checkedOn!, note: said.note, expected: said.expectedOn, stale: said.stale || c.overdue, toldTo: said.recordedBy },
    };
  });
  const byId = new Map(all.map((c) => [c.id, c]));
  const pick = (list: readonly { taskId: string }[]) => list.map((c) => byId.get(c.taskId)!);
  const { roots, behind } = holdingUp(data.commitments);
  const cast = [...new Set([...data.commitments].sort((a, b) => a.row - b.row).flatMap((c) => c.owners.map((o) => o.personId)))].filter((id) => people.has(id));
  return {
    today: data.today,
    me: data.myPersonId,
    manages,
    people,
    cast: [...cast.filter((id) => id === data.myPersonId), ...cast.filter((id) => id !== data.myPersonId)],
    wayOf: (personId) => inTheWayOf(data.commitments, personId),
    promises: (personId) => {
      const { now, later } = promisesOf(data.commitments, personId, data.today);
      return { now: pick(now), later: pick(later) };
    },
    holding: { roots: pick(roots), behind: pick(behind) },
    parties: data.parties
      .filter((p) => p.kind !== 'internal')
      .map((p) => {
        const they = all.filter((c) => c.owners.some((o) => o.partyId === p.id));
        return { id: p.id, name: p.name, they: they.sort(byDue), we: [...all.filter((c) => c.owedTo === p.id && !they.includes(c)), ...tasks.filter((t) => t.owedToPartyId === p.id && !t.summary && !byId.has(t.id)).map((t) => unowned(t, data.today, waitsWith(t.id, t.delivered)))].sort(byDue) };
      })
      .filter((p) => p.they.length + p.we.length > 0),
    all,
    byId,
  };
}

const byDue = (a: Piece, b: Piece) => a.due.localeCompare(b.due) || a.row - b.row;

/** Something owed that nobody has yet: it is owed all the same. */
function unowned(t: PlanTask, today: Day, delivered: DeliveredHere | null): Piece {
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
    downstream: 0,
    before: [],
    after: [],
    owedTo: t.owedToPartyId,
    word: null,
  };
}

/** A few words of a line: what they weigh and whether they are late. */
export interface Bit {
  words: string;
  tone?: 'ink' | 'mute' | 'late';
  strong?: boolean;
}

/** "19 wait behind it", the number standing out. */
export function counted(words: string): Bit[] {
  const [, before = '', number, after = ''] = /^(\D*)(\d+)(.*)$/.exec(words) ?? [];
  return number ? [{ words: before }, { words: number, strong: true }, { words: after }].filter((bit) => bit.words) : [{ words }];
}

/** When a piece is due and where it lands, for the eye that reads them together. A date nobody can work out yet is left out. */
function dates(w: CommitmentPageWords, c: Piece): string | null {
  if (c.owesNoDay) return null;
  const due = w.due(c.due, c.otherDue);
  return c.lands && c.lands !== c.due ? fill(w.dueAndLands, { due, lands: w.day(c.lands) }) : fill(w.dueLine, { due });
}

/** Words that follow others elsewhere, where they open the line. */
const startOf = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

const REASONS = { will_miss: 'miss', at_risk: 'risk', stuck_today: 'stuck', behind: 'behind' } as const;

/** Why a piece that isn't late needs a look: what it waits for, that it should have begun, what its owner said, or where the plan has it end. */
function why(w: CommitmentPageWords, c: Piece): Bit[] {
  const past: Bit[] = c.plannedAfter > 0 ? [{ words: w.planned(c.plannedAfter), tone: 'mute' }] : [];
  if (c.group === 'behind') return [{ words: fill(w.waitsOnAlone, { what: w.awaited(c.waitsFor.slice(0, 2)) }) }, ...past];
  if (c.should) return [{ words: fill(w.started, { date: w.day(c.start) }) }, ...past];
  const reason = c.reason && c.reason in REASONS ? w.late[REASONS[c.reason as keyof typeof REASONS]] : null;
  return reason ? [{ words: reason }, ...past] : past.map((bit) => ({ words: startOf(bit.words) }));
}

/** Between two parts of a line, as the language has it. */
export const comma = (w: CommitmentPageWords) => w.after.slice(0, 1) + ' ';

interface Standing {
  /** Beside others in a drawing, where what they rest on is said once under them. */
  brief?: boolean;
  /** The basis is said right here. */
  ownLine?: boolean;
  /** What it waits for is drawn beside it, so its dates are said and not that. */
  tied?: boolean;
}

/** How a piece stands, in a line of words: how late it is and what it waits for; why it needs a look; or its date and where it lands. */
export function standing(w: CommitmentPageWords, c: Piece, { brief = false, ownLine = false, tied = false }: Standing = {}): Bit[] {
  const mute = (words: string): Bit => ({ words, tone: 'mute' });
  if (c.group === 'kept') return [mute(c.doneOn ? fill(w.kept, { date: w.day(c.doneOn) }) : w.keptAlone)];
  if (c.delivered) return [{ words: w.delivered(c.delivered) }];
  if (c.state === 'late') {
    const late: Bit = { words: w.lateBy(c.lateBy), tone: 'late', strong: true };
    return c.group === 'behind' && c.waitsFor.length > 0 ? [late, mute(comma(w) + fill(w.waitsOn, { what: w.awaited(c.waitsFor.slice(0, brief ? 1 : 2)) }))] : [late];
  }
  if (c.state === 'risk' && !(tied && c.group === 'behind')) {
    const [first, ...rest] = why(w, c);
    if (first) return [first, ...(brief ? [] : rest.map((bit) => ({ ...bit, words: comma(w) + bit.words })))];
  }
  const said = dates(w, c);
  if (!said) return [mute(c.underway ? w.underway : w.canStart)];
  if (brief || !c.lands || c.lands === c.due) return [mute(said)];
  const [due, lands] = splitLands(w, c);
  return [mute(due), { words: lands }, ...(ownLine ? [mute(`\n${w.ifPlan}`)] : [])];
}

/** The two halves of "Due 31 Aug, lands 26 Sep": the day it lands stands out. */
function splitLands(w: CommitmentPageWords, c: Piece): [string, string] {
  const whole = w.dueAndLands;
  const at = whole.indexOf('{due}') + '{due}'.length;
  // The comma belongs to the first half.
  const cut = whole.slice(at).search(/\s/) + at + 1;
  const params = { due: w.due(c.due, c.otherDue), lands: w.day(c.lands!) };
  return [fill(whole.slice(0, cut), params), fill(whole.slice(cut), params)];
}

/** What the list's own column of state says under the word: the same reasons, and for the rest whether it can start. */
export function listState(w: CommitmentPageWords, c: Piece): { first: Bit; under: string | null } {
  const mute = (words: string): Bit => ({ words, tone: 'mute' });
  if (c.group === 'kept' || c.delivered) return { first: standing(w, c)[0]!, under: null };
  if (c.state === 'late') return { first: { words: w.lateBy(c.lateBy), tone: 'late', strong: true }, under: c.group === 'behind' && c.waitsFor.length > 0 ? fill(w.waitsOn, { what: w.awaited(c.waitsFor.slice(0, 1)) }) : null };
  if (c.state === 'risk') {
    const [first, second] = why(w, c);
    // Where its owner's word is the reason, what they wrote with it says the most.
    const theirs = c.reason === 'at_risk' || c.reason === 'will_miss' ? c.word?.note : null;
    if (first) return { first, under: second?.words ?? (theirs ? w.quoted(theirs) : null) };
  }
  if (c.underway) return { first: { words: w.underway }, under: null };
  const [first] = c.waitsFor;
  if (first) return { first: mute(first.delivered ? fill(w.waitsOnAlone, { what: w.awaited([first]) }) : fill(w.afterAlone, { name: w.awaited([first]) })), under: null };
  return { first: { words: w.canStart }, under: null };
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
