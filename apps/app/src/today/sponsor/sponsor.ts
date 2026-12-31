import type { Matter } from '@almodeer/domain';
import { headlines, type HeadlineAt, type HeadlineSaid, type Locale, type SponsorDayWords } from '@almodeer/i18n';
import type { ContractDay } from '../../drawings/chain/contract';
import type { Landings, Milestone } from '../../drawings/slip/contract';
import type { SponsorHome } from '../../status/data';
import { whyLines } from '../../status/words';

export type DecideMatter = Extract<Matter, { kind: 'decide' }>;
export type ValueMatter = Extract<Matter, { kind: 'value' }>;

/** A value due that didn't come among the matters: an archived project has none, and a manager's own aren't the sponsor's. It has nothing that could be put off. */
export const valueDue = (value: ValueMatter['value']): ValueMatter => ({ kind: 'value', key: `value:${value.benefitId}`, parts: [], state: 'open', on: value.since, value });

/** Questions asked one at a time: which one that is, which others wait, and what was answered on this visit. */
export interface InTurn<T> {
  /** The one that is asked about, or the last that was answered. */
  one: T;
  waits: boolean;
  others: T[];
  told: T[];
}

export function inTurn<T extends { key: string }>(of: readonly T[], answered: (key: string) => boolean, picked: string | null): InTurn<T> | null {
  const waiting = of.filter((q) => !answered(q.key));
  const told = of.filter((q) => answered(q.key));
  const current = waiting.find((q) => q.key === picked) ?? waiting[0];
  const one = current ?? told.at(-1);
  return one ? { one, waits: current !== undefined, others: waiting.filter((q) => q !== current), told } : null;
}

/** What the page knows of how the project stands. The sponsor's own read holds all of it; whoever only follows the project reads the status. */
export interface Stood extends Pick<SponsorHome, 'status' | 'milestones'> {
  /** The day it went live, for someone who isn't given the milestones. */
  liveOn?: string | null;
}

/** The same from the status alone, for someone who isn't given the milestones. */
export const stoodOf = (status: SponsorHome['status'], liveOn: string | null = null): Stood => ({ status, milestones: [], liveOn });

/** How the status is said large. Without one yet, a project whose plan isn't in has only begun; where no work leads to go-live, there is none to say. */
export function statusSaid({ status, milestones, liveOn }: Stood, start: string | null): { kind: 'began' | 'live' | 'track'; on: string } | { kind: 'none' } | { kind: 'trouble'; status: 'risk' | 'off'; on: string } {
  if (!status.shown) return start && status.noStatus === 'no_schedule' ? { kind: 'began', on: start } : { kind: 'none' };
  if (status.shown === 'finished') return { kind: 'live', on: status.forecast?.done?.on ?? milestones.find((m) => m.key)?.doneOn ?? liveOn ?? status.since };
  if (status.shown !== 'on_track') return { kind: 'trouble', status: status.shown === 'at_risk' ? 'risk' : 'off', on: status.since };
  return { kind: 'track', on: status.since };
}

/** The same in the words of a page's large line. */
export function standsSaid(at: HeadlineAt, home: Stood, start: string | null): HeadlineSaid {
  const said = statusSaid(home, start);
  switch (said.kind) {
    case 'began':
      return headlines.sponsor.began(at, said);
    case 'live':
      return headlines.project.live(at, said);
    case 'track':
      return headlines.project.track(at, said);
    case 'trouble':
      return headlines.project.status(at, said);
    case 'none':
      return headlines.project.none(at);
  }
}

/** Why it stands so, a line for each cause, or why there is no status yet. A date of the contract that was missed is said shortly, with where the contract sets it. */
export function reasonsOf(locale: Locale, status: SponsorHome['status'], say: Pick<SponsorDayWords, 'missed'>): { key: string; text: string; source?: string | null }[] {
  if (status.noStatus) return whyLines(locale, status);
  return status.reasons.flatMap((reason) =>
    reason.key === 'contract_date_missed' && reason.items.every((item) => item.due && !item.other)
      ? reason.items.map(({ name, due, source }) => ({ key: `${reason.key}:${name}`, text: say.missed(name, due!), source }))
      : whyLines(locale, { ...status, reasons: [reason] }),
  );
}

const due = (m: SponsorHome['milestones'][number]) => ({ on: m.due!, ...(m.other ? { or: m.other.date } : {}) });

/** Each date of the contract but go-live, soonest first, with where it lands, or that no work leads to it yet. One that rests on the pace alone says so, since the others rest on the plan. */
export function otherDates(milestones: SponsorHome['milestones'], paceWords: string, noWork: string): ContractDay[] {
  return milestones
    .filter((m) => !m.key && m.due)
    .sort((a, b) => a.due!.localeCompare(b.due!) || a.name.localeCompare(b.name))
    .map((m) => ({ id: m.id, name: m.name, due: due(m), lands: m.restToPlan ?? m.atPace, met: m.done, metOn: m.doneOn, delivered: m.delivered ?? null, note: m.unlinked ? noWork : !m.done && !m.delivered && !m.restToPlan && m.atPace ? paceWords : null }));
}

/** The dates that stand on the page: the next ones that aren't met, and beside them the last that were while there is room. */
export function nextDates(dates: readonly ContractDay[], room: number): ContractDay[] {
  const open = dates.filter((d) => !d.met).slice(0, room);
  const met = dates.filter((d) => d.met);
  return [...met.slice(met.length - Math.min(met.length, room - open.length)), ...open];
}

/** Every milestone as the list of dates takes them: what was met without a date in the contract stands by the day it was met, and go-live is the last. */
export function everyDate(milestones: SponsorHome['milestones']): { milestones: Milestone[]; lands: Landings } | null {
  const dated = milestones.filter((m) => m.due ?? m.doneOn).sort((a, b) => Number(a.key) - Number(b.key) || (a.due ?? a.doneOn)!.localeCompare((b.due ?? b.doneOn)!));
  if (!dated.length) return null;
  return {
    milestones: dated.map((m) => ({ id: m.id, name: m.name, due: { ...due(m), on: (m.due ?? m.doneOn)! }, metOn: m.done ? (m.doneOn ?? m.due) : null, delivered: m.delivered ?? null })),
    lands: Object.fromEntries(dated.map((m) => [m.id, { plan: m.restToPlan, pace: m.atPace, ...(m.unlinked ? { unlinked: m.unlinked } : {}) }])),
  };
}
