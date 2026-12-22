/**
 * The Project plan as a file, and a plan brought in from one (UX-41). Export makes a PDF of the
 * task list beside the timeline (the dates, timescale, critical path, baseline and language chosen)
 * or an Excel file of every row, through a short-lived download link. Import reads a Microsoft
 * Project XML file or an Excel workbook, shows what was found against this project's team and plan,
 * and adds it as one change that one undo takes back out. Only managers import; the server refuses
 * anyone else, so the app does not offer it to them.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { interpolate, pluralise, type Locale } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { DetailLine } from '../commitments/DetailLine';
import { openFileLink, pickDocument, PLAN_FILE_TYPES } from '../lib/files';
import { asksForFile } from '../lib/query';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Divider, Icon, Segmented, Sheet, Skeleton, Switch, Text, TextField, useToast } from '../ui';
import { DiamondIcon, DownloadSimpleIcon, UploadSimpleIcon } from '../ui/icons';
import { usePlanActions } from './actions';
import type { PlanSnapshot } from './data';
import { day, days, parseDay } from './format';
import type { Zoom } from './scale';
import { MAX_IMPORT_MB, MAX_IMPORT_TASKS, readPlanFile, type ImportPlan, type ImportPreview, type ImportWarning, type ReadError } from './transferFiles';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space[2] }}>
      <Text variant="footnote" weight="600">
        {label}
      </Text>
      {children}
    </View>
  );
}

type Format = 'pdf' | 'xlsx';

/** The plan's dates, for the "Choose dates" fields: from its start to the later of its finish and the contract's. */
const wholeRange = (snapshot: PlanSnapshot) => ({
  from: snapshot.projectStart,
  to: snapshot.contractFinish && snapshot.contractFinish > snapshot.projectFinish ? snapshot.contractFinish : snapshot.projectFinish,
});

/** Export: open to everyone who sees the plan. It starts from what the screen shows: its timescale, critical path and baseline. */
export function PlanExportSheet({
  open,
  onClose,
  snapshot,
  zoom,
  critical,
  baseline,
}: {
  open: boolean;
  onClose: () => void;
  snapshot: PlanSnapshot;
  zoom: Zoom;
  critical: boolean;
  baseline: boolean;
}) {
  const t = useTheme();
  const trpc = useTRPC();
  const toast = useToast();
  const { project } = useSession();
  const phone = t.layout === 'phone';
  const whole = wholeRange(snapshot);
  const [format, setFormat] = useState<Format>('pdf');
  const [range, setRange] = useState<'whole' | 'some'>('whole');
  const [from, setFrom] = useState(() => day(t.locale, whole.from));
  const [to, setTo] = useState(() => day(t.locale, whole.to));
  const [timescale, setTimescale] = useState<Zoom>(zoom);
  const [showCritical, setShowCritical] = useState(critical);
  const [showBaseline, setShowBaseline] = useState(baseline && !!snapshot.baseline);
  const [language, setLanguage] = useState<Locale>(t.locale);
  const [tried, setTried] = useState(false);

  const fromIso = parseDay(from);
  const toIso = parseDay(to);
  const example = day(t.locale, snapshot.today);
  const fromError = range === 'some' && tried && !fromIso ? interpolate(t.m.transfer.badDate, { example }) : null;
  const toError =
    range === 'some' && tried ? (!toIso ? interpolate(t.m.transfer.badDate, { example }) : fromIso && toIso < fromIso ? t.m.transfer.badRange : null) : null;

  const link = useMutation(
    trpc.transfer.planExportLink.mutationOptions({
      meta: asksForFile,
      onSuccess: async ({ url }) => {
        await openFileLink(url);
        onClose();
      },
      onError: () => toast.error(t.m.transfer.failed),
    }),
  );

  const download = () => {
    setTried(true);
    if (!project) return;
    const pdf = format === 'pdf';
    const some = pdf && range === 'some';
    if (some && (!fromIso || !toIso || toIso < fromIso)) return;
    link.mutate({
      projectId: project.id,
      format,
      language,
      from: some ? fromIso : null,
      to: some ? toIso : null,
      zoom: timescale,
      critical: pdf && showCritical,
      baseline: pdf && showBaseline && !!snapshot.baseline,
    });
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t.m.transfer.exportTitle}
      width={520}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button
            label={link.isPending ? t.m.transfer.preparing : t.m.transfer.download}
            icon={DownloadSimpleIcon}
            variant="primary"
            loading={link.isPending}
            block={phone}
            onPress={download}
          />
        </>
      }
    >
      <Field label={t.m.transfer.format}>
        <Segmented
          label={t.m.transfer.format}
          value={format}
          onChange={setFormat}
          segments={[
            { value: 'pdf', label: t.m.transfer.pdf },
            { value: 'xlsx', label: t.m.transfer.excel },
          ]}
        />
        <Text variant="footnote" tone="muted">
          {format === 'pdf' ? t.m.transfer.pdfHint : t.m.transfer.excelHint}
        </Text>
      </Field>
      {format === 'pdf' ? (
        <>
          <Field label={t.m.transfer.dates}>
            <Segmented
              label={t.m.transfer.dates}
              value={range}
              onChange={setRange}
              segments={[
                { value: 'whole', label: t.m.transfer.wholePlan },
                { value: 'some', label: t.m.transfer.someDates },
              ]}
            />
            {range === 'some' ? (
              <View style={{ flexDirection: phone ? 'column' : 'row', gap: space[3] }}>
                <View style={{ flex: phone ? undefined : 1 }}>
                  <TextField label={t.m.transfer.from} value={from} onChangeText={setFrom} error={fromError} help={interpolate(t.m.transfer.dateHint, { example })} />
                </View>
                <View style={{ flex: phone ? undefined : 1 }}>
                  <TextField label={t.m.transfer.to} value={to} onChangeText={setTo} error={toError} />
                </View>
              </View>
            ) : (
              <Text variant="footnote" tone="muted" tabular>
                {interpolate(t.m.transfer.datesShown, { from: day(t.locale, whole.from), to: day(t.locale, whole.to) })}
              </Text>
            )}
          </Field>
          <Field label={t.m.transfer.timescale}>
            <Segmented
              label={t.m.transfer.timescale}
              value={timescale}
              onChange={setTimescale}
              segments={[
                { value: 'weeks', label: t.m.plan.weeks },
                { value: 'months', label: t.m.plan.months },
                { value: 'quarters', label: t.m.plan.quarters },
              ]}
            />
          </Field>
          <View style={{ gap: space[1], marginHorizontal: -space[3] }}>
            <Switch label={t.m.transfer.criticalPath} value={showCritical} onChange={setShowCritical} />
            {snapshot.baseline ? (
              <Switch label={t.m.transfer.baseline} value={showBaseline} onChange={setShowBaseline} />
            ) : (
              <Text variant="footnote" tone="muted" style={{ paddingHorizontal: space[3] }}>
                {t.m.transfer.noBaseline}
              </Text>
            )}
          </View>
        </>
      ) : null}
      <Field label={t.m.transfer.language}>
        <Segmented
          label={t.m.transfer.language}
          value={language}
          onChange={setLanguage}
          segments={[
            { value: 'en', label: t.m.plans.english },
            { value: 'ar', label: t.m.plans.arabic },
          ]}
        />
      </Field>
    </Sheet>
  );
}

type Step =
  | { at: 'choose' }
  | { at: 'reading'; name: string }
  | { at: 'failed'; error: ReadError }
  | { at: 'preview'; fileName: string; plan: ImportPlan; preview: ImportPreview };

const WARNINGS: ImportWarning[] = ['skippedRows', 'summaryLinks', 'loopLinks', 'unknownLinks', 'unreadableLinks', 'duplicateLinks', 'levelsFixed', 'durationsRounded'];

function Heading({ children }: { children: string }) {
  return (
    <Text variant="headline" level={3}>
      {children}
    </Text>
  );
}

/** What adding the tasks would do: for an imported file, and for rows pasted into the plan (UX-60), whose `heading` and `where` say so. */
export function PreviewBody({ heading, where, preview }: { heading: string; where: string; preview: ImportPreview }) {
  const t = useTheme();
  const w = t.m.transfer;
  const d = (iso: string) => day(t.locale, iso);
  const list = (names: string[]) => names.join(t.locale === 'ar' ? '، ' : ', ');
  const found = [
    pluralise(t.locale, w.found.tasks, preview.counts.tasks),
    preview.counts.summaries > 0 ? pluralise(t.locale, w.found.summaries, preview.counts.summaries) : null,
    preview.counts.milestones > 0 ? pluralise(t.locale, w.found.milestones, preview.counts.milestones) : null,
    pluralise(t.locale, w.found.links, preview.counts.links),
    pluralise(t.locale, w.found.people, preview.counts.people),
  ];
  const warnings = WARNINGS.filter((k) => preview.warnings[k] > 0);
  const later = preview.finish.after > preview.finish.before;
  return (
    <View style={{ gap: space[5] }} testID="import-preview">
      <View style={{ gap: space[2] }}>
        <Heading>{heading}</Heading>
        <DetailLine parts={found} />
        {preview.fileDates ? (
          <Text variant="footnote" tone="muted" tabular>
            {interpolate(w.fileDates, { start: d(preview.fileDates.start), finish: d(preview.fileDates.finish) })}
          </Text>
        ) : null}
        <Text variant="footnote">{where}</Text>
        <Text variant="footnote" weight={later ? '500' : undefined} tone={later ? 'danger' : undefined} tabular>
          {later ? interpolate(w.planFinish, { after: d(preview.finish.after), before: d(preview.finish.before) }) : interpolate(w.planFinishSame, { date: d(preview.finish.before) })}
        </Text>
        {preview.keptStarts > 0 ? (
          <Text variant="footnote" tone="muted">
            {pluralise(t.locale, w.keptStarts, preview.keptStarts)}
          </Text>
        ) : null}
        {preview.progress > 0 ? (
          <Text variant="footnote" tone="muted">
            {pluralise(t.locale, w.progressFound, preview.progress)}
          </Text>
        ) : null}
      </View>

      <View style={{ gap: space[2] }}>
        <Heading>{w.peopleTitle}</Heading>
        {preview.people.inTeam.length === 0 && preview.people.notInTeam.length === 0 ? (
          <Text variant="footnote" tone="muted">
            {w.noPeople}
          </Text>
        ) : null}
        {preview.people.inTeam.length > 0 ? (
          <Text variant="footnote" autoDirection>
            {interpolate(w.inTeam, { names: list(preview.people.inTeam) })}
          </Text>
        ) : null}
        {preview.people.notInTeam.length > 0 ? (
          <Text variant="footnote" tone="muted" autoDirection testID="import-not-in-team">
            {interpolate(w.notInTeam, { names: list(preview.people.notInTeam) })}
          </Text>
        ) : null}
      </View>

      <View style={{ gap: space[2] }}>
        <Heading>{w.tasksTitle}</Heading>
        <View role="list" aria-label={w.tasksTitle} style={{ gap: space[2] }}>
          {preview.tasks.map((task, i) => (
            <View key={i} role="listitem" style={{ gap: space[2] }} testID="import-task">
              {i > 0 ? <Divider /> : null}
              <View style={{ gap: 2, paddingStart: (task.level - 1) * space[4] }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1] }}>
                  {task.milestone ? <Icon icon={DiamondIcon} size={12} color={t.c.inkMuted} /> : null}
                  <Text variant="footnote" weight={task.summary ? '700' : '600'} autoDirection style={{ flexShrink: 1 }}>
                    {task.name}
                  </Text>
                </View>
                <DetailLine
                  variant="caption"
                  // A milestone is a day, not a span.
                  parts={[
                    ...(task.milestone ? [d(task.finish)] : [days(t.locale, t.m, task.duration), `${d(task.start)} – ${d(task.finish)}`]),
                    task.people.length > 0 ? list(task.people) : null,
                  ]}
                />
              </View>
            </View>
          ))}
        </View>
        {preview.more > 0 ? (
          <Text variant="footnote" tone="muted">
            {pluralise(t.locale, w.moreTasks, preview.more)}
          </Text>
        ) : null}
      </View>

      {warnings.length > 0 ? (
        <View style={{ gap: space[2] }}>
          <Heading>{w.leftOut}</Heading>
          {warnings.map((k) => (
            <Text key={k} variant="footnote" tone="muted">
              {pluralise(t.locale, w.warnings[k], preview.warnings[k])}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Import: for the project manager and co-manager only. */
export function PlanImportSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const toast = useToast();
  const actions = usePlanActions();
  const { project } = useSession();
  const phone = t.layout === 'phone';
  const w = t.m.transfer;
  const [step, setStep] = useState<Step>({ at: 'choose' });
  const [importing, setImporting] = useState(false);
  const preview = useMutation(trpc.transfer.previewImport.mutationOptions());

  const close = () => {
    setStep({ at: 'choose' });
    onClose();
  };

  const choose = async () => {
    if (!project) return;
    const picked = await pickDocument(PLAN_FILE_TYPES);
    if (!picked) return;
    setStep({ at: 'reading', name: picked.name });
    const read = await readPlanFile(project.id, picked);
    if (!read.ok) return setStep({ at: 'failed', error: read.error });
    try {
      const found = await preview.mutateAsync({ projectId: project.id, plan: read.plan });
      setStep({ at: 'preview', fileName: read.fileName, plan: read.plan, preview: found });
    } catch {
      setStep({ at: 'failed', error: 'failed' });
    }
  };

  const apply = async () => {
    if (step.at !== 'preview') return;
    setImporting(true);
    const done = await actions.importPlan(step.plan);
    setImporting(false);
    // A refusal has been said in a toast; the person can try again or choose another file.
    if (!done) return;
    toast.success(pluralise(t.locale, w.done, done.imported), { label: t.m.plan.undo, run: done.saved.undo });
    close();
  };

  const errorText = (error: ReadError) =>
    error === 'tooMany' ? interpolate(w.errors.tooMany, { max: String(MAX_IMPORT_TASKS) }) : error === 'tooLarge' ? interpolate(w.errors.tooLarge, { size: String(MAX_IMPORT_MB) }) : w.errors[error];

  return (
    <Sheet
      open={open}
      onClose={close}
      title={w.importTitle}
      description={step.at === 'preview' ? undefined : w.importBody}
      width={600}
      bodyFocusable={step.at === 'preview'}
      footer={
        step.at === 'preview' ? (
          <>
            <Button label={t.m.common.cancel} onPress={close} block={phone} />
            <Button label={w.chooseAnother} variant="quiet" onPress={() => void choose()} block={phone} />
            <Button label={pluralise(t.locale, w.apply, step.preview.counts.tasks)} variant="primary" loading={importing} onPress={() => void apply()} block={phone} />
          </>
        ) : (
          <>
            <Button label={t.m.common.cancel} onPress={close} block={phone} />
            <Button
              label={step.at === 'failed' ? w.chooseAnother : w.choose}
              icon={UploadSimpleIcon}
              variant="primary"
              loading={step.at === 'reading'}
              onPress={() => void choose()}
              block={phone}
            />
          </>
        )
      }
    >
      {step.at === 'choose' ? (
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" tone="muted">
            {w.mppHint}
          </Text>
          <Text variant="footnote" tone="muted">
            {w.excelColumns}
          </Text>
          <Text variant="footnote" tone="muted">
            {w.pasteHint}
          </Text>
        </View>
      ) : step.at === 'reading' ? (
        <View style={{ gap: space[2] }} role="status" aria-label={w.reading}>
          <Text variant="footnote" tone="muted">
            {w.reading}
          </Text>
          <Skeleton width="60%" />
          <Skeleton />
          <Skeleton width="80%" />
        </View>
      ) : step.at === 'failed' ? (
        <View style={{ gap: space[2] }} role="alert">
          <Text variant="body" weight="500" tone="danger">
            {errorText(step.error)}
          </Text>
          {step.error === 'unsupported' ? (
            <Text variant="footnote" tone="muted">
              {w.mppHint}
            </Text>
          ) : step.error === 'noTaskColumn' ? (
            <Text variant="footnote" tone="muted">
              {w.excelColumns}
            </Text>
          ) : null}
        </View>
      ) : (
        <PreviewBody heading={interpolate(w.foundIn, { file: step.fileName })} where={w.whereTo} preview={step.preview} />
      )}
    </Sheet>
  );
}
