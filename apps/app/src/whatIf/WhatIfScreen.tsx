/**
 * What if… (docs/ui/pages/workbench.md section 7): a change to the plan as a question whose parts are pressed, the end
 * date that answers it, a drawing whose handle sets the same, and under that every date the contract gives. Nothing is
 * in the plan until the bar at the foot moves it there. For the project's managers alone: everyone else is sent to
 * Plan, and the server refuses them anyway.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { WHAT_IF_LIMITS, type WhatIfChange, type WhatIfPlan, type WhatIfUnlinked } from '@almodeer/domain';
import { planHomeWords, unlinkedDates, unlinkedWords, whatIfPageWords, type Locale } from '@almodeer/i18n';
import { Offers } from '../drawings/slip';
import { useInFrame } from '../kit/frame/FrameTop';
import { useLook } from '../kit/look';
import { Act, Awaited, Filter, Go, Loading, Menu, NotLoaded, Row, Rows, Second, Tool } from '../kit/parts';
import type { LoadingProps, MenuWay } from '../kit/parts/contract';
import { Words } from '../kit/Words';
import { Workbench } from '../kit/Workbench';
import { useManagesProject } from '../money/data';
import { usePlan, usePlanLive } from '../plan/data';
import { WaitsAct } from '../plan/WaitsAct';
import { useGoLiveWaits, type Waits } from '../plan/waits';
import { ManagersPage } from '../shell/NoPage';
import { useShut } from '../state/goOn';
import { ArrowUUpLeftIcon, CopyIcon, DotsThreeIcon, PencilSimpleIcon, PlusIcon, TrashIcon } from '../ui/icons';
import { web } from '../ui/web';
import { ContractDates, Counts, Headline } from './Answer';
import { partsOf, type Part } from './changes';
import { useWhatIfDates, useWhatIfPlan, type WhatIfDates } from './data';
import { Foot } from './Foot';
import { ideasOf } from './ideas';
import { KeptList, KeptMenu } from './KeptList';
import { changeOf, endIn, landsIn } from './landings';
import { MoneyPanel } from './MoneyPanel';
import { DeletePanel, LatePanel, PartPanel, RenamePanel, TasksPanel, TryPanel } from './Panels';
import { Rest } from './Rest';
import { Sentence } from './Sentence';
import { SideBySide } from './SideBySide';
import { Trying } from './Trying';
import { gainOf, useWhatIf, type Option, type View as Shown, type WhatIf } from './useWhatIf';

/** The list of what is kept, and the air between it and the change. */
const LIST = 266;
const GAP = 38;

type Open =
  | { kind: 'try'; adding: boolean }
  | { kind: 'part'; index: number; part: Part }
  | { kind: 'late' | 'tasks' | 'money' }
  | { kind: 'rename' | 'delete'; option: Option }
  | null;

/** The room that a change takes, while it is on its way: its question over the answer, the two forecasts, its drawing, and the dates in words. */
const coming = (phone: boolean): LoadingProps['blocks'] =>
  [{ kind: 'large' }, { kind: 'button' }, { kind: 'drawing', height: phone ? 200 : 130 }, { kind: 'words', count: phone ? 2 : 3 }];

export default function WhatIfScreen({ view = 'one' }: { view?: Shown }) {
  const { locale, layout, m } = useLook();
  const manages = useManagesProject();
  const dates = useWhatIfDates();
  const plan = useWhatIfPlan();
  usePlanLive();
  const w = useMemo(() => whatIfPageWords(locale, dates.data?.today ?? '2027-01-01'), [locale, dates.data?.today]);
  // On a phone what is tried has the window to itself: its action stands in the tab bar's place.
  useInFrame({ name: w.name, back: { words: m.nav.plan, href: '/plan/schedule' }, alone: true });
  if (!manages) return <ManagersPage name={w.name} back={{ words: m.nav.spaces.plan, href: '/plan' }} />;
  if (dates.data && plan.data) return <Desk dates={dates.data} plan={plan.data.plan} view={view} />;
  const failed = dates.isError ? dates : plan.isError ? plan : null;
  return (
    <Workbench name={w.name} flow>
      {failed ? (
        <NotLoaded error={failed.error} onRetry={() => void Promise.all([dates.refetch(), plan.refetch()])} />
      ) : (
        <Loading blocks={coming(layout === 'phone')} />
      )}
    </Workbench>
  );
}

function Desk({ dates, plan, view }: { dates: WhatIfDates; plan: WhatIfPlan; view: Shown }) {
  const page = useWhatIf(dates, plan, view);
  const { w, chosen, options, go, begin, change } = page;
  const { layout, locale } = useLook();
  const phone = layout === 'phone';
  const waits = useGoLiveWaits(usePlan().data);
  const [open, setOpen] = useState<Open>(null);
  const close = useShut(open, setOpen);
  // Side by side, the bar moves the one that is ticked: the first shown until another is.
  const [ticked, setTicked] = useState<string | null>(null);
  const pickable = page.shown.filter((o) => o.state !== 'moved');
  const picked = pickable.find((o) => o.key === ticked) ?? pickable[0] ?? null;
  const acted = view === 'side' ? picked : chosen;
  const some = options.length > 0;
  // Without a task there is no date to move, and the contract's own would be read as the plan's.
  const nothing = !plan.schedule.tasks.length && !plan.agile;
  // While no work leads to go-live, no change moves it: that is said in the place of its day. With milestones alone nothing can be changed at all.
  const asIs = dates.planAsIs?.key.unlinked ?? null;
  const unlinked = (view === 'one' && page.answer ? page.answer.key.unlinked : asIs) ?? null;
  const bare = asIs?.work === false && chosen?.state !== 'moved';
  // With nothing in it, the group of tools would stand in the phone's bar as an empty capsule.
  const tries = !dates.finished && !nothing && !bare;
  const tryOut = () => setOpen({ kind: 'try', adding: false });
  const listed = layout === 'desktop' && view === 'one' && some;
  const editable = chosen && chosen.state !== 'moved' ? chosen : null;
  const replace = (index: number) => (next: WhatIfChange) => editable && change(editable, editable.changes.map((c, i) => (i === index ? next : c)));
  const editing = open?.kind === 'part' && editable?.changes[open.index] ? { ...open, change: editable.changes[open.index]! } : null;
  const onDelete = (option: Option) => setOpen({ kind: 'delete', option });

  const body =
    bare && asIs ? (
      <Said title={unlinkedWords(locale).title} body={contractAsks(locale, plan, asIs)}>
        <Go href="/plan/schedule?add=task">{unlinkedWords(locale).add}</Go>
      </Said>
    ) : view === 'side' ? (
      <SideBySide page={page} picked={picked} onPick={(option) => setTicked(option.key)} />
    ) : dates.finished && !chosen ? (
      <Said title={w.finished.title} body={w.finished.body} />
    ) : page.looked === 'gone' && page.arriving && !nothing ? (
      <View style={{ gap: 18 }}>
        <View role="alert">
          <Words>{w.says.gone}</Words>
        </View>
        <Start page={page} begin={begin} first={!some} />
      </View>
    ) : page.looked === 'gone' ? (
      <View style={{ gap: 6, paddingTop: 12 }}>
        <View role="alert">
          <Words>{w.gone}</Words>
        </View>
        <View style={{ flexDirection: 'row' }}>
          <Act href="/plan/what-if">{w.name}</Act>
        </View>
      </View>
    ) : page.looked !== 'here' ? (
      <Awaited looked={page.looked} reading={page.reading} blocks={coming(phone)} />
    ) : nothing && !chosen ? (
      <Said title={w.noPlan.title} body={w.noPlan.body}>
        <Go href="/plan/schedule">{w.noPlan.schedule}</Go>
      </Said>
    ) : !chosen ? (
      <Start page={page} begin={begin} first={!some} />
    ) : (
      <One page={page} option={chosen} setOpen={setOpen} replace={replace} />
    );

  const answered = (
    <>
      {unlinked && !bare ? <Unlinked words={contractAsks(locale, plan, unlinked)} waits={waits} /> : null}
      {body}
    </>
  );

  return (
    <Workbench
      name={w.name}
      count={dates.kept.length ? w.count(w.kept, dates.kept.length) : undefined}
      views={
        some ? (
          <Filter
            label={w.views.label}
            kinds={[
              { id: 'one', words: w.views.one },
              { id: 'side', words: w.views.side },
            ]}
            chosen={view}
            onChoose={(id: Shown) => go(id)}
          />
        ) : undefined
      }
      end={
        acted || tries ? (
          <>
            {acted ? <MoreMenu page={page} option={acted} setOpen={setOpen} /> : null}
            {!tries ? null : phone ? (
              <Tool icon={PlusIcon} label={w.try} onPress={tryOut} />
            ) : (
              <View style={{ marginStart: 10 }}>
                <Second onPress={tryOut}>{w.try}</Second>
              </View>
            )}
          </>
        ) : undefined
      }
      foot={
        acted ? (
          <View style={listed ? { marginStart: LIST + GAP } : null}>
            <Foot page={page} option={acted} named={view === 'side'} onDelete={onDelete} />
          </View>
        ) : undefined
      }
      flow
    >
      {listed ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: GAP, paddingTop: 4 }}>
          <View style={[{ width: LIST, paddingStart: 14, marginStart: -14 }, web({ position: 'sticky', top: 12, maxHeight: 'calc(100vh - 90px)', overflowY: 'auto', boxSizing: 'content-box' })]}>
            <KeptList page={page} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>{answered}</View>
        </View>
      ) : (
        <View style={{ paddingTop: 4 }}>
          {view === 'one' && some ? (
            <View style={{ marginStart: -12, marginBottom: phone ? 6 : 0 }}>
              <KeptMenu page={page} />
            </View>
          ) : null}
          {answered}
        </View>
      )}
      {open?.kind === 'try' ? (
        <TryPanel
          key={String(open.adding)}
          page={page}
          adding={open.adding}
          onClose={close}
          onPick={(next) => {
            close();
            if (open.adding && editable) change(editable, [...editable.changes, next]);
            else begin(next);
          }}
        />
      ) : null}
      {editing ? <PartPanel key={editing.part} page={page} change={editing.change} part={editing.part} onClose={close} onChange={replace(editing.index)} /> : null}
      {open?.kind === 'late' ? <LatePanel page={page} onClose={close} /> : null}
      {open?.kind === 'tasks' ? <TasksPanel page={page} onClose={close} /> : null}
      {open?.kind === 'money' ? <MoneyPanel page={page} onClose={close} /> : null}
      {open?.kind === 'rename' ? <RenamePanel key={open.option.id} page={page} option={open.option} onClose={close} /> : null}
      {open?.kind === 'delete' ? <DeletePanel key={open.option.id} page={page} option={open.option} onClose={close} /> : null}
    </Workbench>
  );
}

/** "The contract asks for 30 September.", or the two days it gives. When the work ends is what each change answers. */
const contractAsks = (locale: Locale, plan: WhatIfPlan, { taskId, contract, source }: WhatIfUnlinked): string =>
  unlinkedDates(locale, { contract: { date: contract, source, other: plan.schedule.tasks.find(({ id }) => id === taskId)?.altDeadline, off: plan.off?.[taskId] } }, plan.today);

/** While no work leads to go-live: why nothing here gives it a day, once, over all that is tried. */
function Unlinked({ words, waits }: { words: string; /** Null where only the change leaves go-live with no work before it. */ waits: Waits | null }) {
  const { locale } = useLook();
  return (
    <View style={{ gap: 4, maxWidth: 600, paddingTop: 8, marginBottom: 18 }}>
      <Words weight="600">{unlinkedWords(locale).title}</Words>
      <Words tone="mute">{words}</Words>
      {waits ? <WaitsAct waits={waits} /> : null}
    </View>
  );
}

/** What is done with the whole of one: its name, a copy of it, and taking it away. */
function MoreMenu({ page, option, setOpen }: { page: WhatIf; option: Option; setOpen: (open: Open) => void }) {
  const { w, duplicate, letGo, putBack } = page;
  const groups: MenuWay[][] = [
    [...(option.state === 'moved' ? [] : [{ words: w.menu.rename, icon: PencilSimpleIcon, onPress: () => setOpen({ kind: 'rename', option }) }]), ...(option.changes.length ? [{ words: w.menu.duplicate, icon: CopyIcon, onPress: () => duplicate(option) }] : [])],
    [
      ...(option.state === 'edited' ? [{ words: w.bar.back, icon: ArrowUUpLeftIcon, directional: true, onPress: () => putBack(option) }] : []),
      option.state === 'fresh' ? { words: w.bar.drop, icon: TrashIcon, onPress: () => letGo(option) } : { words: w.menu.delete, icon: TrashIcon, onPress: () => setOpen({ kind: 'delete', option }) },
    ],
  ];
  return (
    <View>
      <Menu label={w.more} button={(way) => <Tool icon={DotsThreeIcon} label={w.more} {...way} />} groups={groups} />
    </View>
  );
}

interface OneProps {
  page: WhatIf;
  option: Option;
  setOpen: (open: Open) => void;
  replace: (index: number) => (next: WhatIfChange) => void;
}

/** One option: what it asks, the end date that answers it, a drawing for each change, and what they would do together. */
function One({ page, option, setOpen, replace }: OneProps) {
  const { w, result, frozen, recordPending } = page;
  const { c, layout, locale } = useLook();
  const phone = layout === 'phone';
  const moved = option.state === 'moved';
  const { changes } = option;
  const names = frozen ? { ...frozen.names, money: frozen.money } : page.plan;
  const add =
    changes.length < WHAT_IF_LIMITS.changes ? (
      <Act small={!phone} onPress={() => setOpen({ kind: 'try', adding: true })}>
        {w.addAnother}
      </Act>
    ) : (
      <Words as="note" tone="mute">
        {w.fill(w.full, { max: WHAT_IF_LIMITS.changes })}
      </Words>
    );
  const said = moved ? (
    <View style={{ gap: 12 }}>
      {changes.map((change, i) => {
        const parts = partsOf(locale, w, change, names);
        return parts ? <Sentence key={i} w={w} change={change} parts={parts} /> : <Words key={i}>{w.says.gone}</Words>;
      })}
      <Words as="note" tone="mute">
        {frozen || recordPending ? w.bar.record : w.bar.noRecord}
      </Words>
    </View>
  ) : result ? (
    <Trying
      key={option.key}
      page={page}
      changes={changes}
      result={result}
      onFollow={(index, next) => page.follow(option, changes.map((c, i) => (i === index ? next : c)))}
      onChange={(index, next) => replace(index)(next)}
      onPart={(index, part) => setOpen({ kind: 'part', index, part })}
      {...(changes.length > 1 ? { onTakeOut: (index: number) => page.change(option, changes.filter((_, j) => j !== index)) } : {})}
      answer={<Headline page={page} />}
      end={add}
    />
  ) : null;
  const skipped = result?.skipped.length ?? 0;
  const rule = <View style={{ height: 1, backgroundColor: c.hair }} />;
  return (
    <View style={{ gap: phone ? 24 : 12 }}>
      {said}
      {moved ? <Headline page={page} /> : null}
      {result ? (
        <>
          {rule}
          <View style={{ gap: phone ? 14 : 10 }}>
            <Counts page={page} />
            {skipped ? (
              <Words as="note" tone="mute">
                {w.count(w.answer.skipped, skipped)}
              </Words>
            ) : null}
          </View>
          <ContractDates page={page} />
          <Rest page={page} onLate={() => setOpen({ kind: 'late' })} onTasks={() => setOpen({ kind: 'tasks' })} onMoney={() => setOpen({ kind: 'money' })} />
          {phone && !moved ? (
            <Words as="note" tone="mute">
              {w.bar.stays}
            </Words>
          ) : null}
        </>
      ) : recordPending && moved ? (
        <Loading blocks={[{ kind: 'title' }, { kind: 'words', count: 3 }]} />
      ) : null}
    </View>
  );
}

/** Nothing kept yet: a few questions from this project's own plan, each with what it would do, and tried by a press. */
function Start({ page, begin, first }: { page: WhatIf; begin: (change: WhatIfChange) => void; first: boolean }) {
  const { w, plan } = page;
  const { locale } = useLook();
  const { asIs, ideas } = useMemo(() => ideasOf(locale, w, plan), [locale, w, plan]);
  const moves = planHomeWords(locale, plan.today).moves;
  const end = endIn(asIs, plan.off);
  const open = (kind: string) => begin(ideas.find((idea) => idea.kind === kind)!.change);
  return (
    <View style={{ gap: 18, paddingTop: 12, maxWidth: 1040 }}>
      <Said title={first ? w.start.title : w.trying.title} body={w.start.body} />
      {end ? (
        <Offers today={plan.today} milestones={[end]} lands={landsIn(asIs)} changes={ideas.map(({ kind, words, dates }) => changeOf({ id: kind, words, dates }, asIs, moves))} onOpen={open} />
      ) : (
        // Without a day in the contract there is nothing to be late for: what each does to the end is all there is to say.
        <Rows label={w.trying.title}>
          {ideas.map(({ kind, words, dates }) => (
            <Row key={kind} plain name={<Words>{words}</Words>} note={gainOf(w, dates, 'plan')} caret open={{ onPress: () => open(kind) }} />
          ))}
        </Rows>
      )}
    </View>
  );
}

function Said({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <View style={{ gap: 6, maxWidth: 600, paddingTop: 8 }}>
      <Words as="title" heading={2}>
        {title}
      </Words>
      <Words tone="mute">{body}</Words>
      {children ? <View style={{ flexDirection: 'row', marginTop: 12 }}>{children}</View> : null}
    </View>
  );
}
