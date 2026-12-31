/** What opens over a report: a figure and where it comes from, its opening words, what may be added, its files, and asking before it is cancelled. */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { ReportFormat, ReportLanguage } from '@almodeer/domain';
import { changedByHand, formatDate, interpolate, isolate, isolateName, personName, reportPaperWords } from '@almodeer/i18n';
import { Brought } from '../../drafts/Brought';
import { Act, Acts, Answers, Choices, DayField, Field, Go, Loading, NotLoaded, NotSaved, Panel, Row, Rows, Second, useLook, useTell, Words } from '../../kit';
import { openFileLink } from '../../lib/files';
import { asksForFile } from '../../lib/query';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { useTaskSheet } from '../../plan/TaskSheet';
import { useSaid } from '../../plan/said';
import { useWrittenOver } from '../../registers/Stands';
import { useGoOn } from '../../state/goOn';
import { useDid } from '../../state/history';
import { templatesFor } from '../delivery/words';
import type { LaidBlock, LaidFigure, ManagedReport, ReportWords } from '../data';
import { figureInputOf, readFigureInput, sourceTarget, type FigureUnit } from '../figures';
import { useReportRefusal } from '../page/refusals';
import { useInOrOut } from './DraftNotes';
import { partName } from './parts';
import { putOf, type Change, type ReportSteps } from './useReportSteps';

interface PanelOf {
  page: ManagedReport;
  steps: ReportSteps;
  onClose: () => void;
}

const Quiet = ({ children }: { children: string }) => (
  <Words as="note" tone="mute">
    {children}
  </Words>
);

/** One figure: what the report says, what the records say, where that comes from, and another value for it by hand. */
export function FigurePanel({ page, steps, figure, back, onClose }: PanelOf & { figure: LaidFigure; back?: { words: string; onPress: () => void } | undefined }) {
  const { locale, m } = useLook();
  const w = reportPaperWords(locale).figure;
  const refused = useReportRefusal();
  const tasks = useTaskSheet();
  const did = useDid();
  const say = useSaid();
  const atPress = useGoOn();
  const unit = figure.unit as FigureUnit;
  const form = useWrittenOver('reportFigure', `${page.id} ${figure.key}`, page.version, { typed: figureInputOf(unit, figure.raw, page.digits) }, { typed: { label: w.other, said: figure.value } });
  const { typed } = form.draft;
  const type = (to: string) => form.set({ typed: to });
  const value = readFigureInput(unit, typed, page.digits);
  const edits = page.actions.edit && figure.editable;
  // A day of the contract's, changed here before that could no longer be done, still goes back to the records.
  const goesBack = page.actions.edit && !!figure.edited;
  const target = sourceTarget(figure.source as never);
  const { figure: change } = steps;
  const { error } = change.of(figure.key);
  const put = (next: LaidFigure['raw'], said: string) => {
    const goOn = atPress();
    void change
      .mutateAsync(
        { key: figure.key, value: next, version: form.version },
        {
          onError: form.failed,
          onSuccess: () => {
            const before = figure.edited ? figure.raw : null;
            const undo = figure.editable ? { label: m.plan.undo, run: did(said, () => steps.later.figure(figure.key, before), () => steps.later.figure(figure.key, next)) } : undefined;
            say.success(said, undo);
            // They may be back at the list of figures by then, or in another one.
            goOn(onClose);
          },
        },
      )
      .then(form.done, () => undefined);
  };
  return (
    <Panel
      open
      onClose={onClose}
      title={figure.label}
      {...(back ? { back } : {})}
      foot={
        edits || goesBack ? (
          <>
            <Acts>
              {edits ? (
                <Second waiting={change.isPending} onPress={() => value !== null && put(value, interpolate(w.told.changed, { value: unit === 'date' ? formatDate(locale, String(value), 'long') : typed.trim() }))}>
                  {w.keep}
                </Second>
              ) : null}
              {figure.edited ? <Act onPress={() => put(null, w.told.back)}>{w.back}</Act> : null}
            </Acts>
            {error ? <NotSaved error={error} why={form.why ?? refused(error)} /> : null}
          </>
        ) : undefined
      }
    >
      <View style={{ gap: 22 }}>
        <View>
          <Quiet>{w.says}</Quiet>
          <Words as="name">{figure.value}</Words>
          {figure.edited ? <Quiet>{[changedByHand(locale, figure.edited.by), interpolate(w.counted, { value: figure.computedText })].join(' ')}</Quiet> : null}
          {page.actions.edit && !figure.editable ? <Quiet>{figure.contracts ? w.contracts : w.fixed}</Quiet> : null}
          {figure.contracts || (target && target.kind !== 'reasons') ? (
            <Acts>
              {figure.contracts ? <Act href="/plan/contract?view=dates">{w.openContract}</Act> : null}
              {target?.kind === 'task' ? (
                <Act
                  onPress={() => {
                    onClose();
                    tasks.open(target.taskId);
                  }}
                >
                  {figure.contracts ? w.openTask : w.source}
                </Act>
              ) : target?.kind === 'href' && !figure.contracts ? (
                <Act href={target.href}>{w.source}</Act>
              ) : null}
            </Acts>
          ) : null}
        </View>
        {edits ? (
          <View style={{ gap: 8 }}>
            <Brought of={form} changed={form.clashes.length > 0} />
            {unit === 'date' ? (
              <DayField label={w.other} help={form.help('typed')} value={typed} onChange={type} />
            ) : (
              <Field label={w.other} help={form.help('typed')} kind={unit === 'text' ? 'text' : 'number'} value={typed} onChange={type} error={typed.trim() && value === null ? m.reports.errors.badValue : null} />
            )}
            {form.under('typed', true)}
          </View>
        ) : null}
      </View>
    </Panel>
  );
}

/** Every figure of a part, for one that no sentence on the sheet shows. */
export function FiguresPanel({ page, steps, name, figures, onClose }: PanelOf & { name: string; figures: readonly LaidFigure[] }) {
  const { locale } = useLook();
  const w = reportPaperWords(locale).figure;
  const [chosen, setChosen] = useState<string | null>(null);
  const title = interpolate(w.list, { part: name });
  const one = figures.find((f) => f.key === chosen);
  if (one) return <FigurePanel page={page} steps={steps} figure={one} back={{ words: title, onPress: () => setChosen(null) }} onClose={onClose} />;
  return (
    <Panel open onClose={onClose} title={title}>
      <Words as="note" tone="mute" style={{ marginBottom: 12 }}>
        {w.listNote}
      </Words>
      <Rows label={title}>
        {figures.map((f) => (
          <Row key={f.key} name={<>{f.label}</>} plain note={f.edited ? changedByHand(locale, f.edited.by) : undefined} end={<Words as="note" weight="600" piece>{f.value}</Words>} open={{ onPress: () => setChosen(f.key) }} />
        ))}
      </Rows>
    </Panel>
  );
}

const MOST_POINTS = 8;
const MOST = 2000;

/** The words a report opens with, in its own language. */
export function WordsPanel({ page, steps, language, words, onClose }: PanelOf & { language: 'en' | 'ar'; words: ReportWords | null | undefined }) {
  const { locale } = useLook();
  const all = reportPaperWords(locale);
  const w = all.words;
  const refused = useReportRefusal();
  const tell = useTell();
  const now = { summary: words?.summary?.text ?? '', points: (words?.points ?? []).map((p) => p.text) as readonly string[] };
  const form = useWrittenOver('reportWords', `${page.id} ${language}`, page.version, now, { summary: { label: w.summary, said: now.summary || null }, points: { label: w.points, said: now.points.map((p) => isolate(p)).join('\n') || null } });
  const { summary, points } = form.draft;
  const { words: save } = steps;
  const keep = () =>
    void save
      .mutateAsync(
        { language, summary: summary.trim() || null, points: points.map((p) => p.trim()).filter(Boolean), version: form.version },
        {
          onError: form.failed,
          onSuccess: () => {
            tell(all.told.saved);
            onClose();
          },
        },
      )
      .then(form.done, () => undefined);
  const at = (i: number, text: string | null) => form.set({ points: text === null ? points.filter((_, j) => j !== i) : points.map((p, j) => (j === i ? text.slice(0, MOST) : p)) });
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.title}
      foot={
        <>
          <Acts>
            <Go waiting={save.isPending} onPress={keep}>
              {w.keep}
            </Go>
          </Acts>
          {save.error ? <NotSaved error={save.error} why={form.why ?? refused(save.error)} /> : null}
        </>
      }
    >
      <View style={{ gap: 20 }}>
        <Brought of={form} changed={form.clashes.length > 0} />
        <View>
          <Field kind="lines" focused label={w.summary} help={form.help('summary')} value={summary} onChange={(said) => form.set({ summary: said.slice(0, MOST) })} />
          {form.under('summary', true)}
        </View>
        <View style={{ gap: 12 }}>
          <Words as="note" weight="600" heading={3}>
            {w.points}
          </Words>
          {points.map((p, i) => (
            <View key={i}>
              <Field kind="lines" label={interpolate(w.point, { n: i + 1 })} value={p} onChange={(said) => at(i, said)} />
              <Acts>
                <Act small onPress={() => at(i, null)}>
                  {interpolate(w.out, { n: i + 1 })}
                </Act>
              </Acts>
            </View>
          ))}
          {points.length < MOST_POINTS ? (
            <Acts>
              <Act small onPress={() => form.set({ points: [...points, ''] })}>
                {w.add}
              </Act>
            </Acts>
          ) : null}
          {form.under('points')}
        </View>
      </View>
    </Panel>
  );
}

/** What may be added: the parts its reader may get, a report that was kept, one risk or issue, and what comes of the sprints. */
export function AddPanel({ page, steps, held = null, onClose }: PanelOf & { /** The parts the report has, to leave any of them out as well. */ held?: readonly LaidBlock[] | null }) {
  const { locale, m } = useLook();
  const w = reportPaperWords(locale).add;
  const refused = useReportRefusal();
  const put = useInOrOut(steps);
  const [pressed, setPressed] = useState<{ id: string; put: string } | null>(null);
  const failed = pressed && steps.set.of(pressed.put).error;
  const reason = page.flagged.reason;
  const left = (key: string) => page.removed.find((r) => r.key === key)?.by;
  const add = (id: string, change: Change, name: string, adds = true) => {
    setPressed({ id, put: putOf(change, adds) });
    put(change, name, adds, onClose);
  };
  const aside = reason ? (reason === 'internal' ? w.aside : reportPaperWords(locale).note.aside[reason]) : null;
  const notes = (...of: (string | null | undefined | false)[]) => of.filter(Boolean).join(locale === 'ar' ? '، ' : ', ') || undefined;
  const sprints = [...new Set([...page.parts.offered, ...page.parts.added])];
  // What its readers don't get without a manager's word is said once where it is all there is, and row by row where it isn't.
  const marks = [...page.addable.map((b) => b.flagged), ...sprints.map(() => true), ...page.customChoices.map((c) => c.flagged), ...page.entryChoices.map((e) => !e.safe)];
  const all = !!reason && marks.length > 0 && marks.every(Boolean);
  const mark = all ? null : aside;
  const parts = (held ?? []).filter((b) => !b.leftOut && b.key !== 'heading');
  const groups: { title: string; rows: { id: string; name: ReactNode; said: string; note?: string | undefined; change: Change; adds?: boolean }[] }[] = [
    { title: w.in, rows: parts.map((b) => { const name = partName(m, b.key); return { id: `in ${b.key}`, name: <>{name}</>, said: name, change: { of: 'block', key: b.key }, adds: false }; }) },
    { title: held ? w.others : w.parts, rows: page.addable.map((b) => { const name = partName(m, b.key); const by = left(b.key); return { id: b.key, name: <>{name}</>, said: name, note: notes(by && interpolate(w.left, { name: personName(locale, by) }), b.flagged && mark), change: { of: 'block', key: b.key } }; }) },
    { title: w.sprints, rows: sprints.map((p) => { const on = page.parts.added.includes(p); const name = m.agilePlan.parts[p]; return { id: p, name: <>{name}</>, said: name, note: notes(mark), change: { of: 'part', key: p }, adds: !on }; }) },
    { title: w.custom, rows: page.customChoices.map((c) => ({ id: c.id, name: c.name, said: c.name, note: notes(c.flagged && mark), change: { of: 'custom', id: c.id } })) },
    { title: w.entries, rows: page.entryChoices.map((e) => ({ id: e.id, name: e.title, said: e.title, note: notes(!e.safe && mark), change: { of: 'entry', ids: [e.id] } })) },
  ];
  const full = groups.filter((g) => g.rows.length);
  // Whose the offered ones are. Where the report's own parts come first, it is said under them, with the first that is offered.
  const whose = reason && marks.some(Boolean) ? (all ? w.asks[reason] : w.asks.some) : page.audience === 'client' ? w.client : w.ours;
  const offers = held ? full.find((g) => g.title !== w.in) : null;
  return (
    <Panel open onClose={onClose} title={held ? w.all : w.title} sub={held ? undefined : whose} foot={failed ? <NotSaved error={failed} why={refused(failed)} /> : undefined}>
      <View style={{ gap: 28 }}>
        {full.length ? null : <Words tone="mute">{w.none}</Words>}
        {full.map((g) => (
          <View key={g.title}>
            <Words as="name" heading={3}>
              {g.title}
            </Words>
            {g === offers ? (
              <Words as="note" tone="mute">
                {whose}
              </Words>
            ) : null}
            <View aria-busy={steps.set.isPending && g.rows.some((r) => r.id === pressed?.id)} style={{ marginTop: 6 }}>
              <Rows label={g.title}>
                {g.rows.map((r) => {
                  const adds = r.adds ?? true;
                  return (
                    <Row
                      key={r.id}
                      name={r.name}
                      note={r.note}
                      end={
                        <Act small waiting={steps.set.of(putOf(r.change, adds)).isPending} said={interpolate(adds ? w.addSaid : w.takeOutSaid, { name: isolateName(locale, r.said) })} onPress={() => add(r.id, r.change, r.said, adds)}>
                          {adds ? w.add : w.takeOut}
                        </Act>
                      }
                    />
                  );
                })}
              </Rows>
            </View>
          </View>
        ))}
      </View>
    </Panel>
  );
}

const OWN = 'own';

/** The report as a file: which kind, in which language, in whose layout. */
export function DownloadPanel({ id, language: first, onClose, onTaken }: { id: string; language: 'en' | 'ar'; onClose: () => void; onTaken: () => void }) {
  const { locale } = useLook();
  const w = reportPaperWords(locale).download;
  const trpc = useTRPC();
  const client = useTRPCClient();
  const refused = useReportRefusal();
  const options = useQuery(trpc.reportDelivery.exportOptions.queryOptions({ id }));
  const { data } = options;
  const [format, setFormat] = useState<ReportFormat>('pdf');
  const [asked, setAsked] = useState<ReportLanguage | null>(null);
  const [layout, setLayout] = useState<string | null>(null);
  const language: ReportLanguage = asked ?? (data && !data.languages.includes(first) ? data.languages[0]! : first);
  const offered = data ? templatesFor(data.templates, { format, language }, data.preparedWith) : [];
  // The layout chosen while it is still offered; at first, the one the report was prepared with.
  const template = layout === OWN ? null : (offered.find((o) => o.id === (layout ?? data?.preparedWith))?.id ?? null);
  const go = useMutation({
    meta: asksForFile,
    mutationFn: async () => openFileLink((await client.reportDelivery.exportLink.mutate({ id, format, language, template })).url),
    onSuccess: () => {
      onTaken();
      onClose();
    },
  });
  return (
    <Panel
      open
      onClose={onClose}
      title={w.title}
      foot={
        data ? (
          <>
            <Acts>
              <Go waiting={go.isPending} onPress={() => go.mutate()}>
                {go.isPending ? w.preparing : w.go}
              </Go>
            </Acts>
            {go.error ? <NotSaved asked="file" error={go.error} why={refused(go.error)} /> : null}
          </>
        ) : undefined
      }
    >
      {options.isPending ? (
        <Loading blocks={[{ kind: 'rows', count: 3 }]} />
      ) : !data ? (
        <NotLoaded error={options.error} onRetry={() => void options.refetch()} />
      ) : (
        <View style={{ gap: 24 }}>
          {data.audience === 'client' ? <Quiet>{w.client}</Quiet> : null}
          <Asked title={w.kind}>
            <Answers label={w.kind} answers={(['pdf', 'docx', 'pptx'] as const).map((f) => ({ id: f, words: w.kinds[f] }))} chosen={format} onAnswer={setFormat} />
          </Asked>
          <Asked title={w.language}>
            {data.languages.length > 1 ? <Answers label={w.language} answers={data.languages.map((l) => ({ id: l, words: w.languages[l] }))} chosen={language} onAnswer={setAsked} /> : <Words>{w.languages[language]}</Words>}
          </Asked>
          {data.templates.length ? (
            <Asked title={w.layout}>
              {offered.length ? (
                <Choices label={w.layout} choices={[{ id: OWN, words: w.own }, ...offered.map((o) => ({ id: o.id, words: isolateName(locale, o.name) }))]} chosen={template ?? OWN} onChoose={setLayout} />
              ) : (
                <Quiet>{w.noLayout}</Quiet>
              )}
              {format === 'pdf' && template ? <Quiet>{w.pdf}</Quiet> : null}
            </Asked>
          ) : null}
        </View>
      )}
    </Panel>
  );
}

export function Asked({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <View>
      <Words as="note" weight="600" heading={3} style={{ marginBottom: note ? 0 : 8 }}>
        {title}
      </Words>
      {note ? (
        <Words as="note" tone="mute" style={{ marginBottom: 6 }}>
          {note}
        </Words>
      ) : null}
      {children}
    </View>
  );
}

/** Asks before something that can't be brought back. */
export function SurePanel({ title, body, go, keep, waiting, error, why, onGo, onClose }: { title: string; body: string; go: string; keep: string; waiting: boolean; error: unknown; why: string | undefined; onGo: () => void; onClose: () => void }) {
  return (
    <Panel
      open
      onClose={onClose}
      title={title}
      foot={
        <>
          <Acts>
            <Second waiting={waiting} onPress={onGo}>
              {go}
            </Second>
            <Act onPress={onClose}>{keep}</Act>
          </Acts>
          {error ? <NotSaved error={error} why={why} /> : null}
        </>
      }
    >
      <Words>{body}</Words>
    </Panel>
  );
}

export function CancelPanel({ steps: { cancel }, onClose }: Omit<PanelOf, 'page'>) {
  const { cancel: w, told } = reportPaperWords(useLook().locale);
  const refused = useReportRefusal();
  const tell = useTell();
  const go = () =>
    cancel.mutate(undefined, {
      onSuccess: () => {
        tell(told.cancelled);
        onClose();
      },
    });
  return <SurePanel {...w} waiting={cancel.isPending} error={cancel.error} why={refused(cancel.error)} onGo={go} onClose={onClose} />;
}
