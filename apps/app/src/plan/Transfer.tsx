/**
 * The Schedule as a file, and a plan brought in from one (UX-41). Export makes a PDF of the task list beside the timeline
 * (the dates, timescale, critical path, baseline and language chosen) or an Excel file of every row, through a
 * short-lived download link. Import reads a Microsoft Project XML file or an Excel workbook, shows what was found against
 * this project's team and plan, and adds it as one change that one undo takes back out. Only managers import; the server
 * refuses anyone else, so the app doesn't offer it to them.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { interpolate, joinList, pluralise, type Locale } from '@almodeer/i18n';
import { Diamond } from '../drawings/marks';
import { Answers, DayField, Done, Go, Loading, NotSaved, Panel, Row, Rows, Second } from '../kit/parts';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { openFileLink, pickDocument, PLAN_FILE_TYPES } from '../lib/files';
import { asksForFile } from '../lib/query';
import { whyNotTaken } from '../lib/readErrorText';
import { useTRPC } from '../lib/trpc';
import { Asked, Tick } from '../schedule/Asked';
import { useSession } from '../state/session';
import { usePlanActions } from './actions';
import type { PlanSnapshot } from './data';
import { day, days, parseDay } from './format';
import { useSaid } from './said';
import type { Zoom } from './scale';
import { MAX_IMPORT_MB, MAX_IMPORT_TASKS, readPlanFile, type ImportPlan, type ImportPreview, type ImportWarning, type ReadError } from './transferFiles';

type Format = 'pdf' | 'xlsx';

/** From the plan's start to the later of its finish and the contract's. */
const wholeRange = (snapshot: PlanSnapshot) => ({
  from: snapshot.projectStart,
  to: snapshot.contractFinish && snapshot.contractFinish > snapshot.projectFinish ? snapshot.contractFinish : snapshot.projectFinish,
});

interface ExportProps {
  snapshot: PlanSnapshot;
  /** What the page shows now, which the file starts from. */
  zoom: Zoom;
  critical: boolean;
  baseline: boolean;
  onClose: () => void;
}

/** Open to everyone who sees the Schedule. */
export function PlanExportSheet({ open, ...rest }: ExportProps & { open: boolean }) {
  return open ? <Export {...rest} /> : null;
}

function Export({ snapshot, zoom, critical, baseline, onClose }: ExportProps) {
  const { locale, m } = useLook();
  const w = m.transfer;
  const trpc = useTRPC();
  const { project } = useSession();
  const whole = wholeRange(snapshot);
  const [format, setFormat] = useState<Format>('pdf');
  const [range, setRange] = useState<'whole' | 'some'>('whole');
  const [from, setFrom] = useState(() => day(locale, whole.from));
  const [to, setTo] = useState(() => day(locale, whole.to));
  const [timescale, setTimescale] = useState<Zoom>(zoom);
  const [showCritical, setShowCritical] = useState(critical);
  const [showBaseline, setShowBaseline] = useState(baseline && !!snapshot.baseline);
  const [language, setLanguage] = useState<Locale>(locale);
  const [tried, setTried] = useState(false);

  const first = parseDay(from);
  const last = parseDay(to);
  const example = day(locale, snapshot.today);
  const some = format === 'pdf' && range === 'some';
  const wrong = (on: string | null) => (some && tried && !on ? interpolate(w.badDate, { example }) : null);
  const back = some && !!first && !!last && last < first;

  const link = useMutation(
    trpc.transfer.planExportLink.mutationOptions({
      meta: { ...asksForFile, saysWhy: true },
      onSuccess: ({ url }) => openFileLink(url),
    }),
  );

  const download = () => {
    setTried(true);
    if (!project || (some && (!first || !last || back))) return;
    const pdf = format === 'pdf';
    link.mutate({
      projectId: project.id,
      format,
      language,
      from: some ? first : null,
      to: some ? last : null,
      zoom: timescale,
      critical: pdf && showCritical,
      baseline: pdf && showBaseline && !!snapshot.baseline,
    });
  };

  // It stays open, so the other kind of file, or the same one in the other language, is one more press.
  const made = link.isSuccess ? m.exportPanel.made[link.variables.format] : null;

  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.exportTitle}
      foot={
        <>
          {link.error ? <NotSaved asked="file" error={link.error} /> : null}
          {made ? (
            <View role="status">
              <Done words={made} />
            </View>
          ) : null}
          <Go wide waiting={link.isPending} onPress={download}>
            {link.isPending ? w.preparing : w.download}
          </Go>
        </>
      }
    >
      <View style={{ gap: 22 }}>
        <Asked name={w.format} note={format === 'pdf' ? w.pdfHint : w.excelHint}>
          <Answers
            label={w.format}
            answers={[
              { id: 'pdf', words: w.pdf },
              { id: 'xlsx', words: w.excel },
            ]}
            chosen={format}
            onAnswer={setFormat}
          />
        </Asked>
        {format === 'pdf' ? (
          <>
            <Asked name={w.dates} note={range === 'whole' ? interpolate(w.datesShown, { from: day(locale, whole.from), to: day(locale, whole.to) }) : undefined}>
              <Answers
                label={w.dates}
                answers={[
                  { id: 'whole', words: w.wholePlan },
                  { id: 'some', words: w.someDates },
                ]}
                chosen={range}
                onAnswer={setRange}
              />
              {range === 'some' ? (
                <View style={{ gap: 14, marginTop: 8 }}>
                  <DayField label={w.from} value={from} onChange={setFrom} error={wrong(first)} />
                  <DayField label={w.to} value={to} onChange={setTo} error={back && tried ? w.badRange : wrong(last)} />
                </View>
              ) : null}
            </Asked>
            <Asked name={w.timescale}>
              <Answers
                label={w.timescale}
                answers={[
                  { id: 'weeks', words: m.plan.weeks },
                  { id: 'months', words: m.plan.months },
                  { id: 'quarters', words: m.plan.quarters },
                ]}
                chosen={timescale}
                onAnswer={setTimescale}
              />
            </Asked>
            <View>
              <Tick words={w.criticalPath} on={showCritical} onChange={setShowCritical} />
              {snapshot.baseline ? (
                <Tick words={w.baseline} on={showBaseline} onChange={setShowBaseline} />
              ) : (
                <Words as="note" tone="mute">
                  {w.noBaseline}
                </Words>
              )}
            </View>
          </>
        ) : null}
        <Asked name={w.language}>
          <Answers
            label={w.language}
            answers={[
              { id: 'en', words: m.plans.english },
              { id: 'ar', words: m.plans.arabic },
            ]}
            chosen={language}
            onAnswer={setLanguage}
          />
        </Asked>
      </View>
    </Panel>
  );
}

type Step = { at: 'choose' } | { at: 'reading' } | { at: 'failed'; error: ReadError; refused?: unknown } | { at: 'preview'; fileName: string; plan: ImportPlan; preview: ImportPreview };

const WARNINGS: ImportWarning[] = ['skippedRows', 'summaryLinks', 'loopLinks', 'unknownLinks', 'unreadableLinks', 'duplicateLinks', 'levelsFixed', 'durationsRounded'];

/** Why a file or rows couldn't be read, and what would be. */
export function CouldNot({ why, how }: { why: string; how?: string }) {
  return (
    <View role="alert" style={{ gap: 8 }}>
      <Words weight="600">{why}</Words>
      {how ? (
        <Words as="note" tone="mute">
          {how}
        </Words>
      ) : null}
    </View>
  );
}

const Quiet = ({ children, id }: { children: string; id?: string }) => (
  <Words as="note" tone="mute" id={id}>
    {children}
  </Words>
);

/** What adding the tasks would do: for an imported file, and for rows pasted into the Schedule (UX-60), whose `heading` and `where` say so. */
export function PreviewBody({ heading, where, preview }: { heading: string; where: string; preview: ImportPreview }) {
  const { locale, m } = useLook();
  const w = m.transfer;
  const d = (on: string) => day(locale, on);
  const list = (names: string[]) => joinList(locale, names);
  const found = [
    pluralise(locale, w.found.tasks, preview.counts.tasks),
    preview.counts.summaries > 0 ? pluralise(locale, w.found.summaries, preview.counts.summaries) : null,
    preview.counts.milestones > 0 ? pluralise(locale, w.found.milestones, preview.counts.milestones) : null,
    pluralise(locale, w.found.links, preview.counts.links),
    pluralise(locale, w.found.people, preview.counts.people),
  ].filter((x): x is string => x !== null);
  const warnings = WARNINGS.filter((k) => preview.warnings[k] > 0);
  const { before, after } = preview.finish;
  const later = before === null || after > before;
  const { inTeam, notInTeam } = preview.people;
  return (
    <View style={{ gap: 26 }} testID="import-preview">
      <View style={{ gap: 8 }}>
        <Words as="name" heading={3}>
          {heading}
        </Words>
        <Quiet>{found.join(' · ')}</Quiet>
        {preview.unread.length ? (
          <View testID="import-unread" style={{ gap: 4 }}>
            <Words as="note" weight="600">
              {interpolate(w.unread, { columns: list(preview.unread.map((name) => interpolate(w.heading, { name }))) })}
            </Words>
            <Quiet>{w.excelColumns}</Quiet>
          </View>
        ) : null}
        {preview.fileDates ? <Quiet>{interpolate(w.fileDates, { start: d(preview.fileDates.start), finish: d(preview.fileDates.finish) })}</Quiet> : null}
        <Words>{where}</Words>
        <Words weight={later ? '600' : '400'}>{before === null ? interpolate(w.planFinishFirst, { after: d(after) }) : interpolate(later ? w.planFinish : w.planFinishSame, { after: d(after), before: d(before), date: d(before) })}</Words>
        {preview.keptStarts > 0 ? <Quiet>{pluralise(locale, w.keptStarts, preview.keptStarts)}</Quiet> : null}
        {preview.fromToday > 0 ? <Quiet>{pluralise(locale, w.fromToday, preview.fromToday)}</Quiet> : null}
        {preview.progress > 0 ? <Quiet>{pluralise(locale, w.progressFound, preview.progress)}</Quiet> : null}
      </View>
      <View style={{ gap: 8 }}>
        <Words weight="600" heading={3}>
          {w.peopleTitle}
        </Words>
        {!inTeam.length && !notInTeam.length ? <Quiet>{w.noPeople}</Quiet> : null}
        {inTeam.length ? <Words as="note">{interpolate(w.inTeam, { names: list(inTeam) })}</Words> : null}
        {notInTeam.length ? (
          <View testID="import-not-in-team">
            <Quiet>{interpolate(w.notInTeam, { names: list(notInTeam) })}</Quiet>
          </View>
        ) : null}
      </View>
      <View style={{ gap: 8 }}>
        <Words weight="600" heading={3}>
          {w.tasksTitle}
        </Words>
        <Rows label={w.tasksTitle}>
          {preview.tasks.map((task, i) => (
            <View key={i} testID="import-task" style={{ paddingStart: (task.level - 1) * 16 }}>
              <Row
                name={task.name}
                plain={!task.summary}
                mark={task.milestone ? <Diamond state="promised" /> : undefined}
                // A milestone is a day, not a span.
                note={[...(task.milestone ? [d(task.finish)] : [days(locale, m, task.duration), `${d(task.start)} – ${d(task.finish)}`]), ...(task.people.length ? [list(task.people)] : [])].join(' · ')}
              />
            </View>
          ))}
        </Rows>
        {preview.more > 0 ? <Quiet>{pluralise(locale, w.moreTasks, preview.more)}</Quiet> : null}
      </View>
      {warnings.length ? (
        <View style={{ gap: 6 }}>
          <Words weight="600" heading={3}>
            {w.leftOut}
          </Words>
          {warnings.map((k) => (
            <Quiet key={k}>{pluralise(locale, w.warnings[k], preview.warnings[k])}</Quiet>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** For the project manager and co-manager only. */
export function PlanImportSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return open ? <Import onClose={onClose} /> : null;
}

function Import({ onClose }: { onClose: () => void }) {
  const { locale, m } = useLook();
  const trpc = useTRPC();
  const say = useSaid();
  const actions = usePlanActions();
  const { project } = useSession();
  const w = m.transfer;
  const [step, setStep] = useState<Step>({ at: 'choose' });
  const [importing, setImporting] = useState(false);
  const preview = useMutation(trpc.transfer.previewImport.mutationOptions());

  const choose = async () => {
    if (!project) return;
    const picked = await pickDocument(PLAN_FILE_TYPES);
    if (!picked) return;
    setStep({ at: 'reading' });
    const read = await readPlanFile(project.id, picked);
    if (!read.ok) return setStep({ at: 'failed', error: read.error, refused: read.refused });
    try {
      const found = await preview.mutateAsync({ projectId: project.id, plan: read.plan });
      setStep({ at: 'preview', fileName: read.fileName, plan: read.plan, preview: found });
    } catch (refused) {
      setStep({ at: 'failed', error: 'failed', refused });
    }
  };

  const apply = async () => {
    if (step.at !== 'preview') return;
    setImporting(true);
    const done = await actions.importPlan(step.plan);
    setImporting(false);
    // A refusal has been said; the person can try again or choose another file.
    if (!done) return;
    say.success(pluralise(locale, w.done, done.imported), { label: m.plan.undo, run: done.saved.undo });
    onClose();
  };

  const why = (error: ReadError, refused: unknown) =>
    error === 'tooMany' ? interpolate(w.errors.tooMany, { max: String(MAX_IMPORT_TASKS) }) : error === 'tooLarge' ? interpolate(w.errors.tooLarge, { size: String(MAX_IMPORT_MB) }) : whyNotTaken(m, w.errors, error, refused);

  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.importTitle}
      foot={
        step.at === 'preview' ? (
          <>
            <Go wide waiting={importing} onPress={() => void apply()}>
              {pluralise(locale, w.apply, step.preview.counts.tasks)}
            </Go>
            <Second wide onPress={() => void choose()}>
              {w.chooseAnother}
            </Second>
          </>
        ) : (
          <Go wide waiting={step.at === 'reading'} onPress={() => void choose()}>
            {step.at === 'failed' ? w.chooseAnother : w.choose}
          </Go>
        )
      }
    >
      {step.at === 'choose' ? (
        <View style={{ gap: 14 }}>
          <Words>{w.importBody}</Words>
          <Quiet>{w.mppHint}</Quiet>
          <Quiet>{w.excelColumns}</Quiet>
          <Quiet>{w.pasteHint}</Quiet>
        </View>
      ) : step.at === 'reading' ? (
        <View role="status" aria-label={w.reading} style={{ gap: 14 }}>
          <Quiet>{w.reading}</Quiet>
          <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 4 }]} />
        </View>
      ) : step.at === 'failed' ? (
        <CouldNot why={why(step.error, step.refused)} how={step.error === 'unsupported' ? w.mppHint : step.error === 'noTaskColumn' ? w.excelColumns : undefined} />
      ) : (
        <PreviewBody heading={interpolate(w.foundIn, { file: step.fileName })} where={w.whereTo} preview={step.preview} />
      )}
    </Panel>
  );
}
