/**
 * The rule that dates a promise (docs/living-plans.md 4.2): the clause's own words, what code read in them with every part it
 * could not read left empty, and the next dates that the server works out while it is filled in. Nothing is dated until a
 * manager confirms it, and what code could not read is never filled in by guessing.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { DUE_EVENTS, itemTitle, SIDES, type AnyItem, type DueRule, type DueRuleSource, type DueUnit } from '@almodeer/domain';
import { contractPageWords, inMarks, interpolate, pluralise } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Brought } from '../drafts/Brought';
import { Act, Acts, Answers, DayField, Field, Go, Loading, NotLoaded, NotSaved, Panel, PickField, Quote, Stepper, useLook, useTell, Words } from '../kit';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import type { Proposal } from '../living/data';
import { formFromRule, previewFromForm, ruleFromForm, type AnchorKind, type RuleForm, type RuleInput, type RuleProblem } from '../living/rules';
import { occurrenceWords } from '../living/words';
import { usePlan } from '../plan/data';
import { useWrittenOver, type WrittenOver } from '../registers/Stands';
import { useSession } from '../state/session';
import { untilHere } from '../ui/untilHere';
import { citedAt, clauseSource } from './clauses';
import { useConfirmed } from './confirmed';
import { useRuleNamed } from './ruleNamed';
import { useRefreshContract } from './useContract';
import { quotedIn } from './quoted';

const ONCE_UNITS: DueUnit[] = ['calendar_days', 'working_days', 'weeks', 'months'];
const EVENT_UNITS: DueUnit[] = ['calendar_days', 'working_days', 'weeks', 'months', 'hours'];
const ANCHOR_KINDS: AnchorKind[] = ['fact', 'task_start', 'task_finish', 'date'];
const MODES = ['once', 'repeats', 'on_event', 'ongoing'] as const;
const REMIND = 60;

/** Why the server refused, in the contract's own words for it, where it has some. */
export function useRefusal(): (error: unknown) => string | undefined {
  const { m } = useLook();
  return (error) => {
    const code = errorCode(error);
    return code && code in m.contractErrors ? m.contractErrors[code as keyof typeof m.contractErrors] : undefined;
  };
}

/** A value that settles a moment after the last change, so the next dates are asked for once typing pauses. */
function useSettled<T>(value: T, ms = 350): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return settled;
}

/** A named choice of a few, with what is wrong with it under it. */
export function Ask<Id extends string>({ label, answers, chosen, onAnswer, error }: { label: string; answers: readonly { id: Id; words: string }[]; chosen: Id | null; onAnswer: (id: Id) => void; error?: string | null }) {
  return (
    <View style={{ gap: 6 }}>
      <Words as="note" weight="600">
        {label}
      </Words>
      <Answers label={label} answers={answers} chosen={chosen} onAnswer={onAnswer} />
      {error ? (
        <View role="alert">
          <Words as="small" tone="lateInk">
            {error}
          </Words>
        </View>
      ) : null}
    </View>
  );
}

interface EditorProps {
  title: string;
  /** Where the fields start; null while code's proposal is on its way, with `pending` in their place. */
  initial: RuleForm | null;
  pending?: ReactNode;
  /** The proposal didn't come, so there is nothing to confirm. */
  failed?: boolean;
  base: { source: DueRuleSource; factId: string | null };
  /** What a new rule is for. */
  about: string;
  /** The rule that is there, as it stands now. */
  ruleId?: string | undefined;
  version?: number | undefined;
  citation?: { passageId: string; quote: string };
  /** What it rests on, over the fields. */
  top?: ReactNode;
  /** What it counts from was found by its exact title in the contract. */
  anchorMatched?: boolean;
  back?: { words: string; onPress: () => void };
  onClose: () => void;
}

/** Until code has read the clause. */
const UNREAD = formFromRule({});

function RuleEditor({ title, initial, pending, failed = false, base, about, ruleId, version = 0, citation, top, anchorMatched = false, back, onClose }: EditorProps) {
  const { m, locale } = useLook();
  const r = m.dates.rule;
  const client = useTRPCClient();
  const refresh = useRefreshContract();
  const refusal = useRefusal();
  const tell = useTell();
  const { project } = useSession();
  const now = initial ?? UNREAD;
  const form = useWrittenOver('dueRule', initial ? (ruleId ?? about) : 'unread', initial ? version : 0, now, useRuleNamed(now, !!initial));
  const [problem, setProblem] = useState<RuleProblem | null>(null);
  // Once it is saved its fields keep what was sent while the page is read again, and never go back to what code proposed.
  const [sent, setSent] = useState<RuleForm | null>(null);
  const save = useMutation({
    mutationFn: async () => {
      const made = ruleFromForm(form.draft, base);
      if (!made.ok) {
        setProblem(made.problem);
        return null;
      }
      const saved = await client.dates.save.mutate({ projectId: project!.id, ...(ruleId ? { id: ruleId, version: form.version } : {}), rule: made.rule, citation });
      setSent(form.draft);
      form.done();
      return saved;
    },
    onError: form.failed,
    onSuccess: async (saved) => {
      if (!saved) return;
      await refresh();
      tell(r.saved);
      onClose();
    },
  });
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={title}
      foot={failed && !initial ? undefined : (
        <>
          <Acts>
            <Go waiting={save.isPending} notYet={initial ? null : contractPageWords(locale).readingClause} onPress={() => save.mutate()}>
              {r.save}
            </Go>
            {back ? <Act onPress={back.onPress}>{back.words}</Act> : null}
          </Acts>
          {save.error ? <NotSaved error={save.error} why={form.why ?? refusal(save.error)} /> : null}
        </>
      )}
    >
      <View style={{ gap: 20 }}>
        {top}
        {initial ? (
          <>
            <Brought of={form} changed={form.clashes.length > 0} />
            <RuleFields
              of={sent ? { ...form, draft: sent } : form}
              set={(patch) => {
                setProblem(null);
                form.set(patch);
              }}
              problem={problem}
              base={base}
              title={title}
              anchorMatched={anchorMatched}
            />
          </>
        ) : (
          pending
        )}
      </View>
    </Panel>
  );
}

/** The plan's work in its own order, each piece under its phase. */
const underPhases = (tasks: readonly { id: string; name: string; wbs: string }[]) => {
  const phases = new Map<string, { id: string; words: string; record: true; under: boolean }[]>();
  for (const { id, name, wbs } of tasks) {
    const phase = wbs.split('.')[0]!;
    phases.set(phase, [...(phases.get(phase) ?? []), { id, words: name, record: true, under: wbs !== phase }]);
  }
  return [...phases.values()];
};

function RuleFields({ of: { draft: form, stands, under }, set, problem, base, title, anchorMatched }: { of: WrittenOver<RuleForm>; set: (patch: Partial<RuleForm>) => void; problem: RuleProblem | null; base: EditorProps['base']; title: string; anchorMatched: boolean }) {
  const { m, locale } = useLook();
  const r = m.dates.rule;
  const { pick } = contractPageWords(locale);
  const items = useConfirmed();
  const plan = usePlan();
  const error = (...of: RuleProblem[]) => (problem && of.includes(problem) ? r.errors[problem] : null);
  const named = (i: NonNullable<typeof items.data>[number]) => ({ id: i.id, words: itemTitle({ kind: i.kind, fields: i.fields } as AnyItem), record: true });
  const anchors = (items.data ?? []).filter((i) => i.kind === 'milestone' || i.kind === 'deliverable');
  const criteria = (items.data ?? []).filter((i) => i.kind === 'acceptance_criterion');
  const work = underPhases(plan.data?.tasks ?? []);
  const from = anchors.find((a) => a.id === form.anchorFactId);
  const dateOf = (fields: AnyItem['fields']) => ('date' in fields ? fields.date : 'dueDate' in fields ? fields.dueDate : null);
  const fromDate = from ? dateOf(from.fields as AnyItem['fields']) : null;
  const units = (of: readonly DueUnit[]) => of.map((id) => ({ id, words: r.units[id] }));
  /** Under a field, what stands there now where somebody else changed it too. */
  const at = (key: keyof RuleForm, field: ReactNode) => (
    <View>
      {field}
      {under(key)}
    </View>
  );

  return (
    <>
      {at('label', <Field label={r.label} value={form.label} onChange={(label) => set({ label: label.slice(0, 200) })} error={error('label')} />)}
      {at('owedBy', <Ask label={r.owedBy} answers={SIDES.map((id) => ({ id, words: r.sides[id] }))} chosen={form.owedBy} onAnswer={(owedBy) => set({ owedBy })} error={error('owedBy')} />)}
      {at('mode', <Ask label={r.mode} answers={MODES.map((id) => ({ id, words: r.modes[id] }))} chosen={form.mode} onAnswer={(mode) => set({ mode, unit: mode !== 'on_event' && form.unit === 'hours' ? null : form.unit })} error={error('mode')} />)}
      {form.mode === 'once' ? (
        <>
          {at('offsetN', <Field label={r.offset} kind="number" value={form.offsetN} onChange={(offsetN) => set({ offsetN })} help={r.offsetOnDay} error={error('offset', 'hours')} />)}
          {at('unit', <Ask label={r.unit} answers={units(ONCE_UNITS)} chosen={form.unit} onAnswer={(unit) => set({ unit })} error={error('unit')} />)}
          {at('direction', <Ask label={r.direction} answers={(['before', 'after'] as const).map((id) => ({ id, words: r.directions[id] }))} chosen={form.direction} onAnswer={(direction) => set({ direction })} error={error('direction')} />)}
          {at('anchorKind', <Ask label={r.anchor} answers={ANCHOR_KINDS.map((id) => ({ id, words: r.anchorKinds[id] }))} chosen={form.anchorKind} onAnswer={(anchorKind) => set({ anchorKind })} error={error('anchor')} />)}
          {form.anchorKind === 'fact'
            ? (untilHere(items) ??
              (anchors.length ? (
                at('anchorFactId', <PickField
                  label={r.anchorFact}
                  groups={[anchors.map(named)]}
                  chosen={form.anchorFactId}
                  none={pick.fact}
                  onChoose={(anchorFactId) => set({ anchorFactId })}
                  help={
                    from
                      ? [fromDate ? interpolate(r.factDate, { date: occurrenceWords(locale, m, { on: fromDate, candidates: null, nonWorking: false }) ?? fromDate }) : r.factNoDate, anchorMatched && form.anchorFactId === stands.anchorFactId ? r.anchorMatched : null].filter(Boolean).join('. ')
                      : undefined
                  }
                />)
              ) : (
                <Words as="note" tone="mute">
                  {r.noAnchorFacts}
                </Words>
              )))
            : null}
          {form.anchorKind === 'task_start' || form.anchorKind === 'task_finish'
            ? (untilHere(plan) ??
              (work.length ? (
                at('anchorTaskId', <PickField label={r.anchorTask} groups={work} chosen={form.anchorTaskId} none={pick.task} onChoose={(anchorTaskId) => set({ anchorTaskId })} />)
              ) : (
                <Words as="note" tone="mute">
                  {pick.noTasks}
                </Words>
              )))
            : null}
          {form.anchorKind === 'date' ? at('anchorOn', <DayField label={r.anchorOn} value={form.anchorOn} onChange={(anchorOn) => set({ anchorOn })} error={error('anchorDate')} />) : null}
        </>
      ) : null}
      {form.mode === 'repeats' ? (
        <>
          {at('everyN', <Field label={r.every} kind="number" value={form.everyN} onChange={(everyN) => set({ everyN })} error={error('every')} />)}
          {at('everyUnit', <Ask label={r.unit} answers={(['weeks', 'months'] as const).map((id) => ({ id, words: r.everyUnits[id] }))} chosen={form.everyUnit} onAnswer={(everyUnit) => set({ everyUnit })} error={error('everyUnit')} />)}
          {at('firstOn', <DayField label={r.firstOn} value={form.firstOn} onChange={(firstOn) => set({ firstOn })} error={error('firstOn')} />)}
          {at('untilOn', <DayField label={r.untilOn} value={form.untilOn} onChange={(untilOn) => set({ untilOn })} error={error('untilOn')} />)}
        </>
      ) : null}
      {form.mode === 'on_event' ? (
        <>
          {at('event', <PickField label={r.event} groups={[DUE_EVENTS.map((id) => ({ id, words: r.events[id] }))]} chosen={form.event} none={pick.event} onChoose={(event) => set({ event })} error={error('event')} />)}
          {at('offsetN', <Field label={r.offset} kind="number" value={form.offsetN} onChange={(offsetN) => set({ offsetN })} error={error('offset')} />)}
          {at('unit', <PickField label={r.unit} groups={[units(EVENT_UNITS)]} chosen={form.unit} none={pick.unit} onChoose={(unit) => set({ unit })} error={error('unit')} />)}
          {form.event === 'delivery' ? (
            at('onSilence', <Ask label={r.silence} answers={(['nothing', 'deemed_accepted'] as const).map((id) => ({ id, words: r.silenceOptions[id] }))} chosen={form.onSilence} onAnswer={(onSilence) => set({ onSilence })} />)
          ) : null}
          {form.event === 'delivery' && form.onSilence === 'deemed_accepted'
            ? (untilHere(items) ??
              (criteria.length ? (
                at('silenceFactId', <PickField label={r.silenceClause} groups={[criteria.map(named)]} chosen={form.silenceFactId} none={pick.clause} onChoose={(silenceFactId) => set({ silenceFactId })} help={r.silenceClauseHint} error={error('silenceClause')} />)
              ) : (
                <Words as="note" tone="mute">
                  {r.noSilenceClauses}
                </Words>
              )))
            : null}
        </>
      ) : null}
      {form.mode && form.mode !== 'ongoing' ? (
        at('remindDays', <Stepper label={r.remind} value={form.remindDays} from={0} to={REMIND} sayOf={(n) => (n === 0 ? r.remindOnDay : pluralise(locale, r.remindDays, n))} onChange={(remindDays) => set({ remindDays })} />)
      ) : null}
      <NextDates form={form} base={base} title={title} />
    </>
  );
}

/** The dates the rule gives as it stands now, worked out by the server. */
function NextDates({ form, base, title }: { form: RuleForm; base: EditorProps['base']; title: string }) {
  const { m, locale, c } = useLook();
  const r = m.dates.rule;
  const trpc = useTRPC();
  const refusal = useRefusal();
  const { project } = useSession();
  const built = useMemo(() => previewFromForm(form, base, title), [form, base, title]);
  // Settled by its words, not its identity: a new object each time would never settle.
  const key = useSettled(JSON.stringify(built));
  const rule = useMemo(() => JSON.parse(key) as typeof built, [key]);
  const dated = rule.ok && (rule.rule.mode === 'once' || rule.rule.mode === 'repeats');
  const next = useQuery(trpc.dates.preview.queryOptions({ projectId: project?.id ?? '', rule: (rule.ok ? rule.rule : null) as RuleInput }, { enabled: !!project && dated, placeholderData: (was) => was }));
  const waits = (p: RuleProblem) => (p === 'mode' ? r.previewMode : p === 'unit' || p === 'direction' || p === 'everyUnit' ? r.errors[p] : r.previewNone);
  const none = !rule.ok
    ? waits(rule.problem)
    : rule.rule.mode === 'ongoing'
      ? r.previewAlways
      : rule.rule.mode === 'on_event'
        ? rule.rule.offset?.unit === 'hours'
          ? r.previewHours
          : r.previewEvent
        : next.isError
          ? (refusal(next.error) ?? null)
          : next.data && next.data.length === 0
            ? r.previewNone
            : null;
  return (
    <View role="region" aria-label={r.preview} aria-live="polite" style={{ gap: 4, paddingVertical: 14, paddingHorizontal: 16, borderRadius: corners.choice, backgroundColor: c.quiet }}>
      <Words as="note" weight="600">
        {r.preview}
      </Words>
      {none ? (
        <Words as="note" tone="mute">
          {none}
        </Words>
      ) : next.isError ? (
        <NotLoaded error={next.error} onRetry={() => void next.refetch()} />
      ) : next.data ? (
        next.data.map((o, i) => (
          <Words key={`${o.on}-${i}`} as="note">
            {occurrenceWords(locale, m, o) ?? ''}
            {o.state === 'passed' || o.state === 'earlier' ? <Words tone="mute">{` · ${r.previewPassed}`}</Words> : null}
          </Words>
        ))
      ) : (
        <Loading blocks={[{ kind: 'rows', count: 1 }]} />
      )}
    </View>
  );
}

/** What the contract says, then what code could not read in it or found to disagree. */
function Read({ quotes, unread, conflict, notice }: { quotes: Proposal['quotes']; unread: readonly string[]; conflict: Proposal['proposal']['conflict']; notice: Proposal['proposal']['notice'] }) {
  const { m, locale } = useLook();
  const r = m.dates.rule;
  return (
    <View style={{ gap: 12 }}>
      {quotes.length ? (
        quotes.map((q) => <Quote key={q.citationId} of={quotedIn(q.passageText, q.quote, q.language)} source={clauseSource(locale, citedAt(q)) ?? undefined} />)
      ) : (
        <Words as="note" tone="mute">
          {r.noQuote}
        </Words>
      )}
      <Unread unread={unread} conflict={conflict} notice={notice} />
    </View>
  );
}

function Unread({ unread, conflict, notice }: Pick<Parameters<typeof Read>[0], 'unread' | 'conflict' | 'notice'>) {
  const { m } = useLook();
  const r = m.dates.rule;
  return (
    <>
      {conflict ? <Words as="note">{conflict === 'notice_period_differs' ? interpolate(r.conflicts.notice_period_differs, { days: String(notice?.days ?? '') }) : r.conflicts.word_digit_mismatch}</Words> : null}
      {!conflict && notice?.fits === 'matches' ? (
        <Words as="note" tone="mute">
          {interpolate(r.noticeMatches, { days: String(notice.days) })}
        </Words>
      ) : null}
      {unread.length ? (
        <View role="note" style={{ gap: 2 }}>
          <Words as="note" weight="600">
            {r.couldNotRead}
          </Words>
          {unread.map((words) => (
            <Words key={words} as="note" record="whole">
              {inMarks(words)}
            </Words>
          ))}
        </View>
      ) : null}
    </>
  );
}

/** A rule for a confirmed promise: new from what code read, or as it was confirmed when it is changed or put back. */
export function FactRulePanel({ factId, label, ruleId, version, existing, onClose }: { factId: string; label: string; ruleId?: string; version?: number; existing?: DueRule; onClose: () => void }) {
  const { m } = useLook();
  const trpc = useTRPC();
  const { project } = useSession();
  const proposal = useQuery(trpc.dates.propose.queryOptions({ projectId: project?.id ?? '', factId }, { enabled: !!project }));
  const p = proposal.data;
  return (
    <RuleEditor
      title={interpolate(existing ? m.dates.rule.editTitle : m.dates.rule.newTitle, { label })}
      initial={p ? formFromRule(existing ?? p.proposal.rule, label) : null}
      pending={proposal.isError ? <NotLoaded error={proposal.error} onRetry={() => void proposal.refetch()} /> : <Loading blocks={[{ kind: 'rows', count: 5 }]} />}
      failed={proposal.isError}
      base={{ source: 'fact', factId }}
      about={`fact ${factId}`}
      ruleId={ruleId}
      version={version}
      anchorMatched={!!p && !existing && p.proposal.anchorMatched === 'exact_title'}
      top={p ? <Read quotes={p.quotes} unread={existing ? [] : p.proposal.unread} conflict={existing ? null : p.proposal.conflict} notice={existing ? null : p.proposal.notice} /> : null}
      onClose={onClose}
    />
  );
}

/** Changes a confirmed rule. One added by hand, or from a clause, has its fields only. */
export function EditRulePanel({ rule, version, onClose }: { rule: DueRule; version: number; onClose: () => void }) {
  const { m } = useLook();
  if (rule.source === 'fact' && rule.fact) return <FactRulePanel factId={rule.fact.id} label={rule.label} ruleId={rule.id} version={version} existing={rule} onClose={onClose} />;
  return <RuleEditor title={interpolate(m.dates.rule.editTitle, { label: rule.label })} initial={formFromRule(rule, rule.label)} base={{ source: rule.source, factId: null }} about={rule.id} ruleId={rule.id} version={version} onClose={onClose} />;
}

/** The fields of a rule read from a sentence that a manager chose in a clause. */
export function ClauseRuleEditor({
  title,
  quote,
  top,
  reading,
  passageId,
  about,
  back,
  onClose,
}: {
  title: string;
  quote: string;
  top: ReactNode;
  reading: { proposal: Proposal['proposal']['rule']; unread: readonly string[]; conflict: Proposal['proposal']['conflict'] };
  passageId: string;
  /** The sentence, by its place in its clause. */
  about: string;
  back: { words: string; onPress: () => void };
  onClose: () => void;
}) {
  const { mode, offset, every, event } = reading.proposal;
  return (
    <RuleEditor
      title={title}
      initial={formFromRule({ mode, offset, every, event })}
      base={{ source: 'clause', factId: null }}
      about={about}
      citation={{ passageId, quote }}
      top={
        <View style={{ gap: 12 }}>
          {top}
          <Unread unread={reading.unread} conflict={reading.conflict} notice={null} />
        </View>
      }
      back={back}
      onClose={onClose}
    />
  );
}
