/**
 * What People works out from what the server returned (docs/spaces-and-registers.md sections 3.3 and 6.1;
 * docs/ui/pages/roles.md section 9): who stands where, what is said of a person's weeks, and who answers for what. Nothing
 * here ranks anyone: people stand by the part they have in the project, and the work by the contract's own order.
 */
import { calendarDaysBetween, RACI, type PartyKind, type ProjectRole, type RaciLetter } from '@almodeer/domain';
import { daysOver, type LoadWeek } from '@almodeer/charts';
import type { AppRouterInputs, AppRouterOutputs } from '@almodeer/server/router';
import { headlines, type HeadlineAt, type HeadlineSaid } from '@almodeer/i18n';
import type { PlanTask } from '../plan/data';
import type { DeliverablesData, DismissedGap, Letter, OpenGap } from '../registers/data';
import { uncounted, weeksOf, type Workload } from '../tasks/weeks';

export type Party = AppRouterOutputs['projects']['people']['parties'][number];
export type Member = Party['people'][number];
export type Invitation = AppRouterOutputs['invitations']['list'][number];
export type Expired = AppRouterOutputs['invitations']['expired'][number];

/** The parts that run the project come first, whoever holds them. */
const PLACE: Record<ProjectRole, number> = { manager: 0, co_manager: 1, sponsor: 2, team: 3, client_rep: 3, vendor_rep: 3, observer: 5 };
/** Somebody the project names who has no part in it here yet. */
const NAMED = 4;
/** Somebody who was removed from it, whose work still carries their name. */
const GONE = 6;

/** Who is on the project of those a party names: whoever was removed is named with their work, and isn't counted. */
export const stillOn = <P extends { onProject: boolean }>(party: { people: readonly P[] }): P[] => party.people.filter((p) => p.onProject);

/** The people of a party: who runs the project, then whoever has a part in it, then the rest, as the server names them, and last whoever was removed. Never by how much work they have. */
export const inOrder = (people: readonly Member[]): Member[] => people.map((p, i) => ({ p, i, at: !p.onProject ? GONE : p.projectRole ? PLACE[p.projectRole] : NAMED })).sort((a, b) => a.at - b.at || a.i - b.i).map(({ p }) => p);

/** Who speaks for a party: whoever signs in for it, else the first it names, of those on the project. */
export const speaksFor = (party: Party): Member | null => stillOn(party).find((p) => p.projectRole === 'client_rep' || p.projectRole === 'vendor_rep') ?? stillOn(party)[0] ?? null;

/** A name as it is compared with another: its case, marks, spaces and the forms of alef aside. */
const nameOf = (name: string) =>
  name
    .normalize('NFKD')
    .replace(/[\p{M}ـ\p{P}]/gu, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
/** Somebody on the project who has this name already, and where they come from. */
export function namesakeOf(name: string, parties: readonly Party[]): { name: string; from: string } | null {
  const of = nameOf(name);
  if (!of) return null;
  for (const party of parties) for (const person of stillOn(party)) if (nameOf(person.name) === of) return { name: person.name, from: party.name };
  return null;
}

const sameEmail = (a: string | null, b: string) => a?.trim().toLowerCase() === b.trim().toLowerCase();
/** Somebody's open invitation: `null` where they have none, `undefined` where the invitations aren't there, so nobody knows whether they have one. */
export const invitationOf = (person: Pick<Member, 'email'>, open: readonly Invitation[] | null): Invitation | null | undefined => (open ? (open.find((i) => sameEmail(person.email, i.email)) ?? null) : undefined);
/** Somebody's invitation that ran out unused, where no other is open. */
export const expiredOf = (person: Pick<Member, 'email' | 'hasAccount'>, expired: readonly Expired[], open: readonly Invitation[] | null): Expired | null =>
  person.hasAccount || invitationOf(person, open) !== null ? null : (expired.find((i) => sameEmail(person.email, i.email)) ?? null);
/** The invitations of those the project doesn't name yet. */
export const strangers = <I extends { email: string }>(open: readonly I[], parties: readonly Party[]): I[] => open.filter((i) => !parties.some((p) => p.people.some((x) => sameEmail(x.email, i.email))));

/** What the weeks ahead say in words: in how many there is more than days for, and the most there is in one. */
export interface Over {
  weeks: number;
  /** The days a week has, where every week has the same. */
  days: number | null;
  most: number;
  /** The first day of the first week with the most. */
  on: string;
}

const same = (days: readonly number[]): number | null => (days.length && days.every((d) => d === days[0]) ? days[0]! : null);
/** The days a week has, where all of these have the same: a week with a day off has its own. */
export const daysIn = (weeks: readonly { workdays: number }[]): number | null => same(weeks.map((w) => w.workdays));

export function overOf(weeks: readonly LoadWeek[], starts: readonly string[]): Over | null {
  const over = weeks.map((week, i) => ({ week, i })).filter(({ week }) => daysOver(week) > 0);
  if (!over.length) return null;
  const most = over.reduce((a, b) => (b.week.days > a.week.days ? b : a));
  return { weeks: over.length, days: same(over.map(({ week }) => week.line)), most: most.week.days, on: starts[most.i]! };
}

/** Late work of theirs that no week counts, the latest first, with how late it is where it was owed on a day. */
export function leftOut(tasks: readonly PlanTask[], personId: string, today: string): { id: string; name: string; late: number | null }[] {
  return uncounted(tasks, personId, today)
    .map((t) => ({ id: t.id, name: t.name, late: t.due && t.due < today ? calendarDaysBetween(t.due, today) : null }))
    .sort((a, b) => (b.late ?? 0) - (a.late ?? 0));
}

type Subject = AppRouterInputs['matrix']['setLetter']['subject'];
type Named = Letter['person'];

/** One piece of work, and who does what in it. */
export interface Duty {
  /** As the server names it. */
  key: string;
  kind: 'deliverable' | 'task' | 'activity';
  name: string;
  /** What a letter is given to, for whoever may give one. */
  subject: Subject | null;
  taskId: string | null;
  parts: Record<RaciLetter, Named[]>;
  /** Whether one person answers for it, counted over those still on the project. `unneeded`: somebody said that nobody has to. */
  stands: 'one' | 'none' | 'several' | 'unneeded';
  /** The server's own name for the missing answer, open or said to be unneeded. It isn't the name of the work. */
  gap: string | null;
}

interface Read {
  /** The contract's deliverables in its own order; null for someone who reads the letters without the contract. */
  deliverables: DeliverablesData['deliverables'] | null;
  letters: readonly Letter[];
  onProject: ReadonlySet<string>;
  gaps: { open: readonly OpenGap[]; dismissed: readonly DismissedGap[] } | null;
}

const KINDS = ['deliverable', 'task', 'activity'] as const;

/** Every deliverable, with letters or without, in the contract's order; then the tasks and the activities that have a letter. */
export function dutiesOf({ deliverables, letters, onProject, gaps }: Read): Duty[] {
  type Start = Pick<Duty, 'key' | 'kind' | 'name' | 'subject' | 'taskId'>;
  const rows = new Map<string, { start: Start; letters: Letter[] }>();
  for (const d of deliverables ?? []) rows.set(`deliverable:${d.key}`, { start: { key: `deliverable:${d.key}`, kind: 'deliverable', name: d.label, subject: { kind: 'deliverable', factId: d.factId }, taskId: d.taskId }, letters: [] });
  for (const l of letters) {
    const kept = rows.get(l.subjectKey);
    if (kept) kept.letters.push(l);
    else {
      const subject: Subject | null = l.subjectKind === 'task' && l.taskId ? { kind: 'task', taskId: l.taskId } : l.subjectKind === 'activity' ? { kind: 'activity', activity: l.subject } : null;
      rows.set(l.subjectKey, { start: { key: l.subjectKey, kind: l.subjectKind, name: l.subject, subject, taskId: l.taskId }, letters: [l] });
    }
  }
  const about = <G extends OpenGap | DismissedGap>(list: readonly G[] | undefined, key: string) => list?.find((g) => g.check === 'no_accountable' && g.target.kind === 'row' && g.target.subjectKey === key) ?? null;
  return [...rows.values()]
    .map(({ start, letters: held }): Duty => {
      const parts = Object.fromEntries(RACI.map((l) => [l, held.filter((x) => x.letter === l).map((x) => x.person)])) as Duty['parts'];
      const answer = new Set(parts.A.filter((p) => onProject.has(p.id)).map((p) => p.id)).size;
      const unneeded = about(gaps?.dismissed, start.key);
      const gap = (about(gaps?.open, start.key) ?? unneeded)?.key ?? null;
      return { ...start, parts, gap, stands: answer === 1 ? 'one' : answer ? 'several' : unneeded ? 'unneeded' : 'none' };
    })
    .sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || (a.kind === 'deliverable' ? 0 : a.name.localeCompare(b.name)));
}

/** What the page says of the work: whoever reads no contract is told of the letters they can see, never that there is no more. */
export function dutiesHeadline(at: HeadlineAt, duties: readonly Duty[], readsContract: boolean): HeadlineSaid {
  const say = headlines.duties;
  const work = duties.filter((d) => d.kind === 'deliverable');
  const count = (stands: Duty['stands']) => work.filter((d) => d.stands === stands).length;
  if (!readsContract) {
    const named = count('one') + count('several');
    return named ? say.named(at, { n: named }) : say.unnamed(at);
  }
  if (!work.length) return say.none(at);
  if (count('none')) return say.lack(at, { n: count('none') });
  if (count('several')) return say.several(at, { n: count('several') });
  return count('unneeded') ? say.settled(at) : say.clear(at);
}

/** Everyone on the project, and how many parties they stand for. */
export const crewOf = (parties: readonly Party[]): { people: number; parties: number } => ({ people: parties.reduce((n, p) => n + stillOn(p).length, 0), parties: parties.filter((p) => stillOn(p).length).length });

/** What waits for whoever keeps the page: who can't sign in yet, else who has more planned than their weeks hold. For everybody else, who is on it. */
export function teamHeadline(at: HeadlineAt, parties: readonly Party[], waits: { shut: number; over: number } = { shut: 0, over: 0 }): HeadlineSaid {
  const crew = crewOf(parties);
  if (crew.people < 2) return headlines.team.alone(at);
  return waits.shut ? headlines.team.shut(at, { n: waits.shut }) : waits.over ? headlines.team.over(at, { n: waits.over }) : headlines.team.who(at, crew);
}

/** Whose weeks hold more work than days, in the order the page names them: never by how much. */
export function tooMuch(parties: readonly Party[], load: Pick<Workload, 'people' | 'weeks'> | null): { person: Member; over: Over }[] {
  const starts = load?.weeks.map((w) => w.start) ?? [];
  const of = new Map(load?.people.map((p) => [p.personId, p]));
  return parties
    .filter((p) => p.kind === 'internal')
    .flatMap((p) => inOrder(stillOn(p)))
    .flatMap((person) => {
      const has = of.get(person.id);
      const over = has ? overOf(weeksOf(has), starts) : null;
      return over ? [{ person, over }] : [];
    });
}

/** How many of those with too much planned stand at the head; the rest say it on their own rows. */
const MOST = 3;

/** What the page's head waits for: who can't sign in yet, said to whoever can bring them in, and who has too much planned, to the managers. */
export const headWaits = ({ invites, parties, weeks }: { invites: boolean; parties: readonly Party[]; weeks: Pick<Workload, 'people' | 'weeks'> | null }) => ({
  shut: invites ? parties.flatMap(stillOn).filter((person) => !person.hasAccount) : [],
  over: tooMuch(parties, weeks).slice(0, MOST),
});

/** The people's letters on one piece of work as somebody left them, against how they stood: only what differs is sent, and a part that is taken away goes first, so that two people never answer for it on the way. */
export function changesOf(before: Record<RaciLetter, readonly { id: string }[]>, after: Record<RaciLetter, readonly string[]>): { personId: string; letter: RaciLetter | null; was: RaciLetter | null }[] {
  const was = new Map(RACI.flatMap((l) => before[l].map((p) => [p.id, l] as const)));
  const is = new Map(RACI.flatMap((l) => after[l].map((id) => [id, l] as const)));
  return [...new Set([...was.keys(), ...is.keys()])].map((personId) => ({ personId, letter: is.get(personId) ?? null, was: was.get(personId) ?? null })).filter((c) => c.letter !== c.was).sort((a, b) => Number(!!a.letter) - Number(!!b.letter));
}

/** Gives somebody a part, and takes them out of the one they had. Only one person answers for a piece of work. */
export function withPart(parts: Record<RaciLetter, readonly string[]>, letter: RaciLetter, people: readonly string[]): Record<RaciLetter, string[]> {
  return Object.fromEntries(RACI.map((l) => [l, l === letter ? [...people] : parts[l].filter((id) => !people.includes(id))])) as Record<RaciLetter, string[]>;
}

/** Who holds which part of a piece of work, by their ids. */
export type PartIds = Record<RaciLetter, readonly string[]>;

/** One letter given to somebody in the table, or taken away. Whoever answered for it before gives that up to the next. */
export function withLetter(parts: PartIds, personId: string, letter: RaciLetter | null): PartIds {
  if (letter) return withPart(parts, letter, letter === 'A' ? [personId] : [...parts[letter].filter((id) => id !== personId), personId]);
  return Object.fromEntries(RACI.map((l) => [l, parts[l].filter((id) => id !== personId)])) as Record<RaciLetter, string[]>;
}

/** Which parties somebody with this role comes from. Nobody has to say whose side a member of our own team is on. */
export function sidesFor(role: ProjectRole, parties: readonly Party[]): Party[] {
  const of = (...kinds: PartyKind[]) => parties.filter((p) => kinds.includes(p.kind));
  if (role === 'client_rep') return of('client');
  if (role === 'vendor_rep') return of('vendor', 'partner');
  return role === 'observer' ? [...parties] : [];
}
