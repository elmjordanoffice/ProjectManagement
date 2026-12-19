/**
 * A scenario, /plan/what-if/[scenario] ("new" for one not kept yet) (docs/foresight.md sections 6.1 to
 * 6.7): its changes, each with its controls, and its results with the plan as it is beside them. While
 * a control moves the app works the result out from the plan it holds, so the first sentence follows
 * the finger; once the control rests for 400 ms the server's result replaces it. On a desktop the
 * changes sit on the start side and the results on the other; a tablet upright stacks them; on a phone
 * the first sentence is pinned under the header, one card per change, and the full result opens as a
 * sheet. Nothing changes in the plan until a manager applies it; applying writes the Schedule and the
 * calendar as one change, with undo on the scenario and in the Schedule's own undo. The forecast's
 * chances replay the Schedule once for each stretch's pace, so the app does not work them out while a
 * control moves: they come with the server's result once it rests. A kept scenario, applied or not, can
 * be removed from the list; what it applied stays in the Schedule.
 */
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { interpolate, pluralise } from '@almodeer/i18n';
import { APPLIES_TO_SCHEDULE, WHAT_IF_CHANGE_KINDS, WHAT_IF_LIMITS, workOutPlanAsIs, workOutScenario, type WhatIfBase, type WhatIfChange } from '@almodeer/domain';
import { space } from '@almodeer/tokens';
import { DetailLine } from '../commitments/DetailLine';
import { useTRPCClient } from '../lib/trpc';
import { useManagesProject } from '../money/data';
import { usePlanActions } from '../plan/actions';
import { day } from '../plan/format';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ConfirmDialog, Divider, ErrorState, MenuItem, PageBack, PageHeader, PageSkeleton, Sheet, Text, TextField, useToast, web } from '../ui';
import { TrashIcon } from '../ui/icons';
import { MoreActions } from '../ui/MoreActions';
import { BaseToggle, ChangeCard, missingFor, newChange } from './ChangeCard';
import { useRefreshWhatIf, useScenario, useServerResult, whatIfErrorText, type ScenarioPage } from './data';
import { Results } from './Results';
import { stateLine } from './WhatIfScreen';
import { presetFrom, type Preset } from './preset';
import { changeLine, changeRequestText, refusal, resultSentence } from './words';

export default function ScenarioScreen() {
  const t = useTheme();
  const router = useRouter();
  const manages = useManagesProject();
  const { scenario, ...params } = useLocalSearchParams<{ scenario: string; name?: string; change?: string; task?: string; entry?: string; on?: string; base?: string; rehearsal?: string }>();
  const id = scenario && scenario !== 'new' ? scenario : null;
  const page = useScenario(id);
  if (!manages) return <Redirect href={'/plan' as Href} />;
  const back = <PageBack label={t.m.whatIf.back} onPress={() => router.push('/plan/what-if' as Href)} style={{ marginBottom: space[3] }} />;
  if (page.isPending) return <PageSkeleton rows={5} />;
  if (!page.data) {
    return (
      <View>
        {back}
        <ErrorState message={whatIfErrorText(t, page.error)} onRetry={() => void page.refetch()} />
      </View>
    );
  }
  // A new page for each scenario, so what was typed for one never shows on another.
  // A new scenario may start with one change set from its address, as the rehearsal room's "Try it in the time machine" opens it.
  const preset = page.data.scenario ? null : presetFrom(params, page.data.plan);
  return <Scenario key={page.data.scenario?.id ?? 'new'} page={page.data} back={back} preset={preset} />;
}

function Scenario({ page, back, preset }: { page: ScenarioPage; back: React.ReactNode; preset: Preset | null }) {
  const t = useTheme();
  const m = t.m.whatIf;
  const phone = t.layout === 'phone';
  const wide = t.layout === 'desktop' || (t.layout === 'tablet' && t.width > t.height);
  const router = useRouter();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshWhatIf();
  const actions = usePlanActions();
  const { project } = useSession();
  const plan = page.plan;
  const kept = page.scenario;
  const [name, setName] = useState(kept?.name ?? preset?.name ?? '');
  const [changes, setChanges] = useState<WhatIfChange[]>(kept?.changes ?? preset?.changes ?? []);
  const [base, setBase] = useState<WhatIfBase>(kept?.base ?? preset?.base ?? 'plan');
  const [adding, setAdding] = useState(false);
  const [applying, setApplying] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  // Keep the page's figures in step with what was kept, once it has been saved again elsewhere on the page.
  useEffect(() => {
    if (kept) {
      setName(kept.name);
      setChanges(kept.changes);
      setBase(kept.base);
    }
  }, [kept?.version]);

  // The plan as it is, worked out once; each move of a control works out one Schedule more, in the app,
  // without the chances, which the server's result brings once the control rests. Until then the page's
  // own result gives them while the changes are still those it was opened with.
  const asIs = useMemo(() => workOutPlanAsIs(plan), [plan]);
  const local = useMemo(() => workOutScenario(plan, changes, base, asIs, { chances: false }), [plan, changes, base, asIs]);
  const server = useServerResult(changes, base, true);
  const opened = JSON.stringify([kept?.changes ?? [], kept?.base ?? 'plan']) === JSON.stringify([changes, base]);
  const result = server.fresh && server.data ? server.data : { ...local, chances: opened ? page.result.chances : null };
  const sentence = resultSentence(m, t.locale, result);

  const dirty = !kept || kept.name !== name.trim() || JSON.stringify(kept.changes) !== JSON.stringify(changes) || kept.base !== base;
  const applied = kept?.state === 'applied';
  const applies = changes.some((c) => APPLIES_TO_SCHEDULE.has(c.kind));
  const scope = changes.some((c) => c.kind === 'defer');
  const cost = changes.some((c) => c.kind === 'cost');

  const save = useMutation({
    mutationFn: () =>
      // A scenario tried from the rehearsal room is kept on the answer that opened it, the first time it is saved.
      client.whatIf.save.mutate({ projectId: project!.id, id: kept?.id ?? null, version: kept?.version ?? null, name: name.trim(), changes, base, rehearsalItemId: kept ? null : (preset?.rehearsal ?? null) }),
    onSuccess: async (row) => {
      toast.success(m.page.saved);
      setRefused(null);
      await refresh();
      if (!kept) router.replace(`/plan/what-if/${row.id}` as Href);
    },
    onError: (e) => toast.error(whatIfErrorText(t, e)),
  });

  const apply = async () => {
    if (!kept) return;
    const done = await actions.applyScenario(kept.id, kept.version);
    setApplying(false);
    if (!done) {
      // Refused before it was tried, as saved over since: the page reads the scenario again.
      await refresh();
      return;
    }
    if (!done.ok) {
      setRefused(refusal(m, t.locale, done.changed, plan, 'apply'));
      await refresh();
      return;
    }
    setRefused(null);
    toast.success(m.apply.done, { label: m.apply.undo, run: done.saved.undo });
    await refresh();
  };

  const remove = useMutation({
    mutationFn: () => client.whatIf.remove.mutate({ projectId: project!.id, id: kept!.id }),
    onSuccess: async () => {
      toast.success(m.list.removed);
      setRemoving(false);
      await refresh();
      router.replace('/plan/what-if' as Href);
    },
    onError: (e) => toast.error(whatIfErrorText(t, e)),
  });

  const undo = useMutation({
    mutationFn: () => client.whatIf.undo.mutate({ projectId: project!.id, id: kept!.id }),
    onSuccess: async (r) => {
      if (r.ok) {
        toast.success(m.apply.undone);
        setRefused(null);
      } else setRefused(refusal(m, t.locale, r.changed, plan, 'undo'));
      await refresh();
    },
    onError: (e) => toast.error(whatIfErrorText(t, e)),
  });

  const draftChange = useMutation({
    mutationFn: () =>
      client.changes.record.mutate({
        projectId: project!.id,
        request: changeRequestText(m, t.locale, name.trim() || m.page.newTitle, changes, plan, result, plan.today),
        receivedOn: plan.today,
        fromPersonId: null,
        origin: 'our_side',
        language: t.locale,
      }),
    onSuccess: (r) => {
      toast.success(m.own.drafted);
      router.push(`/plan/scope/changes/${r.id}` as Href);
    },
    onError: (e) => toast.error(whatIfErrorText(t, e)),
  });

  const add = (kind: WhatIfChange['kind']) => {
    const c = newChange(kind, plan);
    setAdding(false);
    if (c) setChanges((list) => [...list, c]);
  };

  const changeCards = (
    <View style={{ gap: space[4] }}>
      <TextField label={m.page.name} value={name} onChangeText={setName} placeholder={m.page.namePlaceholder} maxLength={WHAT_IF_LIMITS.nameLength} />
      <BaseToggle value={base} pace={!!plan.pace} onChange={setBase} />
      <Text variant="headline" level={2}>
        {m.page.changes}
      </Text>
      {changes.length === 0 ? (
        <Text variant="footnote" tone="muted">
          {m.page.noChange}
        </Text>
      ) : null}
      {changes.map((c, i) => (
        <ChangeCard
          key={i}
          index={i}
          change={c}
          plan={plan}
          onChange={(next) => setChanges((list) => list.map((x, j) => (j === i ? next : x)))}
          onRemove={() => setChanges((list) => list.filter((_x, j) => j !== i))}
        />
      ))}
      <View style={{ flexDirection: 'row' }}>
        <Button label={m.page.addChange} variant="secondary" disabled={changes.length >= WHAT_IF_LIMITS.changes} onPress={() => setAdding(true)} />
      </View>
      {changes.length >= WHAT_IF_LIMITS.changes ? (
        <Text variant="caption" tone="muted">
          {m.page.tooManyChanges}
        </Text>
      ) : null}
    </View>
  );

  const ownRoutes = (
    <View style={{ gap: space[3] }}>
      {scope ? (
        <Card tone="plain" padding={space[4]}>
          <View style={{ gap: space[2] }}>
            <Text variant="footnote">{m.own.scope}</Text>
            <View style={{ flexDirection: 'row' }}>
              <Button label={m.own.draftChange} variant="secondary" loading={draftChange.isPending} onPress={() => draftChange.mutate()} />
            </View>
          </View>
        </Card>
      ) : null}
      {cost ? (
        <Card tone="plain" padding={space[4]}>
          <View style={{ gap: space[2] }}>
            <Text variant="footnote">{m.own.cost}</Text>
            <View style={{ flexDirection: 'row' }}>
              <Button label={m.own.addToBudget} variant="secondary" onPress={() => router.push('/plan/budget' as Href)} />
            </View>
          </View>
        </Card>
      ) : null}
      <Text variant="caption" tone="muted">
        {m.own.baseline}
      </Text>
    </View>
  );

  const actionsRow = (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
      {applied ? (
        <Button label={m.apply.undo} variant="secondary" loading={undo.isPending} onPress={() => undo.mutate()} />
      ) : (
        <>
          <Button label={m.page.save} variant={dirty ? 'primary' : 'secondary'} disabled={!dirty || !name.trim()} loading={save.isPending} onPress={() => save.mutate()} />
          {kept?.state === 'draft' && applies && !dirty ? <Button label={m.apply.action} variant="secondary" onPress={() => setApplying(true)} /> : null}
        </>
      )}
    </View>
  );

  // Its state is the header's line; here, what can be done about it. Undone, a scenario is applied again
  // only once worked out again, on the plan as the undo left it.
  const status =
    kept && (kept.stale || kept.state === 'undone') && !applied ? (
      <View style={{ flexDirection: 'row' }}>
        <Button label={m.states.workAgain} variant="secondary" size="small" disabled={!name.trim()} onPress={() => save.mutate()} />
      </View>
    ) : null;

  const answer = (
    <View style={{ gap: space[1] }} aria-live="polite">
      <Text variant={phone ? 'headline' : 'title2'} level={2} testID="scenario-sentence" autoDirection>
        {sentence}
      </Text>
      <Text variant="caption" tone="muted">
        {server.fresh ? m.page.fromServer : m.page.nothingChanges}
      </Text>
      {result.skipped.length > 0 ? (
        <Text variant="caption" tone="muted">
          {pluralise(t.locale, m.page.skipped, result.skipped.length)}
        </Text>
      ) : null}
    </View>
  );

  const preview = (
    <Sheet
      open={applying}
      onClose={() => setApplying(false)}
      title={m.apply.title}
      description={m.apply.body}
      bodyFocusable
      footer={
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: space[2] }}>
          <Button label={t.m.common.cancel} variant="quiet" onPress={() => setApplying(false)} />
          <Button label={m.apply.confirm} variant="primary" onPress={() => void apply()} />
        </View>
      }
    >
      <ApplyPreview page={page} result={result} changes={changes} />
    </Sheet>
  );

  const addSheet = (
    <Sheet open={adding} onClose={() => setAdding(false)} title={m.page.addChange}>
      <View role="menu" aria-label={m.page.addChange}>
        {WHAT_IF_CHANGE_KINDS.map((kind) => {
          const possible = newChange(kind, plan) !== null;
          return (
            <View key={kind}>
              <MenuItem label={m.kinds[kind]} onPress={() => (possible ? add(kind) : undefined)} />
              {!possible ? (
                <Text variant="caption" tone="muted" style={{ paddingHorizontal: space[2], marginBottom: space[2] }}>
                  {missingFor(kind, m)}
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>
    </Sheet>
  );

  const header = (
    <PageHeader
      fact={kept ? stateLine(t, kept) : m.page.question}
      title={kept?.name ?? m.page.newTitle}
      action={
        kept ? <MoreActions label={m.page.removeFromList} actions={[{ key: 'remove', label: m.page.removeFromList, icon: TrashIcon, destructive: true, onPress: () => setRemoving(true) }]} /> : undefined
      }
    />
  );
  const removeDialog = kept ? (
    <ConfirmDialog
      open={removing}
      title={interpolate(m.page.removeTitle, { name: kept.name })}
      body={applied ? m.page.removeApplied : m.page.removeDraft}
      confirmLabel={m.page.removeFromList}
      destructive
      busy={remove.isPending}
      onConfirm={() => remove.mutate()}
      onCancel={() => setRemoving(false)}
    />
  ) : null;

  if (phone) {
    return (
      <View>
        {back}
        {header}
        {/* The first sentence stays under the header while the person drags (section 3.4). */}
        <View style={[{ top: 0, zIndex: 2, backgroundColor: t.c.canvas, paddingVertical: space[2], marginBottom: space[3], gap: space[2] }, web({ position: 'sticky' })]}>
          {answer}
          <View style={{ flexDirection: 'row' }}>
            <Button label={m.page.showResult} variant="quiet" size="small" onPress={() => setShowResult(true)} />
          </View>
        </View>
        <View style={{ gap: space[5] }}>
          {status}
          {refused ? <Refused text={refused} /> : null}
          {changeCards}
          {ownRoutes}
          {actionsRow}
        </View>
        <Sheet open={showResult} onClose={() => setShowResult(false)} title={m.page.result} detent="full">
          <View style={{ gap: space[4] }}>
            {answer}
            <Results plan={plan} result={result} />
          </View>
        </Sheet>
        {preview}
        {addSheet}
        {removeDialog}
      </View>
    );
  }

  return (
    <View>
      {back}
      {header}
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: space[8], alignItems: 'flex-start' }}>
        <View style={{ width: wide ? 400 : '100%', gap: space[5] }}>
          {status}
          {changeCards}
          {ownRoutes}
          {actionsRow}
          {refused ? <Refused text={refused} /> : null}
        </View>
        <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%', gap: space[5] }}>
          {answer}
          <Divider />
          <Results plan={plan} result={result} />
        </View>
      </View>
      {preview}
      {addSheet}
      {removeDialog}
    </View>
  );
}

function Refused({ text }: { text: string }) {
  return (
    <Card tone="plain" padding={space[4]}>
      <Text variant="footnote" role="alert" testID="apply-refused">
        {text}
      </Text>
    </Card>
  );
}

/** What applying writes: every task with new dates and the deadlines then missed, as Plan → Schedule's preview reads (section 6.7). */
function ApplyPreview({ page, result, changes }: { page: ScenarioPage; result: ReturnType<typeof workOutScenario>; changes: readonly WhatIfChange[] }) {
  const t = useTheme();
  const m = t.m.whatIf;
  const d = (iso: string) => day(t.locale, iso, 'medium');
  const moved = result.tasks.filter((x) => x.start !== x.asIsStart || x.finish !== x.asIsFinish);
  const missed = moved.filter((x) => x.deadline && x.finish > x.deadline && x.asIsFinish <= x.deadline);
  const calendar = changes.some((c) => c.kind === 'daysOff' || c.kind === 'weekdays');
  return (
    <View style={{ gap: space[4] }}>
      <Text variant="footnote" tone="muted">
        {changes
          .filter((c) => APPLIES_TO_SCHEDULE.has(c.kind))
          .map((c) => changeLine(m, t.locale, c, page.plan))
          .join(t.locale === 'ar' ? '؛ ' : '; ')}
      </Text>
      {calendar ? <Text variant="footnote">{m.apply.calendar}</Text> : null}
      <Text variant="headline" level={3}>
        {`${m.apply.moved} (${moved.length})`}
      </Text>
      {moved.length === 0 ? (
        <Text variant="footnote" tone="muted">
          {m.apply.noneMoved}
        </Text>
      ) : (
        moved.map((x) => (
          <View key={x.taskId} style={{ gap: 2 }} testID="apply-task">
            <Text variant="footnote" weight="600" autoDirection>
              {x.name}
            </Text>
            <DetailLine variant="caption" parts={[interpolate(t.m.plan.moveTaskRow, { before: d(x.asIsFinish), after: d(x.finish) })]} />
          </View>
        ))
      )}
      {missed.length > 0 ? (
        <View style={{ gap: space[2] }}>
          <Text variant="headline" level={3}>
            {m.apply.missed}
          </Text>
          {missed.map((x) => (
            <DetailLine key={x.taskId} parts={[x.name, { text: interpolate(t.m.plan.moveMissedRow, { deadline: d(x.deadline!), finish: d(x.finish) }), late: true }]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}
