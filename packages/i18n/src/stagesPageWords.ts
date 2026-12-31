/**
 * The sentences of Stages (docs/ui/pages/roles.md section 15), from what code read and counted. The stage itself is said as
 * the management stage (`stageWords.ts`).
 */
import { agileReadinessReasonText, releaseName } from './agileWords';
import { handoverMetLine } from './closureWords';
import { formatNumber, interpolate, pluralise, type Locale } from './format';
import { headlines, type HeadlineAt, type HeadlineSaid } from './headlines';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { personName } from './names';
import { openIssuesText } from './readinessWords';
import { slipDay, type SlipReader } from './slipWords';

const messages = (locale: Locale) => (locale === 'ar' ? ar : en);
export const stagesPageWords = (locale: Locale): typeof en.stagesView => messages(locale).stagesView;

type StageKey = keyof typeof en.stages;
type Own = keyof typeof en.readinessReasons;
type InSprints = keyof typeof en.agile.readiness.reasons;

/** A check, as the server judged it. */
export interface CheckSaid {
  key: string;
  reason: string;
  count: number | null;
  questions?: number;
  plan: keyof typeof en.planKindsInSentence | null;
  release?: string | null;
  handover?: { on: string; party: string; via: 'app' | 'paper' } | null;
}

/** A sentence as a line under a name: it has no full stop, unless it holds two. */
export const asLine = (sentence: string): string => (/[.؟!]\s/u.test(sentence) ? sentence : sentence.replace(/\.$/, ''));

/** What is checked: "The top risks, each with an owner". */
export function readinessName(locale: Locale, key: string): string {
  const m = messages(locale);
  return key in m.agile.readiness.keys ? m.agile.readiness.keys[key as keyof typeof m.agile.readiness.keys] : m.readiness[key as keyof typeof m.readiness];
}

/** What there is to do about it while it is open: "Give each of the top risks an owner". */
export function readinessTodo(locale: Locale, { key, reason }: Pick<CheckSaid, 'key' | 'reason'>): string {
  const w = stagesPageWords(locale);
  const byHand = key === 'contractUnderstood' && (reason === 'contract_by_hand' || reason === 'facts_by_hand');
  return byHand ? w.readByHand : w.todo[key as keyof typeof en.stagesView.todo];
}

/** What only a person can say: Almodeer sees nothing of it, or has no Deputy to read the contract it would see it in. */
const THEIR_WORD = ['needs_your_mark', 'contract_by_hand'];

/** Why it stands where it does: a count, a plan's name, the first release's, or the party that accepted. Only a person can tell where Almodeer can't see: `yours` says whether that is the reader. */
export function readinessReason(locale: Locale, item: CheckSaid, yours: boolean): string {
  const m = messages(locale);
  if (THEIR_WORD.includes(item.reason) && !yours) return m.stagesView.theirs;
  if (item.reason === 'needs_your_mark') return m.stagesView.yours;
  if (item.reason === 'issues_open') return asLine(openIssuesText(locale, { issues: item.count ?? 0, questions: item.questions ?? 0 }));
  if (item.reason === 'handover_met' && item.handover) return handoverMetLine(locale, item.handover);
  if (item.reason in m.agile.readiness.reasons && !(item.reason in m.readinessReasons)) {
    // The first release by its own name, or by its number in the reader's language.
    const release = item.release && /^\d+$/.test(item.release) ? releaseName(locale, Number(item.release)) : (item.release ?? null);
    return asLine(agileReadinessReasonText(locale, { reason: item.reason as InSprints, count: item.count, release }));
  }
  const words = m.readinessReasons[item.reason as Own];
  const params = { plan: item.plan ? m.planKindsInSentence[item.plan] : '' };
  const said = typeof words === 'string' ? interpolate(words, params) : pluralise(locale, words, item.count ?? 0, params);
  // A plan's name can open the line: "The charter isn't approved yet".
  return asLine(said.charAt(0).toUpperCase() + said.slice(1));
}

/** Who marked it, and when: the reader, today, or somebody by name. */
export function markLine(at: SlipReader, mark: { status: 'ready' | 'not_applicable'; on: string; by: string | null }, mine: boolean): string {
  const w = stagesPageWords(at.locale).marked;
  const [today, by, plain] = mark.status === 'ready' ? [w.readyToday, w.readyBy, w.ready] : [w.outToday, w.outBy, w.out];
  if (mine && mark.on === at.today) return today;
  const date = slipDay(at, mark.on);
  return mark.by ? interpolate(by, { name: personName(at.locale, mark.by), date }) : interpolate(plain, { date });
}

/** The page's large thing: how much of the stage is open, or the stage alone for whoever doesn't read that. */
export function stagesHeadline(at: HeadlineAt, stage: StageKey, checks: { open: number; ready: number } | null): HeadlineSaid {
  if (!checks) return headlines.stages.stands(at, { stage });
  if (!checks.open) return headlines.stages.clear(at);
  return stage === 'initiating' && !checks.ready ? headlines.stages.first(at, { n: checks.open }) : headlines.stages.open(at, { stage, n: checks.open });
}

/** The same where the stage's name stands beside it: "2 things still open". */
export function stageStands(at: HeadlineAt, stage: StageKey, checks: { open: number; ready: number }): string {
  const { lines } = stagesHeadline(at, stage, checks);
  return checks.open ? lines[0]! : lines.join(' ');
}

/** "2 of 5 ready". */
export const readyOf = (locale: Locale, { ready, total }: { ready: number; total: number }): string => interpolate(stagesPageWords(locale).path.ready, { ready: formatNumber(locale, ready), total: formatNumber(locale, total) });

/** A stage on the path: where it stands to the project, its checks, and for one behind it the last day the project moved on from it, where the trail tells. */
export interface StageSaid {
  is: 'now' | 'passed' | 'ahead' | 'along';
  checks: { open: number; ready: number; total: number } | null;
  leftOn: string | null;
}

/** What is behind the project was passed on a day, with so much still open; how much of it was ready says nothing any more. */
function standsOf(at: SlipReader, { is, checks, leftOn }: StageSaid): string[] {
  const { path } = stagesPageWords(at.locale);
  if (is !== 'passed') return checks ? [readyOf(at.locale, checks)] : [];
  return [leftOn ? interpolate(path.passedOn, { date: slipDay(at, leftOn) }) : path.passed, checks?.open ? pluralise(at.locale, path.stillOpen, checks.open) : ''].filter(Boolean);
}

const listed = (locale: Locale, parts: readonly string[]) => parts.join(locale === 'ar' ? '، ' : ', ');

/** The stage as it is heard: "Starting up, 2 of 5 ready, the management stage now", "Planning, passed on 15 March, 5 still open". */
export const stageSaid = (at: SlipReader, stage: StageSaid & { name: string }): string => listed(at.locale, [stage.name, ...standsOf(at, stage), ...(stage.is === 'now' ? [stagesPageWords(at.locale).path.now] : [])]);

/** Under a stage's name or its stones: "Passed on 15 March, 5 still open". The one the project is in shows that itself. */
export function stageNote(at: SlipReader, stage: StageSaid): string | null {
  const said = listed(at.locale, standsOf(at, stage));
  return stage.checks ? said.charAt(0).toUpperCase() + said.slice(1) : null;
}

/** The way on from a list with checks still open: "Start Planning with these open". */
export const startWithOpen = (locale: Locale, stage: StageKey, open: number): string => pluralise(locale, stagesPageWords(locale).startOpen, open, { stage: messages(locale).stages[stage] });
