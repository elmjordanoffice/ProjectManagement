/**
 * The rule sheet's form, kept as the manager types it, and its translation into the rule the
 * server confirms (docs/living-plans.md 4.2). A field code could not read stays empty for the
 * manager; nothing is filled in by guessing. Also: the clause picker's passages and its retry, the
 * sentences of a clause, for choosing the one that sets a time limit, and the Overview's next step
 * on contract dates and money.
 */
import {
  MAX_EVERY,
  MAX_OFFSET,
  type CalendarRow,
  type DueAnchor,
  type DueDirection,
  type DueEvent,
  type DueMode,
  type DueRule,
  type DueRuleSource,
  type DueUnit,
  type OnSilence,
  type Side,
} from '@almodeer/domain';
import { parseDay, westernDigits } from '../lib/dates';
import type { createClient } from '../lib/trpc';

export type RuleInput = Parameters<ReturnType<typeof createClient>['dates']['save']['mutate']>[0]['rule'];
export type AnchorKind = DueAnchor['kind'];

export interface RuleForm {
  mode: DueMode | null;
  label: string;
  owedBy: Side | null;
  offsetN: string;
  unit: DueUnit | null;
  direction: DueDirection | null;
  anchorKind: AnchorKind | null;
  anchorFactId: string | null;
  anchorTaskId: string | null;
  anchorOn: string;
  everyN: string;
  everyUnit: 'weeks' | 'months' | null;
  firstOn: string;
  untilOn: string;
  event: DueEvent | null;
  onSilence: OnSilence;
  silenceFactId: string | null;
  remindDays: number;
}

/** The form for a rule as proposed by code or as confirmed before. Missing parts stay empty. */
export function formFromRule(rule: Partial<DueRule>, fallbackLabel = ''): RuleForm {
  const a = rule.anchor ?? null;
  return {
    mode: rule.mode ?? null,
    label: rule.label ?? fallbackLabel,
    owedBy: rule.owedBy ?? null,
    offsetN: rule.offset ? String(rule.offset.n) : '',
    unit: rule.offset?.unit ?? null,
    direction: rule.offset?.direction ?? null,
    anchorKind: a?.kind ?? null,
    anchorFactId: a?.kind === 'fact' ? a.link.id : null,
    anchorTaskId: a?.kind === 'task_start' || a?.kind === 'task_finish' ? a.taskId : null,
    anchorOn: a?.kind === 'date' ? a.on : '',
    everyN: rule.every ? String(rule.every.n) : '',
    everyUnit: rule.every?.unit ?? null,
    firstOn: rule.firstOn ?? '',
    untilOn: rule.untilOn ?? '',
    event: rule.event ?? null,
    onSilence: rule.onSilence ?? 'nothing',
    silenceFactId: rule.silence?.id ?? null,
    remindDays: rule.remindDays ?? 5,
  };
}

export type RuleProblem =
  | 'label'
  | 'owedBy'
  | 'mode'
  | 'offset'
  | 'unit'
  | 'hours'
  | 'direction'
  | 'anchor'
  | 'anchorDate'
  | 'firstOn'
  | 'untilOn'
  | 'every'
  | 'everyUnit'
  | 'event'
  | 'silenceClause';

function wholeNumber(text: string, max: number, min = 0): number | null {
  const plain = westernDigits(text.trim());
  if (!/^\d{1,5}$/.test(plain)) return null;
  const n = Number(plain);
  return n >= min && n <= max ? n : null;
}

/**
 * The rule the server confirms, or the first thing missing. Only the fields of the chosen kind are
 * sent: a repeating rule carries no anchor, an "Always applies" rule no offset.
 */
export function ruleFromForm(form: RuleForm, base: { source: DueRuleSource; factId: string | null }): { ok: true; rule: RuleInput } | { ok: false; problem: RuleProblem } {
  const label = form.label.trim();
  if (!label) return { ok: false, problem: 'label' };
  // Who owes it, the unit, the direction and the rhythm are chosen like the kind of date: none is assumed.
  const { owedBy, unit, direction } = form;
  if (!owedBy) return { ok: false, problem: 'owedBy' };
  const common = {
    label,
    owedBy,
    source: base.source,
    factId: base.factId,
    anchor: null,
    offset: null,
    every: null,
    firstOn: null,
    untilOn: null,
    event: null,
    onSilence: 'nothing' as OnSilence,
    silenceFactId: null,
    remindDays: Math.max(0, Math.min(60, Math.round(form.remindDays))),
  };
  switch (form.mode) {
    // No kind is chosen when code could not read one: the manager chooses, even "Always applies".
    case null:
      return { ok: false, problem: 'mode' };
    case 'ongoing':
      return { ok: true, rule: { ...common, mode: 'ongoing' } };
    case 'repeats': {
      const n = wholeNumber(form.everyN, MAX_EVERY, 1);
      if (n === null) return { ok: false, problem: 'every' };
      if (!form.everyUnit) return { ok: false, problem: 'everyUnit' };
      const firstOn = parseDay(form.firstOn);
      if (!firstOn) return { ok: false, problem: 'firstOn' };
      let untilOn: string | null = null;
      if (form.untilOn.trim()) {
        untilOn = parseDay(form.untilOn);
        if (!untilOn || untilOn < firstOn) return { ok: false, problem: 'untilOn' };
      }
      return { ok: true, rule: { ...common, mode: 'repeats', every: { n, unit: form.everyUnit }, firstOn, untilOn } };
    }
    case 'on_event': {
      if (!form.event) return { ok: false, problem: 'event' };
      const n = wholeNumber(form.offsetN, MAX_OFFSET);
      if (n === null) return { ok: false, problem: 'offset' };
      if (!unit) return { ok: false, problem: 'unit' };
      const silent = form.event === 'delivery' && form.onSilence === 'deemed_accepted';
      if (silent && !form.silenceFactId) return { ok: false, problem: 'silenceClause' };
      return {
        ok: true,
        rule: {
          ...common,
          mode: 'on_event',
          event: form.event,
          // An event's time limit always runs after it.
          offset: { n, unit, direction: 'after' },
          onSilence: silent ? 'deemed_accepted' : 'nothing',
          silenceFactId: silent ? form.silenceFactId : null,
        },
      };
    }
    case 'once': {
      if (unit === 'hours') return { ok: false, problem: 'hours' };
      // An empty offset is not "on the day": the manager types 0 for that, so no number is assumed.
      const n = wholeNumber(form.offsetN, MAX_OFFSET);
      if (n === null) return { ok: false, problem: 'offset' };
      // Zero days is the anchor's own day, whatever it would be counted in, so nothing is asked;
      // calendar days keep that day exactly, even when it is not a working day.
      const counted = n === 0 ? { unit: unit ?? 'calendar_days', direction: direction ?? 'after' } : { unit, direction };
      if (!counted.unit) return { ok: false, problem: 'unit' };
      if (!counted.direction) return { ok: false, problem: 'direction' };
      let anchor: RuleInput['anchor'];
      if (form.anchorKind === 'fact' && form.anchorFactId) anchor = { kind: 'fact', factId: form.anchorFactId };
      else if ((form.anchorKind === 'task_start' || form.anchorKind === 'task_finish') && form.anchorTaskId) anchor = { kind: form.anchorKind, taskId: form.anchorTaskId };
      else if (form.anchorKind === 'date') {
        const on = parseDay(form.anchorOn);
        if (!on) return { ok: false, problem: 'anchorDate' };
        anchor = { kind: 'date', on };
      } else return { ok: false, problem: 'anchor' };
      return { ok: true, rule: { ...common, mode: 'once', anchor, offset: { n, unit: counted.unit, direction: counted.direction } } };
    }
  }
}

/**
 * The rule the live preview computes dates for. Its label and who owes it play no part in when the
 * dates fall, so neither holds the preview back while still empty; confirming still asks for both.
 * The stand-ins (the sheet's own title, and "another party") are never saved.
 */
export function previewFromForm(form: RuleForm, base: { source: DueRuleSource; factId: string | null }, standIn: string): ReturnType<typeof ruleFromForm> {
  return ruleFromForm({ ...form, label: form.label.trim() || standIn, owedBy: form.owedBy ?? 'other' }, base);
}

/**
 * The date of a row the manager may mark done or not needed, and undo: a date a confirmed rule gives,
 * in every group with a date, "Earlier" included (docs/living-plans.md 4.1). A plan milestone is
 * marked done in the plan, a payment paid on its request, and a review window closes with the
 * client's answer, so those rows are not marked here.
 */
export function markTarget(row: Pick<CalendarRow, 'source' | 'rule' | 'occurrence'>): { rule: DueRule; on: string } | null {
  const rule = row.source === 'fact' || row.source === 'rule' ? row.rule : null;
  const on = row.occurrence?.on;
  if (!rule || !on || row.occurrence?.ruleId !== rule.id) return null;
  return { rule, on };
}

/** How many passages the clause picker lists at once; the filter narrows a long contract. */
export const PASSAGES_SHOWN = 40;

/**
 * The passages the clause picker lists for what the manager typed in its filter: those whose clause
 * number starts with it, or whose text or heading holds it, at most `max` of them. `matched` counts
 * them all, so the list can say how to reach the ones it leaves out.
 */
export function passagesFor<P extends { clauseRef: string | null; heading: string | null; text: string }>(
  all: readonly P[],
  filter: string,
  max = PASSAGES_SHOWN,
): { shown: P[]; matched: number } {
  const needle = filter.trim().toLowerCase();
  const matching = all.filter((p) => !needle || (p.clauseRef ?? '').toLowerCase().startsWith(needle) || p.text.toLowerCase().includes(needle) || (p.heading ?? '').toLowerCase().includes(needle));
  return { shown: matching.slice(0, max), matched: matching.length };
}

/**
 * Retry in the clause picker: every query that failed is asked again, the list of documents or the
 * passages of one document, so Retry clears whichever error is showing.
 */
export function retryFailed(queries: readonly { isError: boolean; refetch: () => unknown }[]): void {
  for (const q of queries) if (q.isError) void q.refetch();
}

/**
 * A clause cut into its sentences, each exactly as the passage writes it, so the one the manager
 * chooses is found again word for word. A sentence ends at a line break, or at a full stop, a question
 * mark or a semicolon, in English or Arabic punctuation, when a space or the end follows; numbering
 * such as "10.1" is not an end.
 */
export function sentencesOf(text: string): string[] {
  const out: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    const ends = ch === '\n' || (/[.;!?؛؟]/.test(ch) && (i + 1 >= text.length || /\s/.test(text[i + 1]!)));
    if (!ends) continue;
    const sentence = text.slice(start, i + 1).trim();
    if (sentence) out.push(sentence);
    start = i + 1;
  }
  const rest = text.slice(start).trim();
  if (rest) out.push(rest);
  return out;
}

export type LivingNext =
  | { kind: 'setDates'; count: number }
  | { kind: 'approve'; id: string; sequence: number }
  | { kind: 'markAccepted'; taskId: string; name: string };

/**
 * The Overview's next step on contract dates and money, when nothing earlier applies
 * (docs/living-plans.md 3): first the dates still to set, then a draft waiting for the project
 * manager's approval (theirs alone to give), then an accepted milestone still open in the plan.
 */
export function livingNext(input: {
  datesToSet: number;
  isProjectManager: boolean;
  drafts: readonly { id: string; sequence: number }[];
  acceptedStillOpen: readonly { id: string; name: string }[];
}): LivingNext | null {
  if (input.datesToSet > 0) return { kind: 'setDates', count: input.datesToSet };
  if (input.isProjectManager && input.drafts.length > 0) {
    const first = [...input.drafts].sort((a, b) => a.sequence - b.sequence)[0]!;
    return { kind: 'approve', id: first.id, sequence: first.sequence };
  }
  const open = input.acceptedStillOpen[0];
  if (open) return { kind: 'markAccepted', taskId: open.id, name: open.name };
  return null;
}
