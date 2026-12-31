/** What a lesson says, from the entry that holds it. */
import type { CostOrSaving } from '@almodeer/domain';
import { headlines, type HeadlineAt, type HeadlineSaid } from '@almodeer/i18n';
import type { Entry } from '../registers/data';

/** A field of the lesson's own, as text. */
export const written = (e: Pick<Entry, 'fields'>, key: 'whatHappened' | 'learned' | 'nextTime'): string => {
  const v = (e.fields as Record<string, unknown>)[key];
  return typeof v === 'string' ? v : '';
};

export const costOf = (e: Pick<Entry, 'fields'>): CostOrSaving | null => (e.fields as { costOrSaving?: CostOrSaving | null }).costOrSaving ?? null;

/** What the page of the lessons opens on: those that wait to be confirmed, then those kept, or that there is none; and of an archived project that none was recorded. */
export function lessonsHeadline(at: HeadlineAt, { waiting, kept }: { waiting: number; kept: number }, archived: boolean): HeadlineSaid {
  const say = headlines.knowledge;
  return waiting ? say.toConfirm(at, { n: waiting }) : kept ? say.kept(at, { n: kept }) : archived ? say.noneEver(at) : say.none(at);
}
