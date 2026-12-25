/** The fields of a rule as its panel names them, and what the rule says in each, for whoever changes one that somebody else changed meanwhile. */
import { itemTitle, type AnyItem } from '@almodeer/domain';
import { formatDate, pluralise } from '@almodeer/i18n';
import { useLook } from '../kit';
import type { RuleForm } from '../living/rules';
import { usePlan } from '../plan/data';
import type { Named } from '../registers/Stands';
import { useConfirmed } from './confirmed';

/** `here`: the rule itself has come. The facts and the plan are asked for after it, or in one request with them it would wait for both. */
export function useRuleNamed(of: RuleForm, here: boolean): Named<RuleForm> {
  const { m, locale } = useLook();
  const r = m.dates.rule;
  const facts = useConfirmed(here).data ?? [];
  const tasks = usePlan(here).data?.tasks ?? [];
  const factOf = (id: string | null) => {
    const fact = facts.find((f) => f.id === id);
    return fact ? itemTitle({ kind: fact.kind, fields: fact.fields } as AnyItem) : null;
  };
  const day = (on: string) => (on ? formatDate(locale, on, 'long') : null);
  return {
    mode: { label: r.mode, said: of.mode && r.modes[of.mode] },
    label: { label: r.label, said: of.label || null },
    owedBy: { label: r.owedBy, said: of.owedBy && r.sides[of.owedBy] },
    offsetN: { label: r.offset, said: of.offsetN || null },
    unit: { label: r.unit, said: of.unit && r.units[of.unit] },
    direction: { label: r.direction, said: of.direction && r.directions[of.direction] },
    anchorKind: { label: r.anchor, said: of.anchorKind && r.anchorKinds[of.anchorKind] },
    anchorFactId: { label: r.anchorFact, said: factOf(of.anchorFactId) },
    anchorTaskId: { label: r.anchorTask, said: tasks.find((t) => t.id === of.anchorTaskId)?.name ?? null },
    anchorOn: { label: r.anchorOn, said: day(of.anchorOn) },
    everyN: { label: r.every, said: of.everyN || null },
    everyUnit: { label: r.unit, said: of.everyUnit && r.everyUnits[of.everyUnit] },
    firstOn: { label: r.firstOn, said: day(of.firstOn) },
    untilOn: { label: r.untilOn, said: day(of.untilOn) },
    event: { label: r.event, said: of.event && r.events[of.event] },
    onSilence: { label: r.silence, said: r.silenceOptions[of.onSilence] },
    silenceFactId: { label: r.silenceClause, said: factOf(of.silenceFactId) },
    remindDays: { label: r.remind, said: of.remindDays ? pluralise(locale, r.remindDays, of.remindDays) : r.remindOnDay },
  };
}
