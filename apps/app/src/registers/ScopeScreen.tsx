/**
 * Plan → Scope and quality (docs/spaces-and-registers.md sections 3.3, 6.11, 6.12 and 12): the
 * quality and acceptance checklist under Deliverables, the change log under Changes (the managers'
 * alone, sections 6.5 and 9), and the benefits tracker under Benefits. The
 * checklist opens on how many deliverables are accepted and how many have no acceptance criteria, with
 * a step track per deliverable (criteria set, checks done, delivered, accepted), then the contract's
 * criteria that no deliverable carries, each opening the check that ties it to one. A deliverable that is
 * not linked to the plan says its delivery isn't known, never "not yet". Delivery and
 * acceptance stay the managers', so anyone else reads the checks alone. Benefits open on how many are
 * recorded and the deliverables they rest on, each benefit joined to its deliverables; once a benefit's
 * measuring has started, on what each benefit's values show (Phase 5b, benefits/BenefitsView.tsx). A
 * confirmed benefit opens its own page.
 */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { clausesOf, QUALITY_STATUSES, type QualityStatus } from '@almodeer/domain';
import { benefitsSentence, checksSentence, deliverablesSentence, detailLine, formatDate, interpolate, type Messages } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { parseDay } from '../lib/dates';
import { useTaskSheet } from '../plan/TaskSheet';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DateField, ErrorState, Group, GroupRow, PageSkeleton, RadioGroup, Sheet, Tag, Text, TextField, useToast } from '../ui';
import { DownloadSimpleIcon, ListBulletsIcon, PlusIcon } from '../ui/icons';
import { BenefitLinks, StepTracks, type BenefitNode } from '../visuals';
import { checksBySubject, deliverableSteps, linksOf, STEPS, type DeliverableSteps } from './compute';
import { useChecks, useClauses, useDeliverables, useEntries, useLinks, useRefreshRegisters, useRegisterReach, type Check, type DeliverablesData, type Entry } from './data';
import { EntryForm } from './EntryForm';
import { EntrySheet } from './EntrySheet';
import { ExportSheet } from './ExportSheet';
import { FullTable, type FullColumn } from './FullTable';
import { AnswerCard, DraftSheet, DraftsGroup, RegisterShell, RowsGroup } from './Page';
import { RegisterGaps } from './GapCheckList';
import { ChangesView } from '../money/ChangesView';
import { useChangeLog } from '../money/data';
import { viewFrom, viewHref, viewsOffered } from './views';
import { useBenefits } from '../benefits/data';
import { BenefitsSkeleton, MeasuredBenefits, measuringStarted } from '../benefits/BenefitsView';
import { entryLine, personWord, statusWord, writtenTitle, sourcesText } from './words';

/** A deliverable's checks in a line: how many passed, else whether the contract holds criteria for it. */
const checksText = (m: Messages, s: DeliverableSteps) => {
  const d = m.registerPages.deliverables;
  return s.checks.length ? interpolate(d.checksOf, { passed: String(s.passed), total: String(s.checks.length) }) : s.done.criteria ? d.criteriaNoCheck : d.noChecks;
};

/** A manager records a check: its status, the day it was checked and its evidence note. */
function RecordCheck({ check, onClose }: { check: Check; onClose: () => void }) {
  const t = useTheme();
  const d = t.m.registerPages.deliverables;
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useRefreshRegisters();
  const phone = t.layout === 'phone';
  const [status, setStatus] = useState<QualityStatus>(check.status);
  const [on, setOn] = useState('');
  const [note, setNote] = useState(check.evidenceNote ?? '');
  const record = useMutation(
    trpc.quality.record.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success(d.recorded);
        onClose();
      },
      onError: () => toast.error(t.m.registerPages.form.invalid),
    }),
  );
  return (
    <Sheet
      open
      onClose={onClose}
      title={check.check}
      description={check.subject}
      width={480}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button
            label={d.record}
            variant="primary"
            loading={record.isPending}
            block={phone}
            onPress={() => record.mutate({ id: check.id, version: check.version, status, checkedOn: on.trim() ? parseDay(on) : null, evidence: { acceptanceId: null, documentId: null, note: note.trim() ? note.trim() : null } })}
          />
        </>
      }
    >
      <View style={{ gap: space[4] }}>
        <RadioGroup label={t.m.registerPages.columns.status} value={status} options={QUALITY_STATUSES.map((s) => ({ value: s, label: d.checkStatuses[s] }))} onChange={setStatus} />
        {status !== 'not_checked' ? <DateField label={t.m.registerPages.columns.checkedOn} value={on} onChangeText={setOn} /> : null}
        <TextField label={d.evidenceNote} value={note} onChangeText={setNote} maxLength={500} multiline />
      </View>
    </Sheet>
  );
}

/** A manager adds a check on a deliverable, `on` it when it was asked for by name: in their own words, or a criterion of the contract tied to none yet, which its check then carries. Confirmed when saved. */
function AddCheck({ deliverables, on, criterion, onClose }: { deliverables: DeliverableSteps[]; on?: string; criterion?: Unattached; onClose: () => void }) {
  const t = useTheme();
  const p = t.m.registerPages;
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useRefreshRegisters();
  const { project } = useSession();
  const phone = t.layout === 'phone';
  const [factId, setFactId] = useState<string | null>(on ?? deliverables[0]?.factId ?? null);
  const [text, setText] = useState(criterion?.criterion.slice(0, 600) ?? '');
  const add = useMutation(
    trpc.quality.add.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success(p.form.added);
        onClose();
      },
      onError: () => toast.error(p.form.invalid),
    }),
  );
  return (
    <Sheet
      open
      onClose={onClose}
      title={p.add.check}
      width={520}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button
            label={p.form.save}
            variant="primary"
            loading={add.isPending}
            block={phone}
            onPress={() => project && factId && text.trim() && add.mutate({ projectId: project.id, subject: { kind: 'deliverable', factId }, check: text.trim(), criterionFactId: criterion?.factId ?? null })}
          />
        </>
      }
    >
      <View style={{ gap: space[4] }}>
        <RadioGroup label={p.columns.deliverable} value={factId} options={deliverables.map((d) => ({ value: d.factId, label: d.label }))} onChange={setFactId} />
        <TextField label={p.columns.check} value={text} onChangeText={setText} maxLength={600} multiline />
      </View>
    </Sheet>
  );
}

type Unattached = DeliverablesData['unattached'][number];

/** One deliverable: its steps, its checks and, for a manager, recording each. */
function DeliverableSheet({ steps, onClose }: { steps: DeliverableSteps; onClose: () => void }) {
  const t = useTheme();
  const d = t.m.registerPages.deliverables;
  const tasks = useTaskSheet();
  const [recording, setRecording] = useState<Check | null>(null);
  const x = steps.deliverable;
  return (
    <Sheet open onClose={onClose} title={writtenTitle({ m: t.m, locale: t.locale }, steps.label)} placement="end" detent="full" width={560}>
      <View style={{ gap: space[4] }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          {STEPS.filter((s) => steps.known[s]).map((s) => (
            <Tag key={s} label={`${d.steps[s]}: ${steps.done[s] ? d.stepDone : d.stepNotYet}`} />
          ))}
        </View>
        {steps.taskId === null ? <Text variant="footnote">{d.notLinked}</Text> : null}
        {x.taskName && x.taskId ? <Button label={interpolate(d.task, { task: x.taskName })} variant="quiet" size="small" onPress={() => tasks.open(x.taskId!)} /> : null}
        {x.deliveredOn ? <Text variant="footnote">{`${t.m.registerPages.columns.delivered}: ${formatDate(t.locale, x.deliveredOn, 'long')}`}</Text> : null}
        {x.reviewEnds ? <Text variant="footnote">{`${t.m.registerPages.columns.reviewEnds}: ${formatDate(t.locale, x.reviewEnds, 'long')}`}</Text> : null}
        {x.acceptedOn ? (
          <Text variant="footnote">{`${t.m.registerPages.columns.accepted}: ${formatDate(t.locale, x.acceptedOn, 'long')} · ${x.bySilence ? d.bySilence : x.acceptedBy ? interpolate(d.acceptedBy, { name: x.acceptedBy }) : ''}`}</Text>
        ) : null}
        {steps.checks.length === 0 ? (
          <Text variant="body" tone="muted">
            {checksText(t.m, steps)}
          </Text>
        ) : (
          <Group label={t.m.registerPages.columns.checks}>
            {steps.checks.map((c) => (
              <GroupRow key={c.id} title={c.check} subtitle={detailLine(t.locale, [d.checkStatuses[c.status], c.checkedOn ? formatDate(t.locale, c.checkedOn) : null, c.evidenceNote])} onPress={() => setRecording(c)} />
            ))}
          </Group>
        )}
      </View>
      {recording ? <RecordCheck check={recording} onClose={() => setRecording(null)} /> : null}
    </Sheet>
  );
}

function DeliverablesView({ manages, adding, onAdded }: { manages: boolean; adding: boolean; onAdded: () => void }) {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  const p = t.m.registerPages;
  const d = p.deliverables;
  const tasks = useTaskSheet();
  const checks = useChecks();
  const deliverables = useDeliverables();
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [tying, setTying] = useState<Unattached | null>(null);
  const [checking, setChecking] = useState<string | null>(null);
  const [table, setTable] = useState(false);
  const [exporting, setExporting] = useState(false);
  if (checks.isPending || (manages && deliverables.isPending)) return <PageSkeleton rows={3} />;
  if (!checks.data) return <ErrorState message={p.loadError} onRetry={() => void checks.refetch()} detail={checks.error?.message} />;
  const all = checks.data.checks;
  const drafts = checks.data.drafts.map((c) => ({ id: c.id, version: c.version, title: c.check, subtitle: c.subject, byDeputy: c.origin === 'deputy' }));
  const steps = manages ? deliverableSteps(deliverables.data?.deliverables ?? [], all) : [];
  const unattached = manages && steps.length > 0 ? (deliverables.data?.unattached ?? []) : [];
  const stepNames = STEPS.map((s) => d.steps[s]);
  const sentence = manages
    ? deliverablesSentence(w, {
        total: steps.length,
        accepted: steps.filter((s) => s.done.accepted).length,
        noCriteria: steps.filter((s) => !s.done.criteria).length,
        unlinked: steps.filter((s) => s.taskId === null).length,
        unattached: { count: unattached.length, clauses: clausesOf(unattached) },
      })
    : checksSentence(w, { total: all.length, passed: all.filter((c) => c.status === 'passed').length });
  const opened = steps.find((s) => s.key === open) ?? null;
  const columns: FullColumn<DeliverableSteps>[] = [
    { key: 'deliverable', label: p.columns.deliverable, text: (s) => s.label },
    { key: 'checks', label: p.columns.checks, text: (s) => checksText(t.m, s) },
    { key: 'delivered', label: p.columns.delivered, text: (s) => (s.taskId === null ? d.notLinked : s.deliverable.deliveredOn ? formatDate(t.locale, s.deliverable.deliveredOn) : '') },
    { key: 'review', label: p.columns.reviewEnds, text: (s) => (s.deliverable.reviewEnds ? formatDate(t.locale, s.deliverable.reviewEnds) : '') },
    { key: 'accepted', label: p.columns.accepted, text: (s) => (s.deliverable.acceptedOn ? formatDate(t.locale, s.deliverable.acceptedOn) : '') },
  ];
  return (
    <>
      <AnswerCard sentence={sentence} onTable={manages && steps.length ? () => setTable(true) : undefined} onExport={all.length || steps.length ? () => setExporting(true) : undefined} testID="register-answer">
        {manages && steps.length > 0 ? (
          <StepTracks
            tracks={steps.map((s) => ({ key: s.key, label: s.label, done: STEPS.map((k) => s.done[k]), known: STEPS.map((k) => s.known[k]) }))}
            steps={stepNames}
            title={sentence}
            summary={steps.map((s) => `${s.label}: ${STEPS.map((k) => `${d.steps[k]} ${!s.known[k] ? d.stepNotKnown : s.done[k] ? d.stepDone : d.stepNotYet}`).join(', ')}`).join('; ')}
            onStepPress={(key, i) => {
              const s = steps.find((x) => x.key === key);
              if (s && i >= 2 && s.taskId) tasks.open(s.taskId);
              else setOpen(key);
            }}
          />
        ) : null}
      </AnswerCard>
      {manages ? (
        <RowsGroup
          label={p.names.quality}
          rows={steps.map((s) => ({
            id: s.key,
            title: s.label,
            subtitle: detailLine(t.locale, [
              checksText(t.m, s),
              s.taskId === null ? d.notLinked : s.done.accepted ? d.steps.accepted : s.done.delivered ? d.steps.delivered : null,
            ]),
            subtitleLines: s.taskId === null ? 2 : undefined,
          }))}
          onOpen={setOpen}
        />
      ) : (
        checksBySubject(all).map((g) => (
          <Group key={g.key} title={g.subject} label={g.subject}>
            {g.checks.map((c) => (
              <GroupRow key={c.id} title={c.check} subtitle={detailLine(t.locale, [d.checkStatuses[c.status], c.checkedOn ? formatDate(t.locale, c.checkedOn) : null])} />
            ))}
          </Group>
        ))
      )}
      <RowsGroup
        title={d.unattachedTitle}
        label={d.unattachedTitle}
        rows={unattached.map((c) => ({ id: c.factId, title: c.criterion, subtitle: c.clause ? interpolate(t.m.outgoingDoc.clause, { clause: c.clause }) : null }))}
        onOpen={(id) => setTying(unattached.find((c) => c.factId === id) ?? null)}
      />
      {manages ? (
        <RegisterGaps
          register="deliverables"
          onFix={(f) => {
            if (f.target.kind !== 'deliverable') return;
            const { factId } = f.target;
            // One with no criteria is given one; one accepted with checks open shows its checks.
            if (f.fix === 'criteria') setChecking(factId);
            else setOpen(steps.find((s) => s.factId === factId)?.key ?? null);
          }}
        />
      ) : null}
      {manages ? <DraftsGroup table="quality_check" drafts={drafts} onOpen={setDraft} /> : null}
      {draft && drafts.find((x) => x.id === draft) ? <DraftSheet table="quality_check" row={drafts.find((x) => x.id === draft)!} onClose={() => setDraft(null)} /> : null}
      {opened ? <DeliverableSheet steps={opened} onClose={() => setOpen(null)} /> : null}
      {adding && manages ? <AddCheck deliverables={steps} onClose={onAdded} /> : null}
      {checking ? <AddCheck deliverables={steps} on={checking} onClose={() => setChecking(null)} /> : null}
      {tying ? <AddCheck deliverables={steps} criterion={tying} onClose={() => setTying(null)} /> : null}
      <FullTable open={table} onClose={() => setTable(false)} title={interpolate(p.fullTableOf, { name: p.names.quality })} columns={columns} rows={steps} rowKey={(s) => s.key} onRow={(s) => (setTable(false), setOpen(s.key))} />
      <ExportSheet open={exporting} register="quality" onClose={() => setExporting(false)} />
    </>
  );
}

function BenefitsView({ manages, onFailed }: { manages: boolean; onFailed: (failed: boolean) => void }) {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  const p = t.m.registerPages;
  const router = useRouter();
  const params = useLocalSearchParams<{ entry?: string }>();
  const entries = useEntries('benefits');
  const links = useLinks();
  const clauses = useClauses();
  // Phase 5b (docs/closure-and-portfolio.md section 5.6): what each benefit's values show, once measuring has started.
  const measured = useBenefits();
  const [table, setTable] = useState(false);
  const [exporting, setExporting] = useState(false);
  // While the page has failed, its "Try again" is the one main action: the header's is quiet until it loads.
  const failed = !entries.isPending && !measured.isPending && (!entries.data || !measured.data);
  useEffect(() => onFailed(failed), [failed, onFailed]);
  if (entries.isPending || measured.isPending) return <BenefitsSkeleton />;
  // Either part not loading means the benefits did not: "Benefits couldn't load." (docs/closure-and-portfolio.md section 3.5).
  if (!entries.data || !measured.data) return <ErrorState message={t.m.benefits.view.loadError} onRetry={() => void Promise.all([entries.refetch(), measured.refetch()])} detail={(entries.error ?? measured.error)?.message} />;
  const benefits = entries.data.entries;
  const restsOn = (e: Entry) => linksOf(links.data?.links ?? [], e.id, (o, rel) => o.type === 'deliverable' && rel === 'depends_on').map((l) => l.end.label ?? '');
  const deliverables = [...new Set(benefits.flatMap(restsOn))];
  const sentence = benefitsSentence(w, { total: benefits.length, deliverables: deliverables.length });
  const title = benefitsSentence(w, { total: benefits.length, deliverables: deliverables.length }, 'title');
  const nodes: BenefitNode[] = benefits.map((e) => ({ id: e.id, label: e.title, restsOn: restsOn(e) }));
  // A confirmed benefit opens its own page; a draft opens its sheet, to be confirmed or set aside.
  const open = (id: string) => router.push(`/plan/scope/benefits/${id}` as Href);
  const openDraft = (id: string) => router.setParams({ entry: id });
  const f = (e: Entry, key: string) => {
    const v = (e.fields as Record<string, unknown>)[key];
    return typeof v === 'string' ? v : '';
  };
  const columns: FullColumn<Entry>[] = [
    { key: 'number', label: p.columns.number, text: (e) => e.label ?? '', width: 72 },
    { key: 'benefit', label: p.columns.benefit, text: (e) => e.title },
    { key: 'measure', label: p.fields.measure, text: (e) => f(e, 'measure') },
    { key: 'start', label: p.fields.startingValue, text: (e) => f(e, 'startingValue') },
    { key: 'target', label: p.fields.target, text: (e) => f(e, 'target') },
    { key: 'targetDate', label: p.fields.targetDate, text: (e) => (f(e, 'targetDate') ? formatDate(t.locale, f(e, 'targetDate')) : '') },
    { key: 'owner', label: p.columns.owner, text: (e) => personWord(w, e.owner) },
    { key: 'restsOn', label: p.columns.restsOnDeliverables, text: (e) => restsOn(e).join(', ') },
    { key: 'status', label: p.columns.status, text: (e) => statusWord(w, e.kind, e.status) },
    { key: 'sources', label: p.columns.sources, text: (e) => sourcesText(w, e, clauses.data?.clauses) },
  ];
  const below = (
    <>
      {manages ? <RegisterGaps register="benefits" /> : null}
      {manages ? <DraftsGroup table="register_entry" drafts={entries.data.drafts.map((d) => ({ id: d.id, version: d.version, title: d.title, subtitle: null, byDeputy: d.origin === 'deputy' }))} onOpen={openDraft} /> : null}
      <FullTable open={table} onClose={() => setTable(false)} title={interpolate(p.fullTableOf, { name: p.names.benefits })} columns={columns} rows={benefits} rowKey={(e) => e.id} onRow={(e) => (setTable(false), open(e.id))} />
      <ExportSheet open={exporting} register="benefits" onClose={() => setExporting(false)} />
      <EntrySheet entryId={params.entry ?? null} onClose={() => router.setParams({ entry: undefined })} />
    </>
  );
  if (measuringStarted(measured.data)) {
    return (
      <MeasuredBenefits list={measured.data}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          <Button label={p.fullTable} icon={ListBulletsIcon} size="small" onPress={() => setTable(true)} />
          <Button label={p.export} icon={DownloadSimpleIcon} size="small" onPress={() => setExporting(true)} />
        </View>
        {below}
      </MeasuredBenefits>
    );
  }
  return (
    <>
      <AnswerCard sentence={sentence} note={benefits.length ? undefined : p.benefits.emptyHow} onTable={benefits.length ? () => setTable(true) : undefined} onExport={benefits.length ? () => setExporting(true) : undefined} testID="register-answer">
        {benefits.length > 0 ? <BenefitLinks benefits={nodes} deliverables={deliverables.map((d) => ({ key: d, label: d }))} title={sentence} summary={title} onBenefitPress={open} /> : null}
      </AnswerCard>
      {/* On a phone the visual is itself the list, each benefit with what it rests on, so it is not listed twice. */}
      {t.layout === 'phone' ? null : <RowsGroup label={p.names.benefits} rows={benefits.map((e) => ({ id: e.id, title: e.title, subtitle: entryLine(w, e) }))} onOpen={open} />}
      {below}
    </>
  );
}

export default function ScopeScreen() {
  const t = useTheme();
  const p = t.m.registerPages;
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: string }>();
  const { projectRole } = useSession();
  const reach = useRegisterReach();
  const [adding, setAdding] = useState(false);
  const [benefitsFailed, setBenefitsFailed] = useState(false);
  const offered = viewsOffered('scope', projectRole, reach.data?.views ?? null);
  const view = viewFrom('scope', params.view, offered);
  const manages = projectRole === 'manager' || projectRole === 'co_manager';
  const changes = useChangeLog();
  if (reach.isLoading) return <PageSkeleton rows={4} />;
  if (!view) return <Redirect href={'/plan' as Href} />;
  // With no client request yet, the change log's empty state holds its one main action.
  const main =
    !manages || (view === 'changes' && changes.data?.log.length === 0) || (view === 'benefits' && benefitsFailed)
      ? undefined
      : { label: view === 'deliverables' ? p.add.check : view === 'changes' ? t.m.money.changes.record : p.add.benefit, icon: PlusIcon, onPress: () => setAdding(true) };
  return (
    <RegisterShell
      title={p.pages.scope}
      register={view === 'deliverables' ? p.names.quality : view === 'changes' ? p.names.changes : p.names.benefits}
      views={offered.map((v) => ({ value: v, label: p.views[v] }))}
      view={view}
      onView={(v) => (setAdding(false), router.push(viewHref('scope', v, offered) as Href))}
      main={main}
    >
      {view === 'deliverables' ? (
        <DeliverablesView manages={manages} adding={adding} onAdded={() => setAdding(false)} />
      ) : view === 'changes' ? (
        <ChangesView recordOpen={adding} onRecordOpen={setAdding} />
      ) : (
        <BenefitsView manages={manages} onFailed={setBenefitsFailed} />
      )}
      {adding && view === 'benefits' ? <EntryForm open kind="benefit" onClose={() => setAdding(false)} /> : null}
    </RegisterShell>
  );
}
