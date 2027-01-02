import type { Matter } from '@almodeer/domain';
import { headlines, ownDay, type HeadlineAt, type HeadlineSaid, type Locale, type SponsorDayWords } from '@almodeer/i18n';
import type { ContractDay } from '../../drawings/chain/contract';
import type { Landings, Milestone } from '../../drawings/slip/contract';
import type { Due } from '../../kit';
import type { SponsorHome } from '../../status/data';
import { whyLines } from '../../status/words';
import { dueDay } from '../due';
import type { CalmDate } from '../hand/horizon';

export type DecideMatter = Extract<Matter, { kind: 'decide' }>;
export type ValueMatter = Extract<Matter, { kind: 'value' }>;

/** A value due that didn't come among the matters: an archived project has none, and a manager's own aren't the sponsor's. It has nothing that could be put off. */
export const valueDue = (value: ValueMatter['value']): ValueMatter => ({ kind: 'value', key: `value:${value.benefitId}`, parts: [], state: 'open', on: value.since, value });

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

/** Whether the status has a tile: on a project in the archive that never had one, there is nothing to say of it, and none to come. */
export const statusStands = ({ shown }: Pick<SponsorHome['status'], 'shown'>, archived: boolean): boolean => shown !== null || !archived;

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

/**
 * What stands at the head of the page where nothing waits for them: the line of time, or its place while the page is being read.
 * A project that has ended, is archived or has no date to draw has neither, and how it stands comes first.
 */
export const quietly = ({ waits, line, loaded }: { waits: number; line: boolean; loaded: boolean }): 'line' | 'comes' | null => (waits ? null : line ? 'line' : loaded ? null : 'comes');

/** Why it stands so, a line for each cause, or why there is no status yet. A date of the contract that was missed is said shortly, with where the contract sets it, unless it gave two days or a day off. */
export function reasonsOf(locale: Locale, status: SponsorHome['status'], say: Pick<SponsorDayWords, 'missed'>): { key: string; text: string; source?: string | null }[] {
  if (status.noStatus) return whyLines(locale, status);
  return status.reasons.flatMap((reason) =>
    reason.key === 'contract_date_missed' && reason.items.every((item) => item.due && !item.other && !item.off)
      ? reason.items.map(({ name, due, source }) => ({ key: `${reason.key}:${name}`, text: say.missed(name, due!), source }))
      : whyLines(locale, { ...status, reasons: [reason] }),
  );
}

/** The day the contract gives for it. */
export const dueOf = (m: SponsorHome['milestones'][number]): Due => dueDay({ due: m.due!, otherDue: m.other?.date ?? null, ...(m.off ? { off: m.off } : {}) });

/** Each date of the contract but go-live, soonest first, with where it lands, or that no work leads to it yet: at the pace so far, as the rest of the page counts. One that rests on the plan alone says so, in `planWords`. */
export function otherDates(milestones: SponsorHome['milestones'], planWords: string | null, noWork: string): ContractDay[] {
  return milestones
    .filter((m) => !m.key && m.due)
    .sort((a, b) => a.due!.localeCompare(b.due!) || a.name.localeCompare(b.name))
    .map((m) => ({ id: m.id, name: m.name, due: dueOf(m), lands: m.atPace ?? m.restToPlan, met: m.done, metOn: m.doneOn, delivered: m.delivered ?? null, note: m.unlinked ? noWork : !m.done && !m.delivered && !m.atPace && m.restToPlan ? planWords : null }));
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
    milestones: dated.map((m) => ({ id: m.id, name: m.name, due: { ...dueOf(m), on: (m.due ?? m.doneOn)! }, metOn: m.done ? (m.doneOn ?? m.due) : null, delivered: m.delivered ?? null })),
    lands: Object.fromEntries(dated.map((m) => [m.id, { plan: m.restToPlan, pace: m.atPace, ...(m.unlinked ? { unlinked: m.unlinked } : {}) }])),
  };
}

/** The next of the contract's dates, go-live among them: neither met nor delivered, and still ahead. */
export const nextOf = (milestones: SponsorHome['milestones'], today: string): SponsorHome['milestones'][number] | null =>
  milestones.filter((m) => !m.done && !m.delivered && m.due && m.due >= today).sort((a, b) => a.due!.localeCompare(b.due!) || a.name.localeCompare(b.name))[0] ?? null;

/** Every milestone as a day on the project's line. What was met without a date in the contract stands by the day it was met. */
export const calmDates = (milestones: SponsorHome['milestones']): CalmDate[] =>
  milestones.flatMap((m) => {
    const on = m.due ? ownDay(dueOf(m)) : m.doneOn;
    return on ? [{ id: m.id, on, or: m.other?.date ?? null, name: m.name, done: m.done }] : [];
  });
