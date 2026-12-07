/**
 * The rule sheet (docs/living-plans.md 4.2): what the contract says, the rule code proposed from it
 * with every part it could not read left empty, and the next three dates computed by the server as
 * the manager fills it in. Nothing is saved until the manager confirms; a field code could not read
 * is never filled by guessing.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { DUE_EVENTS, itemTitle, SIDES, type AnyItem, type DueRule, type DueRuleSource, type DueUnit } from '@almodeer/domain';
import { interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { Notice } from '../plans/Bits';
import { usePlan } from '../plan/data';
import { Chip } from '../plan/TaskSheet';
import { PassageList } from '../screens/reading/Passage';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DateField, ErrorState, IconButton, RadioGroup, Segmented, Sheet, Skeleton, Spinner, Tag, Text, TextField, useToast } from '../ui';
import { MinusIcon, PlusIcon } from '../ui/icons';
import { livingErrorText, useRefreshLiving, type Proposal } from './data';
import { IssueNotice } from './IssueNotice';
import { formFromRule, previewFromForm, ruleFromForm, type AnchorKind, type RuleForm, type RuleInput, type RuleProblem } from './rules';
import { occurrenceWords } from './words';

const ONCE_UNITS: DueUnit[] = ['calendar_days', 'working_days', 'weeks', 'months'];
const EVENT_UNITS: DueUnit[] = ['calendar_days', 'working_days', 'weeks', 'months', 'hours'];
const ANCHOR_KINDS: AnchorKind[] = ['fact', 'task_start', 'task_finish', 'date'];
const MODES = ['once', 'repeats', 'on_event', 'ongoing'] as const;

/** A value that settles a moment after the last change, so the preview is asked for once typing pauses. */
function useSettled<T>(value: T, ms = 350): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return settled;
}

/** A heading for a part of the sheet. */
function FieldLabel({ children }: { children: string }) {
  return (
    <Text variant="footnote" weight="600">
      {children}
    </Text>
  );
}

function ChipRow<T extends string>({ label, value, options, onChange, error }: { label: string; value: T | null; options: { value: T; label: string }[]; onChange: (v: T) => void; error?: string | null }) {
  return (
    <View style={{ gap: space[2] }}>
      <FieldLabel>{label}</FieldLabel>
      {/* Chips wrap where a segmented control would run past a phone's edge. */}
      <View role="radiogroup" aria-label={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>
        {options.map((o) => (
          <Chip key={o.value} label={o.label} selected={value === o.value} onPress={() => onChange(o.value)} />
        ))}
      </View>
      <Problem text={error ?? null} />
    </View>
  );
}

function Problem({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <Text variant="footnote" tone="danger" role="alert">
      {text}
    </Text>
  );
}

/** A whole number typed or stepped, never below its least value. */
function NumberStepper({ label, value, onChange, min = 0, help, error }: { label: string; value: string; onChange: (v: string) => void; min?: number; help?: string; error?: string | null }) {
  const t = useTheme();
  const n = Number(value);
  const step = (d: number) => onChange(String(Math.max(min, (Number.isFinite(n) ? n : min) + d)));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space[2] }}>
      <View style={{ flex: 1 }}>
        <TextField label={label} value={value} onChangeText={onChange} keyboardType="number-pad" inputMode="numeric" help={help} error={error} maxLength={5} />
      </View>
      {/* The buttons line up with the field, not with the line of help or error beneath it. */}
      <View style={{ flexDirection: 'row', gap: space[1], paddingBottom: error || help ? 26 : 0 }}>
        <IconButton icon={MinusIcon} label={interpolate(t.m.dates.rule.stepDown, { label })} filled onPress={() => step(-1)} disabled={!Number.isFinite(n) || n <= min} size={t.layout === 'phone' ? 44 : 36} />
        <IconButton icon={PlusIcon} label={interpolate(t.m.dates.rule.stepUp, { label })} filled onPress={() => step(1)} size={t.layout === 'phone' ? 44 : 36} />
      </View>
    </View>
  );
}

type Items = NonNullable<ReturnType<typeof useConfirmedItems>['data']>;

/** The confirmed facts of the latest reading, for the anchor and silence clause pickers. */
function useConfirmedItems() {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(
    trpc.reading.items.queryOptions(
      { projectId: project?.id ?? '' },
      { enabled: !!project, select: (items) => items.filter((i) => i.reviewStatus === 'confirmed' || i.reviewStatus === 'corrected') },
    ),
  );
}

export interface RuleEditorProps {
  title: string;
  description?: string;
  /**
   * Where the fields start. Null while code's proposal loads: the sheet opens at once with `pending`
   * in place of the fields, and stays the same sheet when the proposal arrives. A second sheet in its
   * place would fade in again and drop the focus a keyboard or screen reader user had in it.
   */
  initial: RuleForm | null;
  /** Shown in place of the fields while `initial` is null: placeholders, or why the proposal did not load. */
  pending?: ReactNode;
  base: { source: DueRuleSource; factId: string | null };
  ruleId?: string;
  version?: number;
  citation?: { passageId: string; quote: string };
  /** What the rule rests on, shown above the fields: the quote, and what code could not read. */
  top?: ReactNode;
  /** Set when the anchor was found by its exact title in the contract. */
  anchorMatched?: boolean;
  /** A step back, for a rule from a clause: choose another sentence. */
  back?: { label: string; onPress: () => void };
  onClose: () => void;
}

/** The fields of a rule, the live preview and confirming it. */
export function RuleEditor({ title, description, initial, pending, base, ruleId, version, citation, top, anchorMatched, back, onClose }: RuleEditorProps) {
  const t = useTheme();
  const r = t.m.dates.rule;
  const client = useTRPCClient();
  const refresh = useRefreshLiving();
  const toast = useToast();
  const { project } = useSession();
  const phone = t.layout === 'phone';
  const [form, setForm] = useState<RuleForm | null>(initial);
  // The fields start from code's proposal once it arrives; until then nothing can be typed into them.
  if (form === null && initial !== null) setForm(initial);
  const [problem, setProblem] = useState<RuleProblem | null>(null);
  const set = (patch: Partial<RuleForm>) => {
    setProblem(null);
    setForm((f) => (f ? { ...f, ...patch } : f));
  };

  const save = useMutation({
    mutationFn: async () => {
      if (!form) return null;
      const result = ruleFromForm(form, base);
      if (!result.ok) {
        setProblem(result.problem);
        return null;
      }
      return client.dates.save.mutate({ projectId: project!.id, id: ruleId, version, rule: result.rule, citation });
    },
    onSuccess: async (saved) => {
      if (!saved) return;
      toast.success(r.saved);
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(livingErrorText(t, e)),
  });

  return (
    <Sheet
      open
      onClose={onClose}
      title={title}
      description={description}
      width={560}
      footer={
        <>
          {back ? <Button label={back.label} variant="quiet" onPress={back.onPress} block={phone} /> : null}
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={r.save} variant="primary" loading={save.isPending} disabled={!form} block={phone} onPress={() => save.mutate()} />
        </>
      }
    >
      {top}
      {form && initial ? <RuleFields form={form} set={set} problem={problem} initial={initial} base={base} title={title} anchorMatched={anchorMatched} /> : pending}
    </Sheet>
  );
}

/** The fields themselves, from the moment the sheet knows where they start. */
function RuleFields({
  form,
  set,
  problem,
  initial,
  base,
  title,
  anchorMatched,
}: {
  form: RuleForm;
  set: (patch: Partial<RuleForm>) => void;
  problem: RuleProblem | null;
  initial: RuleForm;
  base: RuleEditorProps['base'];
  title: string;
  anchorMatched?: boolean;
}) {
  const t = useTheme();
  const r = t.m.dates.rule;
  const trpc = useTRPC();
  const { project } = useSession();
  const [taskFilter, setTaskFilter] = useState('');
  const items = useConfirmedItems();
  const plan = usePlan();

  // The preview needs only when the dates fall, so it does not wait for the label.
  const built = useMemo(() => previewFromForm(form, base, title), [form, base, title]);
  // Settled by its words, not its identity: a new object each render would never settle.
  const settledKey = useSettled(JSON.stringify(built));
  const settled = useMemo(() => JSON.parse(settledKey) as typeof built, [settledKey]);
  const dated = settled.ok && (settled.rule.mode === 'once' || settled.rule.mode === 'repeats');
  const preview = useQuery(
    trpc.dates.preview.queryOptions(
      { projectId: project?.id ?? '', rule: (settled.ok ? settled.rule : null) as RuleInput },
      { enabled: !!project && dated, placeholderData: (prev) => prev },
    ),
  );

  const error = (p: RuleProblem | RuleProblem[]) => (problem && ([] as RuleProblem[]).concat(p).includes(problem) ? r.errors[problem] : null);
  const anchors = (items.data ?? []).filter((i) => i.kind === 'milestone' || i.kind === 'deliverable');
  const criteria = (items.data ?? []).filter((i) => i.kind === 'acceptance_criterion');
  const tasks = (plan.data?.tasks ?? []).filter((x) => !taskFilter.trim() || x.name.toLowerCase().includes(taskFilter.trim().toLowerCase()));
  const chosenTask = plan.data?.tasks.find((x) => x.id === form.anchorTaskId);
  const shownTasks = [...(chosenTask && !tasks.includes(chosenTask) ? [chosenTask] : []), ...tasks].slice(0, 8);

  return (
    <>
      <TextField label={r.label} value={form.label} onChangeText={(label) => set({ label })} maxLength={200} error={error('label')} />
      <ChipRow label={r.owedBy} value={form.owedBy} options={SIDES.map((s) => ({ value: s, label: r.sides[s] }))} onChange={(owedBy) => set({ owedBy })} error={error('owedBy')} />
      <ChipRow
        label={r.mode}
        value={form.mode}
        options={MODES.map((m) => ({ value: m, label: r.modes[m] }))}
        onChange={(mode) => set({ mode, unit: mode !== 'on_event' && form.unit === 'hours' ? null : form.unit })}
        error={error('mode')}
      />

      {form.mode === 'once' ? (
        <>
          <NumberStepper label={r.offset} value={form.offsetN} onChange={(offsetN) => set({ offsetN })} help={r.offsetOnDay} error={error(['offset', 'hours'])} />
          <ChipRow label={r.unit} value={form.unit} options={ONCE_UNITS.map((u) => ({ value: u, label: r.units[u] }))} onChange={(unit) => set({ unit })} error={error('unit')} />
          <ChipRow label={r.direction} value={form.direction} options={(['before', 'after'] as const).map((d) => ({ value: d, label: r.directions[d] }))} onChange={(direction) => set({ direction })} error={error('direction')} />
          <ChipRow label={r.anchor} value={form.anchorKind} options={ANCHOR_KINDS.map((k) => ({ value: k, label: r.anchorKinds[k] }))} onChange={(anchorKind) => set({ anchorKind })} />
          {form.anchorKind === 'fact' ? (
            <AnchorFacts anchors={anchors} loading={items.isPending} value={form.anchorFactId} onChange={(anchorFactId) => set({ anchorFactId })} matched={!!anchorMatched && form.anchorFactId === initial.anchorFactId} />
          ) : null}
          {form.anchorKind === 'task_start' || form.anchorKind === 'task_finish' ? (
            <View style={{ gap: space[2] }}>
              <TextField label={r.anchorTaskFilter} value={taskFilter} onChangeText={setTaskFilter} />
              {plan.isPending ? (
                <Skeleton width="60%" />
              ) : shownTasks.length === 0 ? (
                <Text variant="footnote" tone="muted">
                  {r.noTasks}
                </Text>
              ) : (
                <RadioGroup label={r.anchorTask} value={form.anchorTaskId} options={shownTasks.map((x) => ({ value: x.id, label: x.name }))} onChange={(anchorTaskId) => set({ anchorTaskId })} />
              )}
            </View>
          ) : null}
          {form.anchorKind === 'date' ? <DateField label={r.anchorOn} value={form.anchorOn} onChangeText={(anchorOn) => set({ anchorOn })} error={error('anchorDate')} /> : null}
          <Problem text={error('anchor')} />
        </>
      ) : null}

      {form.mode === 'repeats' ? (
        <>
          <NumberStepper label={r.every} value={form.everyN} min={1} onChange={(everyN) => set({ everyN })} error={error('every')} />
          <ChipRow label={r.unit} value={form.everyUnit} options={(['weeks', 'months'] as const).map((u) => ({ value: u, label: r.everyUnits[u] }))} onChange={(everyUnit) => set({ everyUnit })} error={error('everyUnit')} />
          <DateField label={r.firstOn} value={form.firstOn} onChangeText={(firstOn) => set({ firstOn })} error={error('firstOn')} />
          <DateField label={r.untilOn} value={form.untilOn} onChangeText={(untilOn) => set({ untilOn })} error={error('untilOn')} />
        </>
      ) : null}

      {form.mode === 'on_event' ? (
        <>
          <RadioGroup label={r.event} value={form.event} options={DUE_EVENTS.map((e) => ({ value: e, label: r.events[e] }))} onChange={(event) => set({ event })} error={error('event')} />
          <NumberStepper label={r.offset} value={form.offsetN} onChange={(offsetN) => set({ offsetN })} error={error('offset')} />
          <ChipRow label={r.unit} value={form.unit} options={EVENT_UNITS.map((u) => ({ value: u, label: r.units[u] }))} onChange={(unit) => set({ unit })} error={error('unit')} />
          {form.event === 'delivery' ? (
            <>
              <View style={{ gap: space[2] }}>
                <FieldLabel>{r.silence}</FieldLabel>
                <Segmented
                  label={r.silence}
                  value={form.onSilence}
                  onChange={(onSilence) => set({ onSilence })}
                  segments={(['nothing', 'deemed_accepted'] as const).map((s) => ({ value: s, label: r.silenceOptions[s] }))}
                />
              </View>
              {form.onSilence === 'deemed_accepted' ? (
                <View style={{ gap: space[2] }}>
                  <Text variant="footnote" tone="muted">
                    {r.silenceClauseHint}
                  </Text>
                  {items.isPending ? (
                    <Skeleton width="60%" />
                  ) : criteria.length === 0 ? (
                    <Text variant="footnote" tone="muted">
                      {r.noSilenceClauses}
                    </Text>
                  ) : (
                    <RadioGroup
                      label={r.silenceClause}
                      value={form.silenceFactId}
                      options={criteria.map((c) => ({ value: c.id, label: itemTitle({ kind: c.kind, fields: c.fields } as AnyItem), hint: clauseOf(c, t.m) }))}
                      onChange={(silenceFactId) => set({ silenceFactId })}
                      error={error('silenceClause')}
                    />
                  )}
                </View>
              ) : null}
            </>
          ) : null}
        </>
      ) : null}

      {form.mode && form.mode !== 'ongoing' ? <RemindStepper value={form.remindDays} onChange={(remindDays) => set({ remindDays })} /> : null}
      <Preview built={settled} preview={preview} />
    </>
  );
}

/** "Clause 5.3", from the first quote that names one. */
function clauseOf(item: Items[number], m: ReturnType<typeof useTheme>['m']): string | undefined {
  const ref = item.citations.find((c) => c.clauseRef)?.clauseRef;
  return ref ? interpolate(m.dates.source.clause, { clause: ref }) : undefined;
}

function AnchorFacts({ anchors, loading, value, onChange, matched }: { anchors: Items; loading: boolean; value: string | null; onChange: (id: string) => void; matched: boolean }) {
  const t = useTheme();
  const r = t.m.dates.rule;
  if (loading) return <Skeleton width="60%" />;
  if (anchors.length === 0) {
    return (
      <Text variant="footnote" tone="muted">
        {r.noAnchorFacts}
      </Text>
    );
  }
  return (
    <View style={{ gap: space[1] }}>
      <RadioGroup
        label={r.anchorFact}
        value={value}
        options={anchors.map((a) => {
          const item = { kind: a.kind, fields: a.fields } as AnyItem;
          const date = item.kind === 'milestone' ? item.fields.date : item.kind === 'deliverable' ? item.fields.dueDate : null;
          return {
            value: a.id,
            label: itemTitle(item),
            hint: date ? interpolate(r.factDate, { date: occurrenceWords(t.locale, t.m, { on: date, candidates: null, nonWorking: false }) ?? date }) : r.factNoDate,
          };
        })}
        onChange={onChange}
      />
      {matched ? (
        <Text variant="caption" tone="muted">
          {r.anchorMatched}
        </Text>
      ) : null}
    </View>
  );
}

/** The reminder starts this many working days before the date. */
function RemindStepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const t = useTheme();
  const r = t.m.dates.rule;
  return (
    <View style={{ gap: space[2] }}>
      <FieldLabel>{r.remind}</FieldLabel>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        <IconButton icon={MinusIcon} label={r.remindFewer} filled disabled={value <= 0} onPress={() => onChange(Math.max(0, value - 1))} />
        <Text variant="body" tabular aria-live="polite" style={{ flex: 1 }}>
          {value === 0 ? r.remindOnDay : pluralise(t.locale, r.remindDays, value)}
        </Text>
        <IconButton icon={PlusIcon} label={r.remindMore} filled disabled={value >= 60} onPress={() => onChange(Math.min(60, value + 1))} />
      </View>
    </View>
  );
}

/** What the preview waits for: the kind of date, a unit or direction still to choose, or what the date counts from. */
function previewWaits(r: ReturnType<typeof useTheme>['m']['dates']['rule'], problem: RuleProblem): string {
  if (problem === 'mode') return r.previewMode;
  if (problem === 'unit' || problem === 'direction' || problem === 'everyUnit') return r.errors[problem];
  return r.previewNone;
}

function Preview({ built, preview }: { built: ReturnType<typeof ruleFromForm>; preview: { isPending: boolean; isError: boolean; error: unknown; data: Proposal['preview'] | undefined } }) {
  const t = useTheme();
  const r = t.m.dates.rule;
  let body: ReactNode;
  if (!built.ok) body = <Text variant="footnote" tone="muted">{previewWaits(r, built.problem)}</Text>;
  else if (built.rule.mode === 'ongoing') body = <Text variant="footnote" tone="muted">{r.previewAlways}</Text>;
  else if (built.rule.mode === 'on_event') body = <Text variant="footnote" tone="muted">{built.rule.offset?.unit === 'hours' ? r.previewHours : r.previewEvent}</Text>;
  else if (preview.isPending) body = <Spinner />;
  else if (preview.isError) body = <Text variant="footnote" tone="danger">{livingErrorText(t, preview.error)}</Text>;
  else if (!preview.data || preview.data.length === 0) body = <Text variant="footnote" tone="muted">{r.previewNone}</Text>;
  else {
    body = (
      <View role="list" style={{ gap: space[2] }}>
        {preview.data.map((o, i) => (
          <View key={`${o.on}-${i}`} role="listitem" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
            <Text variant="footnote" weight="500">
              {occurrenceWords(t.locale, t.m, o) ?? ''}
            </Text>
            {o.state === 'passed' || o.state === 'earlier' ? <Tag label={r.previewPassed} outline /> : null}
          </View>
        ))}
      </View>
    );
  }
  return (
    <View role="region" aria-label={r.preview} aria-live="polite" style={{ gap: space[2], padding: space[4], borderRadius: radius.m, backgroundColor: t.c.surface }}>
      <Text variant="caption" weight="600" tone="muted">
        {r.preview}
      </Text>
      {body}
    </View>
  );
}

/** What the contract says, and what code could not read or found in conflict. */
export function ProposalNotes({ quotes, unread, conflict, notice }: { quotes: Proposal['quotes'] | null; unread: readonly string[]; conflict: Proposal['proposal']['conflict']; notice: Proposal['proposal']['notice'] }) {
  const t = useTheme();
  const r = t.m.dates.rule;
  return (
    <View style={{ gap: space[3] }}>
      {quotes ? (
        <View style={{ gap: space[2] }}>
          <FieldLabel>{r.quoteTitle}</FieldLabel>
          {quotes.length > 0 ? (
            <PassageList citations={quotes} />
          ) : (
            <Text variant="footnote" tone="muted">
              {r.noQuote}
            </Text>
          )}
        </View>
      ) : null}
      {conflict ? (
        <Notice tone="warning">{conflict === 'notice_period_differs' ? interpolate(r.conflicts.notice_period_differs, { days: String(notice?.days ?? '') }) : r.conflicts.word_digit_mismatch}</Notice>
      ) : null}
      {!conflict && notice?.fits === 'matches' ? <Notice>{interpolate(r.noticeMatches, { days: String(notice.days) })}</Notice> : null}
      {unread.length > 0 ? (
        <View role="note" style={{ gap: space[1], padding: space[3], borderRadius: radius.s, backgroundColor: t.c.surface, borderStartWidth: 3, borderStartColor: t.c.amber }}>
          <Text variant="footnote" weight="600">
            {r.couldNotRead}
          </Text>
          {unread.map((u, i) => (
            <Text key={`${u}-${i}`} variant="footnote" autoDirection>
              {`“${u}”`}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * A rule for a confirmed obligation or deliverable: new from code's proposal, or the rule as it was
 * confirmed when it is changed or put back on the calendar.
 */
export function FactRuleSheet({
  factId,
  label,
  ruleId,
  version,
  existing,
  issueIds = [],
  onClose,
}: {
  factId: string;
  label: string;
  ruleId?: string;
  version?: number;
  existing?: DueRule;
  /** Open issues the date relies on: their notice shows here too, so it is read before the rule is confirmed. */
  issueIds?: readonly string[];
  onClose: () => void;
}) {
  const t = useTheme();
  const trpc = useTRPC();
  const { project } = useSession();
  const proposal = useQuery(trpc.dates.propose.queryOptions({ projectId: project?.id ?? '', factId }, { enabled: !!project }));
  const title = interpolate(existing ? t.m.dates.rule.editTitle : t.m.dates.rule.newTitle, { label });
  const p = proposal.data;
  return (
    <RuleEditor
      title={title}
      description={existing ? undefined : t.m.dates.rule.shared}
      initial={p ? formFromRule(existing ?? p.proposal.rule, label) : null}
      pending={
        proposal.isError ? (
          <ErrorState message={livingErrorText(t, proposal.error)} onRetry={() => void proposal.refetch()} />
        ) : (
          <View style={{ gap: space[3] }} aria-busy>
            <Skeleton width="70%" />
            <Skeleton height={80} />
            <Skeleton width="40%" />
          </View>
        )
      }
      base={{ source: 'fact', factId }}
      ruleId={ruleId}
      version={version}
      anchorMatched={!!p && !existing && p.proposal.anchorMatched === 'exact_title'}
      top={
        <>
          {issueIds.length > 0 ? <IssueNotice ids={issueIds} /> : null}
          {p ? <ProposalNotes quotes={p.quotes} unread={existing ? [] : p.proposal.unread} conflict={existing ? null : p.proposal.conflict} notice={existing ? null : p.proposal.notice} /> : null}
        </>
      }
      onClose={onClose}
    />
  );
}

/** Changes a confirmed rule. One from a fact shows the fact's quote again; one added by hand or from a clause has its fields only. */
export function EditRuleSheet({ rule, version, issueIds = [], onClose }: { rule: DueRule; version: number; issueIds?: readonly string[]; onClose: () => void }) {
  const t = useTheme();
  if (rule.source === 'fact' && rule.fact) return <FactRuleSheet factId={rule.fact.id} label={rule.label} ruleId={rule.id} version={version} existing={rule} issueIds={issueIds} onClose={onClose} />;
  return (
    <RuleEditor
      title={interpolate(t.m.dates.rule.editTitle, { label: rule.label })}
      top={issueIds.length > 0 ? <IssueNotice ids={issueIds} /> : undefined}
      initial={formFromRule(rule, rule.label)}
      base={{ source: rule.source, factId: null }}
      ruleId={rule.id}
      version={version}
      onClose={onClose}
    />
  );
}
