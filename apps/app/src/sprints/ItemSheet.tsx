/**
 * A backlog item's sheet (docs/delivery-and-agile.md sections 6.1, 6.2, 8.2 and 13). It leads with what
 * planning needs: the team's estimate, its sprint, its release and who does it, each changed by those
 * section 5.5 lets, an estimate, sprint or release with one tap. Then its name and acceptance criteria,
 * which the managers, the team lead and the product owner on our side change, the definition of done
 * every item meets, and its kind and epic; who it is shared with, which the project manager alone
 * changes; and the product owner's answer, with Accept and Return for the product owner, or a manager's
 * record of the client's product owner's answer. What is typed is kept by the sheet's one Save, pinned
 * at its foot. For an item imported from Jira, it shows what Jira knew of it: its key, its sprints there
 * and the day it was done there.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { ESTIMATE_BUTTONS } from '@almodeer/domain';
import { countPhrase, interpolate, isolate, jiraHistoryLines } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Divider, RadioGroup, Segmented, Sheet, Spinner, Status, Text, TextField, useToast } from '../ui';
import { sprintsErrorText, useBacklog, useItem, useRefreshSprints, type BacklogPage } from './data';
import { answerText, cardFlags, columnLabel, criteriaLines, estimateChipName, parseEstimate, releaseLabel, sprintLabel } from './words';

type Kind = 'story' | 'bug' | 'task';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space[2] }}>
      <Text variant="footnote" weight="600">
        {title}
      </Text>
      {children}
    </View>
  );
}

function Lines({ lines, empty }: { lines: readonly string[]; empty: string }) {
  if (lines.length === 0)
    return (
      <Text variant="body" tone="muted">
        {empty}
      </Text>
    );
  return (
    <View role="list" style={{ gap: space[1] }}>
      {lines.map((l, i) => (
        <Text key={i} role="listitem" variant="body" autoDirection>
          {`• ${l}`}
        </Text>
      ))}
    </View>
  );
}

/** The sheet's one Save, as its body hands it up: whether anything typed waits to be kept, and keeping it. */
interface SaveState {
  dirty: boolean;
  busy: boolean;
  run: () => void;
}

export function ItemSheet({ itemId, onClose }: { itemId: string | null; onClose: () => void }) {
  const t = useTheme();
  const loaded = useItem(itemId);
  const backlog = useBacklog();
  const data = loaded.data;
  const [save, setSave] = useState<SaveState | null>(null);
  const ready = !!data && !!backlog.data;
  return (
    <Sheet
      open={!!itemId}
      onClose={onClose}
      title={data?.item.name ?? t.m.common.loading}
      placement="end"
      width={560}
      detent="full"
      footer={ready && save ? <Button label={t.m.sprints.item.save} variant="primary" block={t.layout === 'phone'} disabled={!save.dirty} loading={save.busy} onPress={save.run} /> : undefined}
    >
      {!data || !backlog.data ? (
        <View style={{ padding: space[6], alignItems: 'center' }}>
          <Spinner />
        </View>
      ) : (
        <ItemBody key={`${data.item.id}-${data.item.version}`} page={data} backlog={backlog.data} onSaved={() => void loaded.refetch()} onSaveState={setSave} />
      )}
    </Sheet>
  );
}

function ItemBody({
  page,
  backlog,
  onSaved,
  onSaveState,
}: {
  page: NonNullable<ReturnType<typeof useItem>['data']>;
  backlog: BacklogPage;
  onSaved: () => void;
  onSaveState: (state: SaveState | null) => void;
}) {
  const t = useTheme();
  const w = t.m.sprints.item;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const { project } = useSession();
  const item = page.item;
  const can = page.can;
  const projectId = project!.id;
  const [name, setName] = useState(item.name);
  const [kind, setKind] = useState<Kind>(item.kind);
  const [epic, setEpic] = useState<string>(page.parentId && backlog.epics.some((e) => e.id === page.parentId) ? page.parentId : 'none');
  const [criteria, setCriteria] = useState(item.criteria.join('\n'));
  const [other, setOther] = useState('');
  const [reason, setReason] = useState('');
  const [returning, setReturning] = useState(false);
  useEffect(() => setReturning(false), [item.id]);
  const done = async (message: string) => {
    await refresh();
    onSaved();
    toast.success(message);
  };
  const fail = (e: unknown) => toast.error(sprintsErrorText(t, e));
  const mutate = useMutation({ mutationFn: (run: () => Promise<unknown>) => run(), onError: fail });
  const run = (fn: () => Promise<unknown>, message: string) => mutate.mutate(async () => {
    await fn();
    await done(message);
  });

  const phase = backlog.phases[0]?.id ?? null;
  const parentFor = (e: string) => (e === 'none' ? (backlog.approach === 'hybrid' ? phase : null) : e);
  const startEpic = page.parentId && backlog.epics.some((e) => e.id === page.parentId) ? page.parentId : 'none';
  const edited = can.edit && (name.trim() !== item.name || kind !== item.kind || epic !== startEpic || criteriaLines(criteria).join('\n') !== item.criteria.join('\n'));
  const typedEstimate = can.estimate && other.trim() !== '';
  // The one Save keeps what was typed: the item's own fields, then another estimate, each on the version the one before left.
  const save = () =>
    run(async () => {
      let version = item.version;
      if (edited) version = (await client.backlog.edit.mutate({ projectId, taskId: item.id, version, kind, name: name.trim(), parentId: parentFor(epic), criteria: criteriaLines(criteria) })).version;
      if (typedEstimate && otherValue !== null) await client.backlog.estimate.mutate({ projectId, taskId: item.id, version, estimate: otherValue });
    }, w.saved);
  const estimate = (value: number | null) => run(() => client.backlog.estimate.mutate({ projectId, taskId: item.id, version: item.version, estimate: value }), w.saved);
  const plan = (sprintId: string) => run(() => client.backlog.plan.mutate({ projectId, taskId: item.id, version: item.version, sprintId: sprintId === 'none' ? null : sprintId }), w.saved);
  const release = (releaseId: string) =>
    run(() => client.backlog.setRelease.mutate({ projectId, taskId: item.id, version: item.version, releaseId: releaseId === 'none' ? null : releaseId }), w.saved);
  const otherValue = parseEstimate(other);
  const flags = cardFlags(t.locale, t.m, item);
  const openSprints = backlog.sprints;
  const shares = backlog.shares.filter((s) => s.subject === 'item' && s.subjectId === item.id);
  // Hands the one Save up to the sheet's footer, which presses the latest version of it.
  const latest = useRef(save);
  latest.current = save;
  const press = useCallback(() => latest.current(), []);
  const dirty = (edited || typedEstimate) && !!name.trim() && !(typedEstimate && otherValue === null);
  const offersSave = can.edit || can.estimate;
  useEffect(() => {
    onSaveState(offersSave ? { dirty, busy: mutate.isPending, run: press } : null);
  }, [offersSave, dirty, mutate.isPending, press, onSaveState]);
  useEffect(() => () => onSaveState(null), [onSaveState]);

  return (
    <View style={{ gap: space[5] }}>
      <View style={{ gap: space[2] }}>
        <Text variant="footnote" tone="muted">
          {[t.m.agile.kinds[item.kind], item.epic ? (t.locale === 'ar' ? isolate(item.epic.name) : item.epic.name) : null, page.column ? `${w.column}: ${columnLabel(t.locale, page.column)}` : null]
            .filter(Boolean)
            .join(' · ')}
        </Text>
        {flags.length > 0 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            {flags.map((f) => (
              <Status key={f.key} tone={f.tone} label={f.label} />
            ))}
          </View>
        ) : null}
      </View>

      <Section title={w.estimate}>
        {can.estimate ? (
          <View style={{ gap: space[3] }}>
            <View role="group" aria-label={w.estimate} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
              {ESTIMATE_BUTTONS.map((n) => (
                <Button key={n} label={String(n)} size="small" variant={item.estimate === n ? 'chosen' : 'secondary'} aria-pressed={item.estimate === n} aria-label={estimateChipName(t.locale, n)} onPress={() => estimate(n)} />
              ))}
              <Button label={w.noEstimate} size="small" variant={item.estimate === null ? 'chosen' : 'secondary'} aria-pressed={item.estimate === null} onPress={() => estimate(null)} />
            </View>
            <View style={{ maxWidth: 220 }}>
              <TextField label={w.estimateOther} help={w.estimateHelp} value={other} onChangeText={setOther} keyboardType="decimal-pad" error={other.trim() && otherValue === null ? w.estimateHelp : null} />
            </View>
            <Text variant="footnote" tone="muted">
              {item.estimate === null ? w.noEstimate : interpolate(t.m.agile.backlog.estimatedPoints, { points: countPhrase(t.locale, 'points', item.estimate, 'of') })}
            </Text>
          </View>
        ) : (
          <Text variant="body">{item.estimate === null ? w.noEstimate : interpolate(t.m.agile.backlog.estimatedPoints, { points: countPhrase(t.locale, 'points', item.estimate, 'of') })}</Text>
        )}
      </Section>

      {can.plan && (item.sprint === null || openSprints.some((s) => s.id === item.sprint!.id)) ? (
        <RadioGroup<string>
          label={w.sprint}
          value={item.sprint?.id ?? 'none'}
          onChange={plan}
          options={[{ value: 'none', label: w.notInSprint }, ...openSprints.map((s) => ({ value: s.id, label: sprintLabel(t.locale, s) }))]}
        />
      ) : (
        <Section title={w.sprint}>
          <Text variant="body">{item.sprint ? sprintLabel(t.locale, item.sprint) : w.notInSprint}</Text>
        </Section>
      )}

      {can.setRelease ? (
        <RadioGroup<string>
          label={w.release}
          value={item.release?.id ?? 'none'}
          onChange={release}
          options={[{ value: 'none', label: w.noRelease }, ...backlog.releases.map((r) => ({ value: r.id, label: releaseLabel(t.locale, r) }))]}
        />
      ) : (
        <Section title={w.release}>
          <Text variant="body">{item.release ? releaseLabel(t.locale, item.release) : w.noRelease}</Text>
        </Section>
      )}

      <Section title={w.owners}>
        <Text variant="body" autoDirection>
          {item.owners.length > 0 ? item.owners.join(t.locale === 'ar' ? '، ' : ', ') : w.nobody}
        </Text>
      </Section>
      <Divider />

      {can.edit ? (
        <View style={{ gap: space[4] }}>
          <TextField label={w.name} value={name} onChangeText={setName} maxLength={300} />
          <TextField label={w.criteria} help={t.m.sprints.backlog.add.criteriaHelp} value={criteria} onChangeText={setCriteria} multiline maxLength={4000} />
        </View>
      ) : (
        <Section title={w.criteria}>
          <Lines lines={item.criteria} empty={w.noCriteria} />
        </Section>
      )}

      {page.definitionOfDone.length > 0 ? (
        <Section title={w.definitionOfDone}>
          <Lines lines={page.definitionOfDone} empty="" />
        </Section>
      ) : null}

      {can.edit ? (
        <View style={{ gap: space[4] }}>
          <View style={{ gap: space[2] }}>
            <Text variant="footnote" weight="600">
              {w.kind}
            </Text>
            <Segmented<Kind> label={w.kind} value={kind} onChange={setKind} segments={(['story', 'bug', 'task'] as const).map((k) => ({ value: k, label: t.m.agile.kinds[k] }))} />
          </View>
          <RadioGroup<string> label={w.epic} value={epic} onChange={setEpic} options={[{ value: 'none', label: w.noEpic }, ...backlog.epics.map((e) => ({ value: e.id, label: e.name }))]} />
        </View>
      ) : null}
      <Divider />

      <Section title={w.sharing}>
        {item.sharedWith.length > 0 ? (
          <Text variant="body">{item.sharedWith.join(t.locale === 'ar' ? '، ' : ', ')}</Text>
        ) : (
          <Text variant="body" tone="muted">
            {w.notShared}
          </Text>
        )}
        {can.share
          ? backlog.parties.map((p) => {
              const live = shares.find((s) => s.partyId === p.id);
              return live ? (
                <View key={p.id} style={{ alignItems: 'flex-start' }}>
                  <Button
                    label={interpolate(w.stopSharing, { party: t.locale === 'ar' ? isolate(p.name) : p.name })}
                    size="small"
                    onPress={() => run(() => client.backlog.unshare.mutate({ projectId, shareId: live.id }), interpolate(w.stoppedToast, { party: t.locale === 'ar' ? isolate(p.name) : p.name }))}
                  />
                </View>
              ) : item.sharedWith.includes(p.name) ? null : (
                <View key={p.id} style={{ alignItems: 'flex-start' }}>
                  <Button
                    label={interpolate(w.share, { party: t.locale === 'ar' ? isolate(p.name) : p.name })}
                    size="small"
                    onPress={() => run(() => client.backlog.share.mutate({ projectId, partyId: p.id, subject: 'item', id: item.id }), interpolate(w.sharedToast, { party: t.locale === 'ar' ? isolate(p.name) : p.name }))}
                  />
                </View>
              );
            })
          : null}
      </Section>
      <Divider />

      {page.jira ? (
        <>
          <Section title={t.m.jira.history.title}>
            <View testID="jira-history" style={{ gap: space[1] }}>
              {jiraHistoryLines(t.locale, page.jira).map((line) => (
                <Text key={line} variant="body" autoDirection>
                  {line}
                </Text>
              ))}
            </View>
          </Section>
          <Divider />
        </>
      ) : null}

      <Section title={w.answer.heading}>
        <Text variant="body" tone={item.answer ? undefined : 'muted'}>
          {item.answer ? answerText(t.locale, t.m, item.answer) : item.status === 'done' ? w.answer.none : w.answer.waitsForDone}
        </Text>
        {item.status === 'done' && item.answer?.outcome !== 'accepted' && (can.accept || can.recordAcceptance) ? (
          <AnswerControls
            returning={returning}
            onReturning={setReturning}
            reason={reason}
            onReason={setReason}
            busy={mutate.isPending}
            onAccept={() =>
              run(
                () =>
                  can.accept
                    ? client.backlog.accept.mutate({ projectId, taskId: item.id, outcome: 'accepted', reason: null })
                    : client.backlog.recordAcceptance.mutate({ projectId, taskId: item.id, outcome: 'accepted', reason: null, evidence: 'said_in_review', note: null }),
                can.accept ? w.answer.accepted : w.answer.recorded,
              )
            }
            onReturn={() =>
              run(
                () =>
                  can.accept
                    ? client.backlog.accept.mutate({ projectId, taskId: item.id, outcome: 'returned', reason: reason.trim() })
                    : client.backlog.recordAcceptance.mutate({ projectId, taskId: item.id, outcome: 'returned', reason: reason.trim(), evidence: 'said_in_review', note: null }),
                can.accept ? w.answer.returned : w.answer.recorded,
              )
            }
            evidence={can.accept ? null : t.m.agile.review.evidence.said_in_review}
          />
        ) : null}
      </Section>
    </View>
  );
}

function AnswerControls({
  returning,
  onReturning,
  reason,
  onReason,
  busy,
  onAccept,
  onReturn,
  evidence,
}: {
  returning: boolean;
  onReturning: (on: boolean) => void;
  reason: string;
  onReason: (text: string) => void;
  busy: boolean;
  onAccept: () => void;
  onReturn: () => void;
  /** A manager recording the client's product owner's answer says how it was given. */
  evidence: string | null;
}) {
  const t = useTheme();
  const w = t.m.sprints.item.answer;
  return (
    <View style={{ gap: space[3] }}>
      {evidence ? (
        <Text variant="footnote" tone="muted">
          {`${w.evidence}: ${evidence}`}
        </Text>
      ) : null}
      {returning ? (
        <View style={{ gap: space[2] }}>
          <TextField label={w.reason} value={reason} onChangeText={onReason} multiline maxLength={500} autoFocus />
          <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap' }}>
            <Button label={w.returnIt} disabled={!reason.trim()} loading={busy} onPress={onReturn} />
            <Button label={t.m.common.cancel} variant="quiet" onPress={() => onReturning(false)} />
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap' }}>
          <Button label={w.accept} loading={busy} onPress={onAccept} />
          <Button label={w.return} variant="quiet" onPress={() => onReturning(true)} />
        </View>
      )}
    </View>
  );
}
