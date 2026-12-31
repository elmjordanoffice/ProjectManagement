/**
 * What Report's home says (docs/ui/house-style.md section 8): what the sponsor sees and since when, and what would change it.
 * The change ahead is the server's, worked out as Today's warning is (`status.warning`); here it is said in one short line.
 */
import { interpolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { firstName, isolateName } from './names';
import { conditionsSaid, noBreak, projectStatusWord, type ProjectStatusWord, type ReasonContext, type ReasonForWords } from './reportingWords';
import { slipDay, type SlipReader } from './slipWords';

export const reportHomeWords = (locale: Locale): typeof en.reportHome => (locale === 'ar' ? ar : en).reportHome;

export interface ChangeAhead {
  worse: { on: string; status: ProjectStatusWord; reasons: readonly ReasonForWords[] } | null;
  better: { on: string; status: ProjectStatusWord } | null;
}

/** What is coming: "Off track from 24 March, unless the likely finish comes back to 31 August or earlier." Null while nothing is. */
export function aheadSaid(at: SlipReader, change: ChangeAhead | null, context: ReasonContext): string | null {
  const { sees: w } = reportHomeWords(at.locale);
  const day = (date: string) => slipDay(at, date);
  const said = ({ on, status }: { on: string; status: ProjectStatusWord }) => ({ date: day(on), status: projectStatusWord(at.locale, status) });
  if (change?.worse) return interpolate(w.worse, { ...said(change.worse), conditions: conditionsSaid(at.locale, change.worse.reasons, context, day) });
  return change?.better ? interpolate(w.better, said(change.better)) : null;
}

/** The managers' line under what the sponsor sees: "Omar Saleh has seen this since 8 March." `names`: the page's own line leaves the status out. */
export function seenSaid(at: SlipReader, of: { sponsor: string; status: ProjectStatusWord; since: string }, { names }: { names: boolean }): string {
  const { sees: w } = reportHomeWords(at.locale);
  return interpolate(names ? w.as : w.since, { name: isolateName(at.locale, of.sponsor), status: projectStatusWord(at.locale, of.status), date: slipDay(at, of.since) });
}

/**
 * That nobody sees a status yet, and what comes after it: `why`, where no work leads to go-live or something builds up against it, or before there is
 * a plan, where the line of time is drawn already, what still joins it.
 */
export function noStatusSaid(locale: Locale, sponsor: string | null, { drawn = false, why = null }: { drawn?: boolean; why?: string | null } = {}): string {
  const { sees: w } = reportHomeWords(locale);
  const none = sponsor ? interpolate(w.none, { name: isolateName(locale, sponsor) }) : w.noneAlone;
  const more = why ?? (drawn ? w.joins : null);
  return more ? `${none} ${more}` : none;
}

/** Under "5 reports for you": "The latest was given to Qamar Health Cluster on 10 March." Without a party, only the day. */
export function givenSaid(at: SlipReader, of: { count: number; party: string | null; on: string }): string {
  const { given: w } = reportHomeWords(at.locale);
  const date = slipDay(at, of.on);
  return of.party ? pluralise(at.locale, w.to, of.count, { party: isolateName(at.locale, noBreak(of.party)), date }) : pluralise(at.locale, w.on, of.count, { date });
}

/** "2 decisions wait for Omar". */
export function asksTitle(locale: Locale, n: number, sponsor: string | null): string {
  const { asks: w } = reportHomeWords(locale);
  return sponsor ? pluralise(locale, w.title, n, { name: isolateName(locale, firstName(sponsor)) }) : pluralise(locale, w.alone, n);
}
