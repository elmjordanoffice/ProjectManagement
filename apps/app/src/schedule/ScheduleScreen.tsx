import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { View } from 'react-native';
import { scheduleWords } from '@almodeer/i18n';
import { useInFrame } from '../kit/frame/FrameTop';
import { useLook } from '../kit/look';
import { Act, Either, Filter, Go, Loading, NotLoaded, NotShared, Second, Showing, Tool } from '../kit/parts';
import { Words } from '../kit/Words';
import { Workbench } from '../kit/Workbench';
import { useSlow } from '../lib/instant/Provider';
import { useCanUndo } from '../plan/actions';
import { CalendarSheet } from '../plan/CalendarSheet';
import { ContractMilestonesOffer } from '../plan/ContractMilestones';
import { WaitsLine } from '../plan/WaitsList';
import { usePlan, useSeesPlan, type PlanSnapshot } from '../plan/data';
import { PasteSheet } from '../plan/PasteSheet';
import { QuickAddSheet } from '../plan/QuickAdd';
import { useHeard } from '../plan/said';
import { rowAfter } from '../plan/selection';
import { AddSprintsSheet } from '../plan/SprintLane';
import { PlanExportSheet, PlanImportSheet } from '../plan/Transfer';
import { useHereRef } from '../shell/usePlaces';
import { RefusedLines } from '../sprints/RefusedLines';
import { ArrowUUpLeftIcon, ArrowUUpRightIcon, PlusIcon } from '../ui/icons';
import { isWeb } from '../ui/web';
import { HeldBar, MoveBar, MovedBar, PhoneAnswer, PickBar, PlanningBar, SaidBar } from './Bars';
import { EmptySchedule } from './EmptySchedule';
import { filtersOf, LayersMenu, MoreMenu, WHAT_IF, ZoomMenu } from './Menus';
import { MovesPanel } from './MovesPanel';
import { NewDaysPanel, Stays } from './NewDaysBar';
import { AssignPanel, KeysPanel, RemovePanel, ShiftPanel } from './Panels';
import { useViewers } from '../state/Live';
import { useSession } from '../state/session';
import { useManages } from '../status/data';
import { NameBack, NewName } from './NewName';
import { ByDate, ByPhase } from './Phone';
import { Slide } from './Slide';
import { StartPanel } from './StartPanel';
import type { Place } from './Surface';
import type { ScheduleRow } from './work';
import { Table, type TableHandle } from './Table';
import { Timeline, type TimelineHandle } from './Timeline';
import { sentenceOf, useSchedule, type SchedulePage } from './useSchedule';
import { useScheduleKeys } from './useScheduleKeys';

/** The Schedule: every task on its days, as planned or from today, and everything that is done to them. */
export function ScheduleScreen() {
  const { locale, m, layout } = useLook();
  const sees = useSeesPlan();
  const plan = usePlan();
  const { me, project } = useSession();
  const viewers = useViewers(sees ? (project?.id ?? null) : null);
  const w = useMemo(() => scheduleWords(locale, plan.data?.today ?? ''), [locale, plan.data?.today]);
  useInFrame({ name: w.name });
  if (plan.data && sees) return <Desk snapshot={plan.data} viewers={viewers.filter((v) => v.userId !== me.user.id).map((v) => v.name)} />;
  return (
    <Workbench name={w.name} flow>
      {!sees ? (
        <NotShared back={{ words: m.nav.spaces.today, href: '/today' }} />
      ) : plan.isError ? (
        <NotLoaded error={plan.error} onRetry={() => void plan.refetch()} />
      ) : (
        <Loading blocks={layout === 'phone' ? [{ kind: 'button' }, { kind: 'rows', count: 7 }] : [{ kind: 'button' }, { kind: 'drawing', height: 44 }, { kind: 'rows', count: 8 }]} />
      )}
    </Workbench>
  );
}

function Desk({ snapshot, viewers }: { snapshot: PlanSnapshot; viewers: string[] }) {
  const page = useSchedule(snapshot);
  const { w, phone, reading, chosen, canEdit, rows, drawn, naming } = page;
  const { layout, m } = useLook();
  const manages = useManages();
  const desktop = layout === 'desktop';
  const [said, hush] = useHeard(!page.taskOpen);
  const slow = useSlow();
  const area = useRef<ComponentRef<typeof View>>(null);
  const timeline = useRef<TimelineHandle>(null);
  const table = useRef<TableHandle>(null);
  const show = useCallback((id: string) => {
    const at = timeline.current ?? table.current;
    if (at) at.show(id);
    // A phone's list is the page itself.
    else if (isWeb) (area.current as unknown as HTMLElement | null)?.querySelector(`[data-row="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'center' });
  }, []);
  useScheduleKeys(page, area, show);
  const { atToday, atRow, seenRow } = page;
  useEffect(() => {
    if (atToday) timeline.current?.toToday();
  }, [atToday]);
  useEffect(() => {
    if (!atRow || !rows.some((row) => row.task.id === atRow)) return;
    timeline.current?.toRow(atRow);
    seenRow();
  }, [atRow, rows, seenRow]);
  // On a phone the answer is read at the top of the list; its action says it again once that has gone.
  const [gone, setGone] = useState(false);
  const top = useRef<ComponentRef<typeof View>>(null);
  const answering = phone && reading === 'today';
  useEffect(() => {
    const node = top.current as unknown as Element | null;
    if (!isWeb || !answering || !node) return;
    const seen = new IntersectionObserver(([entry]) => setGone(!entry!.isIntersecting));
    seen.observe(node);
    return () => seen.disconnect();
  }, [answering]);

  const empty = snapshot.tasks.length === 0;
  const kept = keptOf(page);
  const waits = reading === 'today' || chosen.size > 0;
  const AddButton = waits ? Second : Go;
  const whatIf = canEdit ? WHAT_IF : null;
  const letGo = () => {
    page.setReturnTo(page.current);
    page.chooseNone();
  };
  const { answer, forgetMade, open } = page;
  // Whatever is said after it takes its place: that it was undone, say.
  useEffect(() => {
    if (said) forgetMade();
  }, [said, forgetMade]);
  const answers = {
    answer,
    w,
    whatIf,
    onPeople: () => page.setOpen('newDays'),
    onUndo: () => {
      answer?.made?.undo();
      forgetMade();
      page.setReturnTo(page.current);
    },
    onGone: () => {
      forgetMade();
      page.setReturnTo(page.current);
    },
  };
  const picks = chosen.size > 0 && canEdit;
  const bar =
    picks ? (
      <PickBar snapshot={snapshot} chosen={chosen} w={w} outline onAssign={() => page.setOpen('assign')} onShift={() => page.setOpen('shift')} onDelete={() => page.setOpen('remove')} onClear={letGo} />
    ) : page.moved ? (
      <MovedBar
        moved={page.moved.count}
        undo={() => {
          page.moved!.undo();
          page.forgetMoved();
        }}
        w={w}
      />
    ) : answer || (!phone && reading === 'today') ? (
      <MoveBar {...answers} landing={page.landing} waits={page.goLiveWaits} move={page.move} />
    ) : reading === 'today' ? (
      page.move?.count ? (
        <HeldBar landing={page.landing} move={page.move} w={w} gone={gone} />
      ) : null
    ) : null;

  return (
    <Workbench
      name={w.name}
      // A tablet's line has no room for both, and the first filter under it says how many there are.
      count={empty || (layout === 'tablet' && kept.length) ? undefined : w.count(w.tasks, snapshot.counts.tasks)}
      news={kept.length ? <KeptDates parts={kept} /> : undefined}
      one={empty ? undefined : <PhoneShowing page={page} />}
      views={empty || phone ? undefined : <Filter label={w.views} kinds={[{ id: 'timeline', words: w.timeline }, { id: 'table', words: w.table }]} chosen={page.view} onChoose={page.setView} />}
      end={
        <>
          {desktop && manages ? (
            <View style={{ marginEnd: 10 }}>
              <Act small href={WHAT_IF}>
                {m.whatIf.title}
              </Act>
            </View>
          ) : null}
          {desktop && canEdit ? <UndoTools page={page} /> : null}
          {empty && !canEdit ? null : (
            <View>
              <MoreMenu page={page} />
            </View>
          )}
          {!canEdit ? null : phone ? <Tool icon={PlusIcon} label={w.add} onPress={() => page.add()} /> : (
            <View style={{ marginStart: 10 }}>
              <AddButton onPress={() => page.add()}>{w.add}</AddButton>
            </View>
          )}
        </>
      }
      row={
        empty || phone ? undefined : (
          <>
            {/* With larger text the filters take a second line rather than run out of the window. */}
            <View style={{ flexShrink: 1 }}>
              <Filter small label={w.show} kinds={filtersOf(page, false)} chosen={page.filter} onChoose={page.setFilter} />
            </View>
            <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }, desktop ? { marginStart: 'auto' } : { width: '100%', justifyContent: 'space-between' }]}>
              <Readings page={page} />
              {page.view === 'timeline' ? <ZoomMenu page={page} onToday={() => timeline.current?.toToday()} /> : null}
              {page.view === 'timeline' && desktop ? <LayersMenu page={page} /> : null}
            </View>
          </>
        )
      }
      foot={
        said || slow || bar || answer ? (
          <Stays asked={!!answer?.made?.saved} held={open !== null || page.taskOpen} onGone={forgetMade}>
            <View style={{ gap: 8 }}>
              {/* One of them at a time. Over the tools of what is chosen, which stay for the next press. */}
              {answer ? picks || page.moved ? <MoveBar {...answers} place="said" landing={null} waits={null} move={null} /> : null : said ? <SaidBar said={said} w={w} onGone={hush} onBack={() => page.setReturnTo(page.current)} /> : slow ? <PlanningBar /> : null}
              {bar}
            </View>
          </Stays>
        ) : undefined
      }
    >
      {empty && !naming ? (
        <>
          <Aside page={page} viewers={viewers} />
          <EmptySchedule today={snapshot.today} contract={page.contract?.on ?? null} canEdit={canEdit} w={w} onImport={() => page.setOpen('import')} />
        </>
      ) : (
        <>
          <Aside page={page} viewers={viewers} />
          <View ref={area} style={phone ? null : { flex: 1, minHeight: 0 }}>
            {answering ? (
              <View ref={top}>
                <PhoneAnswer landing={page.landing} waits={page.goLiveWaits} move={page.move} w={w} whatIf={whatIf} />
              </View>
            ) : null}
            {drawn.length ? <Rows page={page} timeline={timeline} table={table} /> : <NoneShown page={page} />}
          </View>
          {phone && canEdit && !page.several ? <Slide page={page} area={area} /> : null}
        </>
      )}
      <Panels page={page} />
    </Workbench>
  );
}

/** The contract's dates that were missed, or that none was. What would still be missed is a forecast: "From today" says it, with what it rests on. While no work leads to one, nothing says that all of them are kept. */
function keptOf({ w, snapshot }: SchedulePage) {
  const { datesMissed: missed, datesMetLate: late, noDatePassed, datesExpectedMissed, datesUnlinked, done, tasks } = snapshot.counts;
  // Nothing more is said of a project whose work is all done.
  return w.keptDates({ missed, late, none: noDatePassed && datesExpectedMissed === 0 && !datesUnlinked && done < tasks });
}

function KeptDates({ parts }: { parts: ReturnType<typeof keptOf> }) {
  return (
    <View testID="schedule-contract-dates" style={{ flexShrink: 1 }}>
      <Words as="note">
        {parts.map(({ words, tone, weight }) => (
          <Words key={words} tone={tone} {...(weight ? { weight } : {})}>
            {words}
          </Words>
        ))}
      </Words>
    </View>
  );
}

function UndoTools({ page: { w, actions } }: { page: SchedulePage }) {
  const can = useCanUndo();
  return (
    <>
      <Tool icon={ArrowUUpLeftIcon} directional label={w.undo} keys="Control+Z Meta+Z" off={!can.undo} onPress={() => void actions.undo()} />
      <Tool icon={ArrowUUpRightIcon} directional label={w.redo} keys="Control+Shift+Z Meta+Shift+Z" off={!can.redo} onPress={() => void actions.redo()} />
    </>
  );
}

const readingsOf = (w: SchedulePage['w']) => [{ id: 'plan', words: w.reading.plan }, { id: 'today', words: w.reading.today }] as const;

function Readings({ page: { w, reading, setReading } }: { page: SchedulePage }) {
  return <Either label={w.reading.label} ways={readingsOf(w)} chosen={reading} onChoose={setReading} />;
}

/** What stands over the rows on a phone: by date or by phase, which tasks, and by which dates. */
function PhoneShowing({ page }: { page: SchedulePage }) {
  const { w, phoneView, setPhoneView, filter, setFilter, reading, setReading } = page;
  const short = filtersOf(page, true);
  return (
    <Showing
      groups={[
        { label: w.views, kinds: [{ id: 'date', words: w.byDate }, { id: 'phase', words: w.byPhase }], chosen: phoneView, onChoose: (id) => setPhoneView(id as typeof phoneView) },
        { label: w.show, kinds: filtersOf(page, false).map((kind, i) => ({ ...kind, short: short[i]!.words })), chosen: filter, onChoose: (id) => setFilter(id as typeof filter) },
        { label: w.reading.label, kinds: readingsOf(w), chosen: reading, usual: 'plan', onChoose: (id) => setReading(id as typeof reading) },
      ]}
    />
  );
}

/** What the Schedule doesn't hold yet, one short line each, and who else has it open. */
function Aside({ page, viewers }: { page: SchedulePage; viewers: string[] }) {
  const { w, snapshot, canEdit, filter } = page;
  const out = snapshot.agile?.notInSprint ?? 0;
  const first = filter === 'conflicts' ? [...page.conflicts][0] : undefined;
  return (
    <>
      {canEdit ? <ContractMilestonesOffer w={w} /> : null}
      <WaitsLine plan={snapshot} said={page.reading === 'today'} />
      {out ? (
        <View testID="schedule-not-in-sprint" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14 }}>
          <Words as="note">{w.count(w.sprints.out, out)}</Words>
          <Act small href="/plan/backlog">
            {w.sprints.backlog}
          </Act>
        </View>
      ) : null}
      {first ? <Broken page={page} id={first[0]} /> : null}
      {page.naming?.fresh ? <NameBack /> : null}
      <RefusedLines lines={page.lines} />
      {viewers.length ? (
        <Words as="note" tone="mute">
          {w.fill(w.alsoOpen, { names: w.names(viewers) })}
        </Words>
      ) : null}
    </>
  );
}

/** Why a row can't be kept as it is written, and the one way out of it. */
function Broken({ page, id }: { page: SchedulePage; id: string }) {
  const { m } = useLook();
  const { w, snapshot, conflicts, canEdit, actions } = page;
  const task = snapshot.tasks.find((x) => x.id === id);
  const { why, linkId } = conflicts.get(id)!;
  if (!task) return null;
  const link = snapshot.links.find((x) => x.id === linkId);
  const { type, date } = task.constraint;
  const rule = why === 'summaryRule' ? `: ${[m.plan.constraints[type], date && w.day(date)].filter(Boolean).join(' ')}` : '';
  const fix = () => void (link ? actions.removeLink(link) : actions.updateTask(task, { constraint: { type: 'ASAP', date: null } }));
  return (
    <View role="status" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14 }}>
      <Words as="note">
        <Words weight="600">{task.name}</Words> {w.conflict[why]}
        {rule}
      </Words>
      {canEdit ? (
        <Act small onPress={fix}>
          {w.fix[link ? 'link' : rule ? 'rule' : 'dates']}
        </Act>
      ) : null}
    </View>
  );
}

function NoneShown({ page: { w, setFilter } }: { page: SchedulePage }) {
  return (
    <View style={{ paddingVertical: 24, gap: 10 }}>
      <Words tone="mute">{w.noneShown}</Words>
      <View style={{ flexDirection: 'row' }}>
        <Act onPress={() => setFilter('all')}>{w.showAll}</Act>
      </View>
    </View>
  );
}

const NONE_MOVED: ReadonlyMap<string, ScheduleRow> = new Map();

function Rows({ page, timeline, table }: { page: SchedulePage; timeline: React.RefObject<TimelineHandle | null>; table: React.RefObject<TableHandle | null> }) {
  const { w, snapshot, rows, drawn, reading, contract, lane, naming } = page;
  const every = page.every.length ? page.every : drawn;
  const place = useHereRef<Place | null>('timeline', null);
  const tablePlace = useHereRef<Place | null>('table', null);
  const said = sentenceOf(page);
  if (page.phone) {
    const list = { rows, today: snapshot.today, reading, w, onOpen: page.openTask, picks: page.several ? page.chosen : null, onChoose: page.choose, detailOf: page.detailOf, saidOf: page.saidOf, moved: page.pulling?.moved ?? NONE_MOVED };
    return page.phoneView === 'date' ? <ByDate {...list} /> : <ByPhase {...list} every={every} contract={contract} lane={lane} onFold={page.fold} />;
  }
  const field = naming ? <NewName key={naming.nth} milestone={naming.milestone} w={w} onPut={page.putName} onClose={page.stopNaming} /> : null;
  if (page.view === 'table') {
    return (
      <Table
        ref={table}
        rows={drawn}
        plan={snapshot}
        today={snapshot.today}
        reading={reading}
        chosen={page.chosen}
        changed={page.changed}
        current={page.current}
        detailOf={page.detailOf}
        w={w}
        editing={page.editing}
        onEdit={page.edit}
        onSave={(at, text) => void page.save(at, text)}
        onOpen={page.openTask}
        onFold={page.fold}
        onChoose={page.choose}
        onCurrent={page.stand}
        naming={field}
        place={tablePlace}
      />
    );
  }
  return (
    <Timeline
      ref={timeline}
      rows={drawn}
      every={every}
      links={snapshot.links}
      today={snapshot.today}
      contract={contract}
      reading={reading}
      zoom={page.zoom}
      layers={page.layers}
      chosen={page.chosen}
      changed={page.changed}
      several={page.several}
      current={page.current}
      canEdit={page.canEdit}
      lane={lane}
      sentence={said}
      sayings={page.sayings}
      saidOf={page.saidOf}
      w={w}
      pulling={page.pulling}
      put={page.put}
      daysSaid={page.daysSaid}
      live={snapshot.keyDate?.taskId ?? null}
      onPull={page.setPull}
      onDrop={(pull) => void page.drop(pull)}
      onOpen={page.openTask}
      onFold={page.fold}
      onChoose={page.choose}
      onCurrent={page.stand}
      onHold={page.hold}
      naming={field}
      place={place}
    />
  );
}

/** Whatever is open over the Schedule. */
function Panels({ page }: { page: SchedulePage }) {
  const { open, close, snapshot, chosen, w, canEdit, paste, starting, layers, zoom } = page;
  const { agile } = snapshot;
  const some = { snapshot, chosen, w, onClose: close };
  return (
    <>
      {open === 'assign' ? <AssignPanel {...some} /> : null}
      {open === 'shift' ? <ShiftPanel {...some} /> : null}
      {open === 'remove' ? (
        <RemovePanel
          {...some}
          onDone={() => {
            close();
            page.setReturnTo(rowAfter(page.rows.map((row) => row.task), chosen));
            page.chooseNone();
          }}
        />
      ) : null}
      {open === 'moves' && page.preview ? <MovesPanel preview={page.preview} snapshot={snapshot} w={w} onOpen={page.openTask} onClose={close} /> : null}
      {open === 'newDays' && page.answer ? <NewDaysPanel of={page.answer.of} today={snapshot.today} onOpen={page.openTask} onClose={close} /> : null}
      {open === 'keys' ? <KeysPanel canEdit={canEdit} w={w} onClose={close} /> : null}
      {open === 'export' ? <PlanExportSheet open snapshot={snapshot} zoom={zoom === 'fit' ? 'months' : zoom} critical={layers.path} baseline={layers.baseline} onClose={close} /> : null}
      {canEdit ? (
        <>
          {open === 'days' ? <CalendarSheet snapshot={snapshot} onClose={close} /> : null}
          <PlanImportSheet open={open === 'import'} onClose={close} />
          <QuickAddSheet open={open === 'quickAdd' || open === 'quickMilestone'} milestone={open === 'quickMilestone'} snapshot={snapshot} change={page.carrying} onClose={close} onAdded={page.setReturnTo} />
          {paste ? <PasteSheet snapshot={snapshot} text={paste.text} afterTaskId={paste.afterTaskId} onClose={() => page.setPaste(null)} /> : null}
          {starting ? <StartPanel key={starting.task.id} row={starting} snapshot={snapshot} reading={page.reading} w={w} onStart={(day) => page.startOn(starting.task, day)} onClose={page.stopStarting} /> : null}
        </>
      ) : null}
      {open === 'sprints' && agile ? <AddSprintsSheet weeks={agile.sprintWeeks} onClose={close} /> : null}
    </>
  );
}
