/**
 * A scenario, /plan/what-if/[scenario] ("new" for one not kept yet) (docs/foresight.md sections 6.1 to
 * 6.7): its changes, each with its controls, and its results with the plan as it is beside them, the
 * key date drawn against the contract date under the first sentence. While a control moves the app
 * works the result out from the plan it holds, so the first sentence follows the finger; once the
 * control rests for 400 ms the server's result replaces it, and the sentence is read out then. On a
 * desktop the changes sit on the start side and the results on the other; a tablet upright stacks them;
 * on a phone the first sentence is pinned under the header in a card, one card per change, and the full
 * result opens as a sheet. With no change yet, nothing is worked out: the page asks for one.
 *
 * Nothing changes in the plan until a manager applies it. A scenario worked out before the plan
 * changed shows its figures dimmed, marked as worked out again and not kept, and offers no Apply until
 * it is worked out again. Applied, the scenario is a record of what was applied, frozen then: a banner
 * at the top says when and by whom, with Undo; its changes read as lines, and its result is the one
 * worked out when it was applied, never worked out again.
 *
 * The forecast's chances replay the Schedule once for each stretch's pace, so the app does not work
 * them out while a control moves: they come with the server's result once it rests. A kept scenario,
 * applied or not, can be removed from the list; what it applied stays in the Schedule.
 */
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { clauseLabel, interpolate, pluralise } from '@almodeer/i18n';
import { APPLIES_TO_SCHEDULE, WHAT_IF_CHANGE_KINDS, WHAT_IF_LIMITS, workOutPlanAsIs, workOutScenario, type WhatIfApplied, type WhatIfBase, type WhatIfChange, type WhatIfResult } from '@almodeer/domain';
import { radius, space } from '@almodeer/tokens';
import { DetailLine } from '../commitments/DetailLine';
import { useUnderBar } from '../kit/frame/room';
import { useTRPCClient } from '../lib/trpc';
import { useManagesProject } from '../money/data';
import { usePlanActions } from '../plan/actions';
import { day, personName } from '../plan/format';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ConfirmDialog, Divider, ErrorState, MenuItem, PageBack, PageHeader, Sheet, Text, TextField, useBarActions, useToast, web } from '../ui';
import { DotsThreeIcon, TrashIcon } from '../ui/icons';
import { MoreActions } from '../ui/MoreActions';
import { KeyDates } from '../visuals/KeyDates';
import { BaseToggle, ChangeCard, missingFor, newChange } from './ChangeCard';
import { useRefreshWhatIf, useScenario, useServerResult, whatIfErrorText, type ScenarioPage } from './data';
import { Results, type ResultsPlan } from './Results';
import { ScenarioSkeleton } from './Skeletons';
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
  if (page.isPending) return <ScenarioSkeleton />;
  if (!page.data) {
    return (
      <View testID="what-if-error">
        {back}
        <PageHeader title={t.m.whatIf.page.question} />
        <ErrorState message={t.m.whatIf.errors.scenario} notFound={t.m.whatIf.page.notFound} notAllowed={t.m.whatIf.errors.notAllowed} onRetry={() => void page.refetch()} detail={page.error?.message} />
      </View>
    );
  }
  // A new page for each scenario, so what was typed for one never shows on another.
  if (page.data.scenario?.state === 'applied') return <Applied key={page.data.scenario.id} page={page.data} back={back} />;
  // Once the project has finished there is nothing left to try: the list says when it finished.
  if (page.data.plan.finish.finished) return <Redirect href={'/plan/what-if' as Href} />;
  // A new scenario may start with one change set from its address, as the rehearsal room's "Try it in the time machine" opens it.
  const preset = page.data.scenario ? null : presetFrom(params, page.data.plan);
  return <Scenario key={page.data.scenario?.id ?? 'new'} page={page.data} back={back} preset={preset} />;
}

/** The first sentence, the line under it and the key date drawn against the contract date (section 6.3). */
function Answer({ result, plan, caption, busy, testID }: { result: WhatIfResult; plan: { today: string }; caption: string | null; busy: boolean; testID?: string }) {
  const t = useTheme();
  const m = t.m.whatIf;
  const phone = t.layout === 'phone';
  const sentence = resultSentence(m, t.locale, result);
  return (
    // Busy while the app's own figures show, so a screen reader hears the sentence once the server's replace them.
    <View style={{ gap: space[1] }} aria-live="polite" aria-busy={busy} testID={testID}>
      <Text variant={phone ? 'headline' : 'title2'} level={2} testID="scenario-sentence" autoDirection>
        {sentence}
      </Text>
      {caption ? (
        <Text variant="caption" tone="muted">
          {caption}
        </Text>
      ) : null}
      {result.skipped.length > 0 ? (
        <Text variant="caption" tone="muted">
          {pluralise(t.locale, m.page.skipped, result.skipped.length)}
        </Text>
      ) : null}
      {phone ? null : <KeyDateVisual result={result} today={plan.today} summary={sentence} />}
    </View>
  );
}

/** The key date of the plan as it is and of the scenario, on one axis with today and the contract date. */
function KeyDateVisual({ result, today, summary }: { result: WhatIfResult; today: string; summary: string }) {
  const t = useTheme();
  const m = t.m.whatIf;
  const r = m.results;
  const k = result.key;
  return (
    <View style={{ marginTop: space[3] }}>
      <KeyDates
        rows={[
          { id: 'asIs', name: m.visual.asIs, earliest: k.asIs.earliest, likely: k.asIs.likely },
          { id: 'scenario', name: m.visual.scenario, earliest: k.dates.earliest, likely: k.dates.likely },
        ]}
        today={today}
        contract={k.contract ? { date: k.contract, source: k.source } : null}
        words={{ earliest: (date) => interpolate(r.earliest, { date }), likely: (date) => interpolate(r.likely, { date }), noLikely: r.noLikely, miss: m.visual.miss }}
        title={interpolate(m.visual.title, { key: k.name ?? r.key })}
        summary={summary}
      />
    </View>
  );
}

/** A note in a card at the top of the page: what state the scenario is in, and what can be done about it. */
function Banner({ text, children, testID }: { text: string; children?: React.ReactNode; testID?: string }) {
  return (
    <Card tone="plain" padding={space[4]}>
      <View style={{ gap: space[3] }} testID={testID}>
        <Text variant="footnote" weight="600">
          {text}
        </Text>
        {children}
      </View>
    </Card>
  );
}

function Refused({ text }: { text: string }) {
  return (
    <Text variant="footnote" tone="danger" role="alert" testID="apply-refused">
      {text}
    </Text>
  );
}

/** On a phone, the pinned strip under the header, padded and edged like a card, so the first sentence reads as a card of its own. */
function Pinned({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  const head = useUnderBar();
  return (
    // Held at the top, under a phone's bar, while the page scrolls beneath; only the card itself is opaque, so the
    // strip shows no edge of its own against the canvas.
    <View style={[{ top: head, zIndex: 2, paddingTop: space[2], paddingBottom: space[3] }, web({ position: 'sticky' })]}>
      <View style={{ backgroundColor: t.c.card, borderRadius: radius.l, borderWidth: 1, borderColor: t.c.cardEdge, padding: space[4], gap: space[2] }}>{children}</View>
    </View>
  );
}

/** "Remove from the list" in a kept scenario's header, applied or not: what it applied stays in the Schedule (section 6.7). */
function RemoveAction({ onPress }: { onPress: () => void }) {
  const m = useTheme().m.whatIf;
  return <MoreActions label={m.page.removeFromList} actions={[{ key: 'remove', label: m.page.removeFromList, icon: TrashIcon, destructive: true, onPress }]} />;
}

/**
 * Removing a kept scenario from the list, with its confirmation: its page then goes back to the list. On a phone
 * "Remove from the list" is a "⋯" in the navigation bar, as the private review's delete is, so it takes no row of
 * the page; `inBar` says the bar holds it, and the header then leaves it out.
 */
function useRemoval(kept: { id: string; name: string; state: string } | null) {
  const t = useTheme();
  const m = t.m.whatIf;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshWhatIf();
  const { project } = useSession();
  const router = useRouter();
  const [removing, setRemoving] = useState(false);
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
  const dialog = kept ? (
    <ConfirmDialog
      open={removing}
      title={interpolate(m.page.removeTitle, { name: kept.name })}
      body={kept.state === 'applied' ? m.page.removeApplied : m.page.removeDraft}
      confirmLabel={m.page.removeFromList}
      destructive
      busy={remove.isPending}
      onConfirm={() => remove.mutate()}
      onCancel={() => setRemoving(false)}
    />
  ) : null;
  const inBar = useBarActions(
    kept ? [{ key: 'more', label: m.page.removeFromList, icon: DotsThreeIcon, menu: [{ key: 'remove', label: m.page.removeFromList, onPress: () => setRemoving(true) }] }] : null,
  );
  return { ask: () => setRemoving(true), dialog, inBar };
}

/** An applied scenario: the record of what was applied, frozen then, with Undo at the top (section 6.7). */
function Applied({ page, back }: { page: ScenarioPage; back: React.ReactNode }) {
  const t = useTheme();
  const m = t.m.whatIf;
  const phone = t.layout === 'phone';
  const wide = t.layout === 'desktop' || (t.layout === 'tablet' && t.width > t.height);
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshWhatIf();
  const { project } = useSession();
  const kept = page.scenario!;
  const frozen: WhatIfApplied | null = page.applied;
  const [refused, setRefused] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);
  const undo = useMutation({
    mutationFn: () => client.whatIf.undo.mutate({ projectId: project!.id, id: kept.id }),
    onSuccess: async (r) => {
      if (r.ok) {
        toast.success(m.apply.undone);
        setRefused(null);
      } else setRefused(refusal(m, t.locale, r.changed, page.plan, 'undo'));
      await refresh();
    },
    onError: (e) => toast.error(whatIfErrorText(t, e)),
  });
  const names = frozen ? { ...frozen.names, money: frozen.money } : { ...page.plan, money: page.plan.money };
  const when = kept.applied ? day(t.locale, kept.applied.on, 'medium') : '';
  const banner = (
    <Banner text={interpolate(m.page.appliedBanner, { date: when, name: kept.applied?.by ? personName(t.locale, kept.applied.by) : '' })} testID="applied-banner">
      <View style={{ flexDirection: 'row' }}>
        <Button label={m.apply.undo} variant="secondary" loading={undo.isPending} onPress={() => undo.mutate()} />
      </View>
      {refused ? <Refused text={refused} /> : null}
    </Banner>
  );
  const changes = (
    <View style={{ gap: space[3] }}>
      <Text variant="headline" level={2}>
        {m.page.appliedChanges}
      </Text>
      <View role="list" style={{ gap: space[2] }}>
        {kept.changes.map((c, i) => (
          <Card key={i} padding={space[4]}>
            <View role="listitem" style={{ gap: space[1] }} testID="applied-change">
              <Text variant="caption" weight="600" tone="muted">
                {m.kinds[c.kind]}
              </Text>
              <Text variant="footnote" autoDirection>
                {changeLine(m, t.locale, c, names)}
              </Text>
            </View>
          </Card>
        ))}
      </View>
      <DetailLine parts={[`${m.page.base}: ${m.page.bases[kept.base]}`]} />
      <Text variant="caption" tone="muted">
        {m.own.baseline}
      </Text>
    </View>
  );
  const plan: ResultsPlan | null = frozen ? { money: frozen.money, payPeriod: frozen.payPeriod } : null;
  const answer = frozen ? <Answer result={frozen.result} plan={page.plan} caption={m.page.appliedResult} busy={false} /> : <Text variant="footnote">{m.page.appliedNotKept}</Text>;
  const removal = useRemoval(kept);
  const header = <PageHeader fact={stateLine(t, kept)} title={kept.name} action={removal.inBar ? undefined : <RemoveAction onPress={removal.ask} />} />;
  if (phone) {
    return (
      <View>
        {back}
        {header}
        <View style={{ gap: space[5] }}>
          {banner}
          {frozen ? (
            <Pinned>
              {answer}
              <View style={{ flexDirection: 'row' }}>
                <Button label={m.page.showResult} variant="quiet" size="small" onPress={() => setShowResult(true)} />
              </View>
            </Pinned>
          ) : (
            answer
          )}
          {changes}
        </View>
        {frozen && plan ? (
          <Sheet open={showResult} onClose={() => setShowResult(false)} title={m.page.result} detent="full">
            <View style={{ gap: space[4] }}>
              <KeyDateVisual result={frozen.result} today={page.plan.today} summary={resultSentence(m, t.locale, frozen.result)} />
              <Results plan={plan} result={frozen.result} readOnly />
            </View>
          </Sheet>
        ) : null}
        {removal.dialog}
      </View>
    );
  }
  return (
    <View>
      {back}
      {header}
      <View style={{ gap: space[6] }}>
        {banner}
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: space[8], alignItems: 'flex-start' }}>
          <View style={{ width: wide ? 400 : '100%', gap: space[5] }}>{changes}</View>
          <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%', gap: space[5] }}>
            {answer}
            {frozen && plan ? (
              <>
                <Divider />
                <Results plan={plan} result={frozen.result} readOnly />
              </>
            ) : null}
          </View>
        </View>
      </View>
      {removal.dialog}
    </View>
  );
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
  const removal = useRemoval(kept);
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

  const dirty = !kept || kept.name !== name.trim() || JSON.stringify(kept.changes) !== JSON.stringify(changes) || kept.base !== base;
  const applies = changes.some((c) => APPLIES_TO_SCHEDULE.has(c.kind));
  const scope = changes.some((c) => c.kind === 'defer');
  const cost = changes.some((c) => c.kind === 'cost');
  // Worked out before the plan changed, or undone: applying waits until it is worked out again on the plan as it is now.
  const stale = !!kept && (kept.stale || kept.state === 'undone');
  const empty = changes.length === 0;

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
      {/* The name wraps rather than being cut short, and says what it needs before the scenario can be kept. */}
      <TextField
        label={m.page.name}
        value={name}
        // A name is one line of words: a new line typed in it becomes a space.
        onChangeText={(text) => setName(text.replace(/\s*\n\s*/g, ' '))}
        placeholder={m.page.namePlaceholder}
        maxLength={WHAT_IF_LIMITS.nameLength}
        multiline
        numberOfLines={phone ? 2 : 1}
        help={!name.trim() && !empty ? m.page.nameNeeded : undefined}
      />
      <BaseToggle value={base} pace={!!plan.pace} onChange={setBase} />
      <Text variant="headline" level={2}>
        {m.page.changes}
      </Text>
      {empty ? (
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
        <Button label={m.page.addChange} variant={empty ? 'primary' : 'secondary'} disabled={changes.length >= WHAT_IF_LIMITS.changes} onPress={() => setAdding(true)} />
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
            <Text variant="footnote">{interpolate(m.own.scope, { clause: clauseLabel(t.locale, '10') })}</Text>
            <View style={{ flexDirection: 'row' }}>
              {/* Once the scenario is kept, drafting the change request is the page's one next step. */}
              <Button label={m.own.draftChange} variant={dirty ? 'secondary' : 'primary'} loading={draftChange.isPending} onPress={() => draftChange.mutate()} />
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

  const actionsRow = empty ? null : (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
      <Button label={m.page.save} variant={dirty ? 'primary' : 'secondary'} disabled={!dirty || !name.trim()} loading={save.isPending} onPress={() => save.mutate()} />
      {kept?.state === 'draft' && applies && !dirty && !stale ? <Button label={m.apply.action} variant="secondary" onPress={() => setApplying(true)} /> : null}
    </View>
  );

  // Worked out before the plan changed, undone, or its apply refused: what happened and what can be done about it, at the top.
  const status =
    stale || refused ? (
      <Banner
        text={kept?.state === 'undone' ? stateLine(t, kept) : interpolate(m.states.stale, { date: day(t.locale, kept?.workedOutOn ?? plan.today, 'medium') })}
        testID="stale-banner"
      >
        {refused ? <Refused text={refused} /> : null}
        <View style={{ flexDirection: 'row' }}>
          <Button label={m.states.workAgain} variant="primary" size="small" disabled={!name.trim()} loading={save.isPending} onPress={() => save.mutate()} />
        </View>
      </Banner>
    ) : null;

  const answer = empty ? (
    <Text variant={phone ? 'headline' : 'title2'} level={2} tone="muted" testID="scenario-empty">
      {m.page.addFirst}
    </Text>
  ) : (
    <Answer result={result} plan={plan} caption={stale ? m.page.staleResult : m.page.nothingChanges} busy={!server.fresh} testID="scenario-answer" />
  );
  // Worked out before the plan changed, the figures are set apart in a dashed frame, as not kept yet: they are the
  // plan's now, not the ones kept. Not faded: every word in them keeps its contrast (WCAG 1.4.3).
  const dim = stale ? { borderWidth: 1.5, borderStyle: 'dashed' as const, borderColor: t.c.controlLine, borderRadius: radius.l, padding: space[4] } : null;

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

  // Worked out before the plan changed, or undone: the banner says so, so the header says only that it is not applied.
  const header = (
    <PageHeader
      fact={kept ? (stale ? m.states.draft : stateLine(t, kept)) : m.page.question}
      title={kept?.name ?? m.page.newTitle}
      action={kept && !removal.inBar ? <RemoveAction onPress={removal.ask} /> : undefined}
    />
  );
  const removeDialog = kept ? removal.dialog : null;

  if (phone) {
    return (
      <View>
        {back}
        {header}
        <View style={{ gap: space[5] }}>
          {status}
          {/* The first sentence stays under the header while the person drags (section 3.4). */}
          <Pinned>
            <View style={dim}>{answer}</View>
            {empty ? null : (
              <View style={{ flexDirection: 'row' }}>
                <Button label={m.page.showResult} variant="quiet" size="small" onPress={() => setShowResult(true)} />
              </View>
            )}
          </Pinned>
          {changeCards}
          {ownRoutes}
          {actionsRow}
        </View>
        <Sheet open={showResult} onClose={() => setShowResult(false)} title={m.page.result} detent="full">
          <View style={[{ gap: space[4] }, dim]}>
            <KeyDateVisual result={result} today={plan.today} summary={resultSentence(m, t.locale, result)} />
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
      <View style={{ gap: space[6] }}>
        {status}
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: space[8], alignItems: 'flex-start' }}>
          <View style={{ width: wide ? 400 : '100%', gap: space[5] }}>
            {changeCards}
            {ownRoutes}
            {actionsRow}
          </View>
          <View style={[{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%', gap: space[5] }, dim]}>
            {answer}
            {empty ? null : (
              <>
                <Divider />
                <Results plan={plan} result={result} />
              </>
            )}
          </View>
        </View>
      </View>
      {preview}
      {addSheet}
      {removeDialog}
    </View>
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
