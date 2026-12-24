/**
 * What the contract says about its deliverables beyond their names (docs/ui/pages/roles.md section 18), by code alone:
 * which of them one of its tests is about, the share of the fee that falls due with each, and how long the other side has
 * to answer a delivery. Each is an offer or a reading of the contract's own words; where they aren't clear, nothing is said.
 */
import { releasingMilestone } from './contractBrief';
import { matchWords } from './lessons';
import { deliverableOfCriterion } from './planCompose';
import { readTiming, type Offset } from './timing';

const ARABIC = /[ء-ي]/;

/** The word that says what a thing is: the last in English, "Portal release", and the first in Arabic, «إصدار البوابة». */
function kindWord(name: string): string | null {
  // "Release for user acceptance testing" is a release: what follows its first joining word only says which.
  const own = ARABIC.test(name) ? name : name.split(/\s+(?:for|of|to|in|on|from|with|by)\s+/i)[0]!;
  const words = matchWords(own);
  return (ARABIC.test(name) ? words[0] : words.at(-1)) ?? null;
}

/**
 * The deliverables a test of the contract is about, among their titles: the one it names, or else every one that is the
 * same kind of thing, since "the Portal release" is both the release for testing and the production release. None where it
 * names none, or something that isn't on the list.
 */
export function deliverablesTested(named: string | null, titles: readonly string[]): string[] {
  if (!named?.trim()) return [];
  const one = deliverableOfCriterion(named, titles);
  if (one !== null) return titles.filter((title) => deliverableOfCriterion(title, [one]) === one);
  const kind = kindWord(named);
  return kind === null ? [] : titles.filter((title) => kindWord(title) === kind);
}

/** What the contract pays, as it was read: a share of the fee or a sum, and what it falls due on. */
export interface PayTerm {
  trigger: string;
  percentage: number | null;
}

/**
 * The share of the fee that falls due with a deliverable: the terms whose trigger names it, or names the milestone it
 * hangs on. 0 where it hangs on work that no term names, and null where nothing says yet: a term with no share, or a
 * deliverable that hangs on nothing and that no term names.
 */
export function feeShareWith(deliverable: { title: string; workId: string | null }, terms: readonly PayTerm[], milestones: readonly { id: string; name: string }[]): number | null {
  const shares = terms.filter((term): term is PayTerm & { percentage: number } => term.percentage !== null);
  if (shares.length === 0) return null;
  const title = deliverable.title.trim().toLowerCase();
  const due = shares.filter(({ trigger }) => trigger.toLowerCase().includes(title) || (deliverable.workId !== null && releasingMilestone(trigger, milestones)?.id === deliverable.workId));
  if (due.length === 0) return deliverable.workId === null ? null : 0;
  return due.reduce((sum, { percentage }) => sum + percentage, 0);
}

/** A promise in the contract as far as it says how long someone has to answer. */
export interface AnswerPromise {
  kind: string;
  owedBy: string;
  dueRule: string | null;
  language: 'en' | 'ar';
}

/** How long the client has to answer a delivery, and which of the promises says so; null where none does, or where they differ. */
export function answerWithin<P extends AnswerPromise>(promises: readonly P[]): { within: Offset; from: P } | null {
  const read = promises.flatMap((from) => {
    if (from.kind !== 'approval' || from.owedBy !== 'client' || !from.dueRule) return [];
    const within = readTiming(from.dueRule, from.language).proposal.offset;
    return within && within.direction === 'after' ? [{ within, from }] : [];
  });
  const [first] = read;
  return first && read.every(({ within }) => within.n === first.within.n && within.unit === first.within.unit) ? first : null;
}
