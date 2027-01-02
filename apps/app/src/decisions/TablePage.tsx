import { useMemo, useState, type ReactNode } from 'react';
import { Redirect, useRouter, type Href } from 'expo-router';
import { formatNumber, type DecisionPageWords, type LessonPageWords } from '@almodeer/i18n';
import { Stone } from '../drawings';
import { BackTo, FullTable, Loading, Menu, NotLoaded, Nothing, NotShared, Tool, useInFrame, useLook, Views, Words, Workbench } from '../kit';
import type { Column } from '../kit/parts/contract';
import { costLines, own } from '../knowledge/words';
import { useToView } from '../lib/toView';
import { useTRPCClient } from '../lib/trpc';
import { costOf, written } from '../lessons/read';
import { useLessons, useLessonWords, useOrigins } from '../lessons/useLessons';
import { useDecisionLog, type DecisionItem, type DecisionLog } from '../money/data';
import { optionLabel, questionOf } from '../money/decisionWords';
import { ExportPanel } from '../registers/ExportPanel';
import { useDecisionsViews, type Entry } from '../registers/data';
import { ExportOf } from '../registers/log/ExportOf';
import { NothingYours } from '../shell/NoPage';
import { useSession } from '../state/session';
import { DotsThreeIcon } from '../ui/icons';
import { useDecisionWords } from './parts';
import { decisionHref } from './place';
import { dayOf, groupsOf, replacedOf } from './view';

type Register = 'log' | 'lessons';
const HOME: Record<Register, string> = { log: '/run/decisions', lessons: '/run/lessons' };

/** Every decision, or every lesson, in one table: for reading across and for taking it out as a file. */
export function TablePage({ of }: { of: Register }) {
  const { m } = useLook();
  const { offered, waits, failed } = useDecisionsViews();
  const w = useDecisionWords('');
  const shown = (['log', 'lessons'] as const).filter((id) => offered.includes(id));
  if (shown.includes(of)) return of === 'log' ? <Decisions offered={shown} /> : <Lessons offered={shown} />;
  // The other of the two is shown to whoever may read that one alone.
  if (shown[0]) return <Redirect href={`${HOME[shown[0]]}/table` as Href} />;
  if (!waits && !failed) return <NothingYours name={w.views[of]} back={{ words: m.nav.spaces.run, href: '/run' }} />;
  const back = waits || failed ? { words: w.views[of], href: HOME[of] } : { words: m.nav.spaces.run, href: '/run' };
  return <Framed back={back}>{failed ? <NotLoaded error={failed.error} onRetry={failed.retry} /> : waits ? <Loading blocks={[{ kind: 'rows', count: 8 }]} /> : <NotShared back={back} />}</Framed>;
}

interface FramedProps {
  back?: { words: string; href: string };
  at?: Register;
  offered?: readonly Register[];
  count?: string;
  onExport?: () => void;
  children: ReactNode;
}

function Framed({ back, at = 'log', offered = [], count, onExport, children }: FramedProps) {
  const show = useToView();
  const w = useDecisionWords('');
  const to = back ?? { words: w.views[at], href: HOME[at] };
  const name = at === 'log' || offered.includes('log') ? w.title : w.views.lessons;
  useInFrame({ name: at === 'log' ? name : w.views.lessons, back: to });
  return (
    <Workbench
      name={name}
      {...(count ? { count } : null)}
      back={<BackTo {...to} />}
      views={offered.length > 1 ? <Views at="line" label={w.views.label} of={offered.map((id) => ({ id, words: w.views[id] }))} shown={at} onShow={(id) => show(`${HOME[id]}/table`)} /> : undefined}
      end={onExport ? <Menu label={w.more} groups={[[{ words: w.export, onPress: onExport }]]} button={(way) => <Tool icon={DotsThreeIcon} label={w.more} {...way} />} /> : null}
      flow={!count}
    >
      {children}
    </Workbench>
  );
}

/** A cell of words: a person's own keep their language and direction, and stop after four lines. */
const Cell = ({ children, record = false }: { children: string; record?: boolean }) => (
  <Words as="note" balance={false} {...(record ? { record: 'longer' as const } : null)}>
    {children}
  </Words>
);

function Decisions({ offered }: { offered: readonly Register[] }) {
  const log = useDecisionLog();
  if (!log.data) return <Framed offered={offered}>{log.isError ? <NotLoaded error={log.error} onRetry={() => void log.refetch()} /> : <Loading blocks={[{ kind: 'rows', count: 8 }]} />}</Framed>;
  return <DecisionTable log={log.data} offered={offered} />;
}

/** Where a decision stands, as a stone says it. */
const stoneOf = (d: DecisionItem) => (d.status === 'open' ? (d.late ? 'late' : 'open') : 'done');

function DecisionTable({ log, offered }: { log: DecisionLog; offered: readonly Register[] }) {
  const { locale, m, layout } = useLook();
  const router = useRouter();
  const client = useTRPCClient();
  const { project } = useSession();
  const w = useDecisionWords(log.today);
  const [exporting, setExporting] = useState(false);
  const columns = useDecisionColumns(log.decisions, w, layout === 'phone');
  const groups = groupsOf(log.decisions, 'all');
  const rows = groups.flatMap((g) => g.decisions);
  const kinds = m.money.decisions.kinds;
  return (
    <>
      <Framed at="log" offered={offered} {...(rows.length ? { count: formatNumber(locale, rows.length), onExport: () => setExporting(true) } : null)}>
        {rows.length ? (
          <FullTable
            label={w.table}
            columns={columns}
            rows={rows}
            idOf={(d) => d.id}
            groups={groups.map((g) => ({ id: g.id, name: w.groups[g.id], rows: g.decisions }))}
            onOpen={(d) => router.push(decisionHref(d))}
            entry={(d) => ({
              mark: <Stone state={stoneOf(d)} />,
              note: (
                <Words as="note" tone={d.late ? 'lateInk' : 'mute'}>
                  {[kinds[d.kind], dayOf(d) ? (d.late ? w.pastOf(d.decideBy!) : w.shortDay(dayOf(d)!)) : null, replacedOf(d, log.decisions).after ? w.replaced.state : null].filter(Boolean).join(' · ')}
                </Words>
              ),
            })}
          />
        ) : (
          <Nothing words={project?.archivedOn ? w.noneEver : w.noneIn.all} />
        )}
      </Framed>
      <ExportPanel open={exporting} onClose={() => setExporting(false)} title={w.export} link={({ format, language }) => client.decisions.exportLink.mutate({ projectId: project!.id, format, language })} />
    </>
  );
}

function useDecisionColumns(decisions: readonly DecisionItem[], w: DecisionPageWords, phone: boolean): Column<DecisionItem>[] {
  const { locale, m } = useLook();
  return useMemo(() => {
    const { kinds, statuses } = m.money.decisions;
    const day = (on: string | null) => (on ? w.shortDay(on) : '');
    const name = (d: DecisionItem) => questionOf(locale, d);
    const state = (d: DecisionItem) => (replacedOf(d, decisions).after ? w.replaced.state : statuses[d.status]);
    return [
      { id: 'question', title: w.columns.question, width: 'rest', cell: phone ? name : (d) => <Cell record>{name(d)}</Cell>, sort: name },
      { id: 'kind', title: w.columns.kind, width: 124, cell: (d) => kinds[d.kind], sort: (d) => kinds[d.kind] },
      { id: 'raised', title: w.columns.raised, width: 96, end: true, cell: (d) => day(d.raisedOn), sort: (d) => d.raisedOn },
      {
        id: 'by',
        title: w.columns.by,
        width: 116,
        end: true,
        cell: (d) =>
          d.late ? (
            <Words as="note" tone="lateInk" weight="600" figures>
              {w.pastOf(d.decideBy!)}
            </Words>
          ) : (
            day(d.decideBy)
          ),
        sort: (d) => d.decideBy,
      },
      { id: 'state', title: w.columns.state, width: 104, cell: state, sort: state },
      { id: 'chosen', title: w.columns.chosen, width: 220, cell: (d) => (d.chosen ? <Cell record>{optionLabel(locale, d.chosen)}</Cell> : '') },
      { id: 'reason', title: w.columns.reason, width: 240, cell: (d) => (d.reason ? <Cell record>{d.reason}</Cell> : '') },
      { id: 'decided', title: w.columns.decided, width: 150, cell: (d) => (d.decidedOn ? <Cell>{[d.decidedBy ? w.person(d.decidedBy) : null, day(d.decidedOn)].filter(Boolean).join(' · ')}</Cell> : ''), sort: (d) => d.decidedOn },
      { id: 'back', title: w.columns.back, width: 116, end: true, cell: (d) => day(d.lookBackOn), sort: (d) => d.lookBackOn },
      {
        id: 'outcome',
        title: w.columns.outcome,
        width: 220,
        cell: (d) =>
          d.outcome ? (
            <>
              <Cell>{w.outcomes[d.outcome]}</Cell>
              {d.outcomeNote ? <Cell record>{d.outcomeNote}</Cell> : null}
            </>
          ) : (
            ''
          ),
        sort: (d) => d.outcome,
      },
    ];
  }, [decisions, w, phone, locale, m]);
}

function Lessons({ offered }: { offered: readonly Register[] }) {
  const { locale, m } = useLook();
  const { project } = useSession();
  const router = useRouter();
  const { read, error, retry } = useLessons();
  const [exporting, setExporting] = useState(false);
  const w = useLessonWords(read?.today ?? '');
  const columns = useLessonColumns(w);
  if (!read)
    return (
      <Framed at="lessons" offered={offered}>
        {error ? <NotLoaded error={error} onRetry={retry} /> : <Loading blocks={[{ kind: 'rows', count: 8 }]} />}
      </Framed>
    );
  const { lessons } = read;
  return (
    <>
      <Framed at="lessons" offered={offered} {...(lessons.length ? { count: formatNumber(locale, lessons.length), onExport: () => setExporting(true) } : null)}>
        {lessons.length ? (
          <FullTable
            label={w.openAll}
            columns={columns}
            rows={lessons}
            idOf={(e) => e.id}
            onOpen={(e) => router.push(`${HOME.lessons}?entry=${e.id}` as Href)}
            entry={(e) => ({
              note: (
                <Words as="note" tone="mute">
                  {[e.label, w.day(e.raisedOn), costLines(locale, costOf(e))?.amount].filter(Boolean).join(' · ')}
                </Words>
              ),
            })}
          />
        ) : (
          <Nothing words={project?.archivedOn ? w.noneEver : w.emptyReader} />
        )}
      </Framed>
      <ExportOf open={exporting} register="lessons" name={m.registerPages.names.lessons} onClose={() => setExporting(false)} />
    </>
  );
}

function useLessonColumns(w: LessonPageWords): Column<Entry>[] {
  const { locale, m, layout } = useLook();
  const { of, sources } = useOrigins();
  const phone = layout === 'phone';
  return useMemo(() => {
    const f = m.registerPages.fields;
    const typed = (said: string) => (said ? <Cell record>{said}</Cell> : '');
    const list = (of: readonly string[]) => of.join(locale === 'ar' ? '، ' : ', ');
    return [
      { id: 'lesson', title: w.columns.lesson, width: 'rest', cell: phone ? (e) => own(locale, e.title) : (e) => typed(e.title), sort: (e) => e.title },
      { id: 'number', title: w.columns.number, width: 84, cell: (e) => e.label ?? '', sort: (e) => e.number },
      { id: 'happened', title: f.whatHappened, width: 240, cell: (e) => typed(written(e, 'whatHappened')) },
      { id: 'learned', title: f.learned, width: 240, cell: (e) => typed(written(e, 'learned')) },
      { id: 'next', title: f.nextTime, width: 240, cell: (e) => typed(written(e, 'nextTime')) },
      { id: 'owner', title: w.columns.owner, width: 140, cell: (e) => (e.owner ? typed(e.owner.name) : ''), sort: (e) => e.owner?.name ?? null },
      { id: 'state', title: w.columns.state, width: 110, cell: (e) => (m.registerPages.statuses.lesson as Record<string, string>)[e.status] ?? '', sort: (e) => e.status },
      { id: 'from', title: w.columns.from, width: 200, cell: (e) => typed(list(of(e).map((o) => o.label))) },
      {
        id: 'cost',
        title: w.columns.cost,
        width: 170,
        cell: (e) => {
          const said = costLines(locale, costOf(e));
          return said ? <Cell>{said.amount}</Cell> : '';
        },
        sort: (e) => costOf(e)?.amountMinor ?? null,
      },
      { id: 'tags', title: w.columns.tags, width: 150, cell: (e) => typed(list(e.tags)) },
      { id: 'who', title: w.columns.who, width: 190, cell: (e) => <Cell>{m.knowledge.scope[e.scope === 'organisation' ? 'shared' : 'kept']}</Cell>, sort: (e) => e.scope },
      { id: 'raised', title: w.columns.raised, width: 124, end: true, cell: (e) => w.day(e.raisedOn), sort: (e) => e.raisedOn },
      { id: 'sources', title: w.columns.sources, width: 170, cell: (e) => typed(sources({ m, locale }, e)) },
    ];
  }, [w, of, sources, phone, locale, m]);
}
