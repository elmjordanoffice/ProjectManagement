/**
 * The rule sheet's form, kept as the manager types it, and its translation into the rule the
 * server confirms (docs/living-plans.md 4.2). A field code could not read stays empty for the
 * manager; nothing is filled in by guessing. Also: the sentences of a clause, for choosing the one
 * that sets a time limit, and the Overview's next step on contract dates and money.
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
  owedBy: Side;
  offsetN: string;
  unit: DueUnit;
  direction: DueDirection;
  anchorKind: AnchorKind | null;
  anchorFactId: string | null;
  anchorTaskId: string | null;
  anchorOn: string;
  everyN: string;
  everyUnit: 'weeks' | 'months';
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
    owedBy: rule.owedBy ?? 'other',
    offsetN: rule.offset ? String(rule.offset.n) : '',
    unit: rule.offset?.unit ?? 'calendar_days',
    direction: rule.offset?.direction ?? 'after',
    anchorKind: a?.kind ?? null,
    anchorFactId: a?.kind === 'fact' ? a.link.id : null,
    anchorTaskId: a?.kind === 'task_start' || a?.kind === 'task_finish' ? a.taskId : null,
    anchorOn: a?.kind === 'date' ? a.on : '',
    everyN: rule.every ? String(rule.every.n) : '',
    everyUnit: rule.every?.unit ?? 'weeks',
    firstOn: rule.firstOn ?? '',
    untilOn: rule.untilOn ?? '',
    event: rule.event ?? null,
    onSilence: rule.onSilence ?? 'nothing',
    silenceFactId: rule.silence?.id ?? null,
    remindDays: rule.remindDays ?? 5,
  };
}

export type RuleProblem = 'label' | 'mode' | 'offset' | 'hours' | 'anchor' | 'anchorDate' | 'firstOn' | 'untilOn' | 'every' | 'event' | 'silenceClause';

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
  const common = {
    label,
    owedBy: form.owedBy,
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
      const silent = form.event === 'delivery' && form.onSilence === 'deemed_accepted';
      if (silent && !form.silenceFactId) return { ok: false, problem: 'silenceClause' };
      return {
        ok: true,
        rule: {
          ...common,
          mode: 'on_event',
          event: form.event,
          // An event's time limit always runs after it.
          offset: { n, unit: form.unit, direction: 'after' },
          onSilence: silent ? 'deemed_accepted' : 'nothing',
          silenceFactId: silent ? form.silenceFactId : null,
        },
      };
    }
    case 'once': {
      if (form.unit === 'hours') return { ok: false, problem: 'hours' };
      // An empty offset is not "on the day": the manager types 0 for that, so no number is assumed.
      const n = wholeNumber(form.offsetN, MAX_OFFSET);
      if (n === null) return { ok: false, problem: 'offset' };
      let anchor: RuleInput['anchor'];
      if (form.anchorKind === 'fact' && form.anchorFactId) anchor = { kind: 'fact', factId: form.anchorFactId };
      else if ((form.anchorKind === 'task_start' || form.anchorKind === 'task_finish') && form.anchorTaskId) anchor = { kind: form.anchorKind, taskId: form.anchorTaskId };
      else if (form.anchorKind === 'date') {
        const on = parseDay(form.anchorOn);
        if (!on) return { ok: false, problem: 'anchorDate' };
        anchor = { kind: 'date', on };
      } else return { ok: false, problem: 'anchor' };
      return { ok: true, rule: { ...common, mode: 'once', anchor, offset: { n, unit: form.unit, direction: form.direction } } };
    }
  }
}

/**
 * The rule the live preview computes dates for. Its label plays no part in when the dates fall, so a
 * label not typed yet does not hold the preview back; confirming still asks for one. The stand-in is
 * the sheet's own title and is never saved.
 */
export function previewFromForm(form: RuleForm, base: { source: DueRuleSource; factId: string | null }, standIn: string): ReturnType<typeof ruleFromForm> {
  return ruleFromForm({ ...form, label: form.label.trim() || standIn }, base);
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
