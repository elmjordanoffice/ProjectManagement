import { addCalendarDays, calendarDaysBetween, type Matter } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { ownDay } from '@almodeer/i18n';
import type { Due } from '../../kit';
import { dueDay } from '../due';
import type { CalmDate } from '../hand/horizon';
import type { OwnPiece } from '../mine/mine';

/** Both sides, as a client's or a vendor's representative may read them. The server leaves out whose our work is, how late it is and when it is expected. */
export type Between = AppRouterOutputs['commitments']['between'];
type Dated<T> = T & { due: string };
export type Owe = Dated<Between['youOwe'][number]>;
export type Owed = Dated<Between['youAreOwed'][number]>;
/** Both sides' pieces that have a day, and those that have none the reader is told of. */
export interface Sides {
  youOwe: Owe[];
  youAreOwed: Owed[];
  undated: { taskId: string; name: string; mine: boolean; kept: boolean }[];
}
export type AnswerMatter = Extract<Matter, { kind: 'answer' }>;
export type Terms = Between['terms'];

const hasDay = <T extends { due: string | null }>(p: T): p is Dated<T> => p.due !== null;

export function sidesOf({ youOwe, youAreOwed }: Pick<Between, 'youOwe' | 'youAreOwed'>): Sides {
  const undated = (all: readonly { taskId: string; name: string; due: string | null; kept: boolean }[], mine: boolean) => all.filter((p) => !hasDay(p)).map(({ taskId, name, kept }) => ({ taskId, name, mine, kept }));
  return { youOwe: youOwe.filter(hasDay), youAreOwed: youAreOwed.filter(hasDay), undated: [...undated(youOwe, true), ...undated(youAreOwed, false)] };
}

/** How high what is said of the thing in hand is on their phone: a name in one line, and what is due under it. */
export const SAID = 188;

/** How near the date of something that waits for our side has to be to lead the page. */
const SOON = 14;

const byDay = (a: { due: string; name: string }, b: { due: string; name: string }) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name);
export const openOf = <T extends { kept: boolean; due: string; name: string }>(all: readonly T[]): T[] => all.filter((p) => !p.kept).sort(byDay);

type Finish = Pick<AppRouterOutputs['status']['finishes'][number], 'contract' | 'live'>;
/** The day the project went live, for the piece of ours that it is, which whoever reads it knows from the project's own line: its contract's date beside "done" would say that it came then. */
export const wentLiveOn = ({ due, otherDue, kept, doneOn }: Pick<Owed, 'due' | 'otherDue' | 'kept' | 'doneOn'>, finish: Finish | undefined): string | null =>
  kept && finish?.live?.done && finish.live.on === doneOn && finish.contract !== null && (due === finish.contract || otherDue === finish.contract) ? doneOn : null;

/** The next of a piece's dates: its second once the first has passed. */
export const dayOf = (piece: { due: string; otherDue: string | null }, today: string): string => (piece.due < today && piece.otherDue !== null && piece.otherDue >= today ? piece.otherDue : piece.due);
/** The days it is said to be due on, one of two alone once the other has passed. */
export const dueFrom = (piece: Owe | Owed, today: string): Due => (dayOf(piece, today) === piece.due ? dueDay(piece) : { on: piece.otherDue! });
/** Whether the contract itself is among the documents shared with them. */
export const hasContract = (papers: readonly { kind: string; access: string }[]): boolean => papers.some((d) => d.kind === 'contract' && d.access === 'content');
/** Whether the reader can read that a day of theirs is the contract's: they have the contract itself, or the clause that gives this day. */
export const namedIn = (piece: Pick<Owe, 'agreed' | 'off'>, reads: boolean): boolean => !piece.agreed && (reads || !!piece.off);

/** What can still be done or waited for. A piece that was delivered is open until it is accepted, and has no day left to come. */
const toCome = <T extends { kept: boolean; due: string; name: string; delivered?: unknown }>(all: readonly T[]): T[] => openOf(all).filter((p) => !p.delivered);

/** What the page is about once nothing waits for the reader: the first of these that is true. */
export type PartyLead =
  /** What they owe next is due, and can't start before something of ours reaches them. */
  | { kind: 'ours'; next: Owe }
  | { kind: 'first'; next: Owe }
  | { kind: 'next'; next: Owe }
  | { kind: 'done' }
  /** Nothing is owed by them; `rest` where something still is, and they have put it off or said when. */
  | { kind: 'clear' | 'rest' };

export function partyLead({ youOwe, youAreOwed, undated }: Sides, today: string): PartyLead {
  const open = toCome(youOwe);
  const mine = undated.filter((p) => p.mine);
  const quiet = open.some((p) => p.overdue) || openOf(youAreOwed).some((p) => p.delivered) ? 'rest' : 'clear';
  if (!open.length) return { kind: youOwe.length + mine.length && !openOf(youOwe).length && mine.every((p) => p.kept) ? 'done' : quiet };
  // A day that has gone by without being late waits for somebody else, and only what waits for our side is said to.
  const next = open.find((p) => p.needs > 0 || dayOf(p, today) >= today);
  if (!next) return { kind: quiet };
  if (next.needs > 0 && next.due <= addCalendarDays(today, SOON)) return { kind: 'ours', next };
  // A late piece they put off came before it, as one they have done did.
  return { kind: youOwe.some((p) => p.kept || p.overdue) ? 'next' : 'first', next };
}

/** The next day of the two sides: their own next piece where there is one, and otherwise ours. */
export const nextDay = ({ youAreOwed }: Pick<Sides, 'youAreOwed'>, own: Owe | null, today: string): { piece: Owe | Owed; mine: boolean } | null => {
  if (own) return { piece: own, mine: true };
  const ours = toCome(youAreOwed).find((p) => dayOf(p, today) >= today);
  return ours ? { piece: ours, mine: false } : null;
};

/** Every day of both sides as a mark on the project's line, up to go-live. */
export const marksOf = ({ youOwe, youAreOwed }: Pick<Sides, 'youOwe' | 'youAreOwed'>, goLive: string | null): CalmDate[] =>
  [...youOwe, ...youAreOwed].filter((p) => goLive === null || p.due <= goLive).map((p) => ({ id: p.taskId, on: ownDay(dueDay(p)), or: p.otherDue, name: p.name, done: p.kept }));

/** A piece as the question about it takes it. A guest's work is always a task. */
export const ownPiece = (p: Owe): OwnPiece => ({ ...p, milestone: false });

/** What comes after their part: what waits for their side waits for this piece while nothing else of theirs comes before it. */
export const afterOf = ({ youOwe, youAreOwed }: Pick<Sides, 'youOwe' | 'youAreOwed'>, next: Owe): Owed | null =>
  toCome(youAreOwed).find((p) => p.needsYou && p.due >= next.due && !toCome(youOwe).some((mine) => mine !== next && mine.due <= p.due)) ?? null;

/** Whether all that is owed between them is the one piece a tile of the page is about (`shown`), so that a line of time would only say it again. A late piece, or one with two days, says more there. */
export const onlyOwes = ({ youOwe, youAreOwed, undated }: Sides, shown: Owe | null): boolean =>
  shown !== null && youOwe.length === 1 && youOwe[0]!.taskId === shown.taskId && !youAreOwed.length && !undated.length && !shown.overdue && shown.otherDue === null;

/** How far the last day of a review is: under nought once it has passed. */
export const daysLeft = (today: string, due: string): number => calendarDaysBetween(today, due);

export type Person = AppRouterOutputs['projects']['people']['parties'][number]['people'][number];

/** Whoever runs the project, where they read the app. */
export const managerOf = (parties: Parameters<typeof whoToAsk>[0]): Person | null => whoToAsk(parties).find((p) => p.projectRole === 'manager') ?? null;

const PARTS = ['manager', 'co_manager', 'team'] as const;
const FEW = 3;

/** Who a guest can ask on our side: whoever runs the project first, then who works on it, and only people who read the app. */
export function whoToAsk(parties: AppRouterOutputs['projects']['people']['parties']): Person[] {
  const part = (p: Person) => PARTS.indexOf(p.projectRole as (typeof PARTS)[number]);
  return parties
    .filter((party) => party.kind === 'internal')
    .flatMap((party) => party.people)
    .filter((p) => p.hasAccount && part(p) >= 0)
    .sort((a, b) => part(a) - part(b) || a.name.localeCompare(b.name))
    .slice(0, FEW);
}
