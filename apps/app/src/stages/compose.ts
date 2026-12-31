/** What Stages shows, counted from what the server judged. */
import { STAGES, stageState, type ReadinessItem, type Stage } from '@almodeer/domain';
import { marks } from '@almodeer/tokens';
import type { Checks, Packs, Shown, StagesSeen } from './contract';

export type Standing = 'open' | 'ready' | 'out';
export const standingOf = ({ status }: Pick<ReadinessItem, 'status'>): Standing => (status === 'missing' ? 'open' : status === 'ready' ? 'ready' : 'out');

export const itemsOf = (checks: Checks | null, stage: Shown): readonly ReadinessItem[] => checks?.lists.find((list) => list.stage === stage)?.items ?? [];

export interface Counted {
  open: number;
  ready: number;
  /** Those that count: one that this project doesn't need is left out. */
  total: number;
}
export function countOf(items: readonly ReadinessItem[]): Counted {
  const of = (standing: Standing) => items.filter((item) => standingOf(item) === standing).length;
  const [open, ready] = [of('open'), of('ready')];
  return { open, ready, total: open + ready };
}

export interface PathStage {
  id: Shown;
  is: 'now' | 'passed' | 'ahead' | 'along';
  checks: Counted | null;
  /** The day the project moved on from it, for one that is behind it. */
  leftOn: string | null;
}
/** The path, stage by stage, and what is kept up alongside it last. That is no stage, only checks: whoever isn't given them has the stages alone. */
export function pathOf(now: Stage, checks: Checks | null): PathStage[] {
  const counted = (stage: Shown) => (checks ? countOf(itemsOf(checks, stage)) : null);
  const is = { current: 'now', done: 'passed', upcoming: 'ahead' } as const;
  const stages = STAGES.map((id): PathStage => ({ id, is: is[stageState(id, now)], checks: counted(id), leftOn: checks?.stagesLeft.find(({ stage }) => stage === id)?.on ?? null }));
  return checks ? [...stages, { id: 'monitoring', is: 'along', checks: counted('monitoring'), leftOn: null }] : stages;
}

/** A stone and the room after it, at their own size. */
const [STONE, AIR] = [marks.stone.flat[0], marks.stone.gap];
/** How a stage's stones stand in its length: as large as every stage's fit in one row, else in rows of like length. */
export function stonesIn(totals: readonly number[], width: number, scale: number): { size: number; rowsOf: (total: number) => number[] } {
  const long = (n: number, size: number) => (n * (STONE + AIR) - AIR) * size * scale;
  const most = Math.max(1, ...totals);
  const size = !width || long(most, 1.25) <= width ? 1.25 : 1;
  const across = !width || long(most, size) <= width ? most : Math.max(1, Math.floor((width / (size * scale) + AIR) / (STONE + AIR)));
  return {
    size,
    rowsOf: (total) => {
      const rows = Math.ceil(total / across);
      const each = Math.ceil(total / rows);
      return Array.from({ length: rows }, (_, i) => Math.min(each, total - i * each));
    },
  };
}

/** What to settle first: something Almodeer can see being settled, before what waits for a person's word. */
export const firstOpen = (items: readonly ReadinessItem[]): ReadinessItem | null => {
  const open = items.filter((item) => standingOf(item) === 'open');
  return open.find(({ auto }) => auto) ?? open[0] ?? null;
};

/** A stage that comes before the work: once tasks have started, the work is ahead of it. */
export const aheadOf = ({ stage }: { stage: Stage }): boolean => stage === 'initiating' || stage === 'planning';

const RANK: Record<Standing, number> = { open: 0, ready: 1, out: 2 };
/** What is open first. A list that has been looked at keeps its order, so a check that was just marked stays where it was pressed. */
export function inOrder(items: readonly ReadinessItem[], before: readonly string[]): ReadinessItem[] {
  const fresh = [...items].sort((a, b) => RANK[standingOf(a)] - RANK[standingOf(b)]);
  if (!before.length) return fresh;
  const at = (key: string) => (before.includes(key) ? before.indexOf(key) : before.length);
  return fresh.sort((a, b) => at(a.key) - at(b.key));
}

/** Where the project can be moved from a list: on to the next stage from the one it is in, or to the stage whose list is open. */
export function moveFrom(now: Stage, shown: Shown): { to: Stage; is: 'next' | 'other' } | null {
  if (shown === 'monitoring') return null;
  if (shown !== now) return { to: shown, is: 'other' };
  const next = STAGES[STAGES.indexOf(now) + 1];
  return next ? { to: next, is: 'next' } : null;
}

/** A party's latest closure pack: the server gives the newest first. */
export const latestOf = ({ packs }: Packs, party: { id: string }) => packs.find(({ partyId }) => partyId === party.id);

/** Whether a party was given a pack before its latest one. */
export const hasEarlier = (packs: Packs): boolean => packs.packs.some((pack) => packs.parties.some((party) => party.id === pack.partyId && latestOf(packs, party) !== pack));

/** Whether the pack of the one party the project is handed to says all there is to say of the check: that it waits, or what they answered. */
export function packSays(packs: StagesSeen['packs'], met: boolean): boolean {
  if (!packs || packs === 'unread' || packs.parties.length !== 1) return false;
  const state = latestOf(packs, packs.parties[0]!)?.state;
  return !met || state === 'accepted' || state === 'signed';
}
