import { useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { entryLabel, RAID_KINDS, type RaidKind } from '@almodeer/domain';
import { interpolate, isolate, riskPageWords, type RiskPageWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Face, Stone } from '../../drawings';
import { Act, Acts, BackTo, Done, Drop, Facts, Field, Filter, FootBar, FullTable, Go, Loading, Menu, NotLoaded, NotSaved, Panel, Pill, Pills, Showing, Target, Tool, useFound, useInFrame, useLook, useTell, Views, Words, Workbench } from '../../kit';
import type { TableGroup } from '../../kit/parts/contract';
import { kept as device } from '../../lib/kept';
import { useKeptKey } from '../../lib/useKept';
import { httpStatus, useTRPCClient } from '../../lib/trpc';
import { NothingYours } from '../../shell/NoPage';
import { useHere } from '../../shell/usePlaces';
import { useShut } from '../../state/goOn';
import { useSession } from '../../state/session';
import { Icon } from '../../ui';
import { DotsThreeIcon, FunnelIcon, MagnifyingGlassIcon, PlusIcon, SlidersHorizontalIcon, XIcon } from '../../ui/icons';
import { useGaps, usePageViews, useRefreshRegisters, type Entry } from '../data';
import { useTableSaid } from '../useTableSaid';
import { sourcesText } from '../words';
import { ByContract } from './ByContract';
import { COLUMNS, hasColumn, OPENS_WITH, useEntrySays, useLogColumns, type ColumnId } from './columns';
import { EntryPanel, type EntryAsked } from './EntryPanel';
import { ExportOf, REGISTER_OF } from './ExportOf';
import { Failed } from './Part';
import { RiskMap } from './RiskMap';
import { RisksPage } from './RisksPage';
import { AsidePanel, GapsPanel, gapsIn } from './SmallPanels';
import { FILTERS, filtersFrom, kept, onMap, tableOf, tableShowFrom, type FilterId, type TableShow } from './table';
import { useEntryChanges, useLog, type LogPage } from './useLog';
import { stoneOf, type Show } from './view';
import { personOf } from './who';

const LOG = '/plan/risks';
/** What the list beside an entry shows, for the way back to it and for the file. */
const LISTED: Record<TableShow, Show> = { all: 'all', risk: 'risks', issue: 'issues', assumption: 'relied', dependency: 'relied', confirm: 'all' };

/** Every entry of the log in one table, or the open risks on their map: for reading across, choosing several at once, and taking them out as a file. */
export default function TablePage() {
  const { m, locale } = useLook();
  const views = usePageViews('risks');
  const offered = views.offered.length > 0;
  const log = useLog(offered);
  const { page } = log;
  const failed = views.failed ?? log.failed;
  const today = page?.log.today ?? '';
  const w = useMemo(() => riskPageWords(locale, today), [locale, today]);
  if (page) return <FromStart page={page} w={w} />;
  // Someone the log isn't shared with has no list to go back to either.
  if (!offered && !views.waits && !failed) return <NothingYours name={w.title} back={{ words: m.nav.spaces.plan, href: '/plan' }} />;
  return (
    <Framed w={w} back={{ words: w.title, href: LOG }}>
      {failed ? <NotLoaded error={failed.error} onRetry={failed.retry} /> : <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 8 }]} />}
    </Framed>
  );
}

function Framed({ w, back, children }: { w: RiskPageWords; back: { words: string; href: string }; children: ReactNode }) {
  useInFrame({ name: w.title, back });
  return (
    <Workbench name={w.title} back={<BackTo {...back} />} flow>
      {children}
    </Workbench>
  );
}

/** The columns a person has chosen. The choice is theirs, and stays. */
function useColumnChoice(): [readonly ColumnId[], (id: ColumnId) => void] {
  const key = useKeptKey('registers.columns.raid');
  const [shown, setShown] = useState<readonly ColumnId[]>(() => {
    const chosen = device.get(key)?.split(',');
    return chosen ? COLUMNS.filter((id) => chosen.includes(id)) : OPENS_WITH;
  });
  const turn = (id: ColumnId) => {
    const next = COLUMNS.filter((x) => (x === id ? !shown.includes(x) : shown.includes(x)));
    setShown(next);
    device.set(key, next.join(','));
  };
  return [shown, turn];
}

/** Opened while nothing is in the log it is the page an empty log has. One that is emptied here stays a table, so what was set aside can be put back. */
function FromStart(of: { page: LogPage; w: RiskPageWords }) {
  const { entries, drafts } = of.page.log;
  const holds = entries.length + drafts.length > 0;
  const [held, setHeld] = useState(holds);
  if (holds && !held) setHeld(true);
  return held ? <Loaded {...of} /> : <RisksPage />;
}

function Loaded({ page, w }: { page: LogPage; w: RiskPageWords }) {
  const { c, m, layout, scale } = useLook();
  const { project } = useSession();
  const router = useRouter();
  const tell = useTell();
  const params = useLocalSearchParams<{ show?: string; as?: string; by?: string }>();
  const show = tableShowFrom(params.show);
  const map = params.as === 'map';
  const phone = layout === 'phone';
  /** The kinds and the tools stand on one line. In large letters each has a line of its own, as on a tablet. */
  const inLine = layout === 'desktop' && scale < 1.25;
  const { log } = page;
  const says = useEntrySays(page, w);
  const changes = useEntryChanges();
  const gaps = useGaps();
  const [columns, turnColumn] = useColumnChoice();
  const on = useMemo(() => filtersFrom(params.by), [params.by]);
  const setOn = (next: readonly FilterId[]) => router.setParams({ by: next.length ? next.join(',') : undefined });
  const [find, setFind] = useHere('find', '');
  const [finding, setFinding] = useState(false);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [asked, setAsked] = useState<EntryAsked | null>(null);
  const [aside, setAside] = useState<Entry | null>(null);
  const shutAside = useShut(aside, setAside);
  const [panel, setPanel] = useState<'gaps' | 'export' | 'chosen' | 'filter' | null>(null);
  const shut = useShut(panel, setPanel);
  const back = { words: w.title, href: show === 'all' ? LOG : `${LOG}?show=${LISTED[show]}` };
  useInFrame({ name: w.title, back });
  const open = (id: string) => router.push(`${LOG}?entry=${id}` as never);

  const left = useMemo(() => kept(log.entries, on, find, says.all), [log.entries, on, find, says]);
  // What waits to be confirmed is looked through too, and no filter is about it.
  const drafts = useMemo(() => (on.size ? [] : kept(log.drafts, new Set(['closed']), find, says.all)), [log.drafts, on, find, says]);
  const { counts, groups } = useMemo(() => tableOf(show, left, drafts), [show, left, drafts]);
  const rows = useMemo(() => groups.flatMap((g) => g.entries), [groups]);
  useFound([find.trim(), ...on].join(' ').trim(), rows.length);
  const filled = columns.filter((id) => rows.some((e) => e.state !== 'draft' && says.text[id](e)));
  const empty = rows.some((e) => e.state !== 'draft') ? columns.filter((id) => !filled.includes(id) && hasColumn(id, show === 'all' || show === 'confirm' ? RAID_KINDS : [show])) : [];
  const held = filled.join(',');
  // The columns are the same ones from one drawing to the next, so only the rows that changed are drawn again.
  const drawn = useMemo(() => held.split(',').filter(Boolean) as ColumnId[], [held]);
  const cells = useLogColumns({ page, w, says, shown: drawn });
  const chosen = rows.filter((e) => e.state === 'confirmed' && ticked.has(e.id));
  const lacking = page.edits ? gapsIn(gaps.data, null).length : 0;
  const clear = () => {
    setOn([]);
    setFind('');
    setFinding(false);
  };
  const turn = (id: FilterId) => setOn(FILTERS.filter((x) => (x === id ? !on.has(x) : on.has(x))));

  const kinds = [
    { id: 'all' as TableShow, words: w.show.all, count: counts.all },
    ...RAID_KINDS.filter((k) => show === k || log.entries.some((e) => e.kind === k)).map((k) => ({ id: k as TableShow, words: m.registerPages.kindsPlural[k], count: counts[k] })),
  ];
  const choose = (id: TableShow) => router.setParams({ show: id === 'all' ? undefined : id });
  const waiting = log.drafts.length > 0 && page.manages;
  const filters = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      {finding || find ? null : <Tool icon={MagnifyingGlassIcon} label={w.log.find} onPress={() => setFinding(true)} />}
      <Menu many label={w.log.filter} groups={[FILTERS.map((id) => ({ words: w.log.by[id], on: on.has(id), onPress: () => turn(id) }))]} button={(way) => <Drop {...way} icon={FunnelIcon}>{w.log.filter}</Drop>} />
      <Menu many label={w.log.columnsHelp} groups={[COLUMNS.map((id) => ({ words: w.log.col[id], on: columns.includes(id), onPress: () => turnColumn(id) }))]} button={(way) => <Drop {...way} icon={SlidersHorizontalIcon}>{w.log.columns}</Drop>} />
    </View>
  );
  const looking = (finding || find || phone) && !map ? (
    <View style={{ width: phone ? '100%' : 230, marginTop: phone ? 4 : 0 }}>
      <Field kind="search" unlabelled label={w.log.find} placeholder={w.log.find} value={find} onChange={setFind} focused={finding && !phone} onLeave={() => setFinding(false)} />
    </View>
  ) : null;
  const toConfirm = { id: 'confirm' as TableShow, words: w.log.confirm, count: counts.confirm };
  // Beside each other a line parts what isn't in the log yet from what is; under each other its place at the end says so.
  const byKind =
    inLine ? (
      <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 20, flexShrink: 1 }}>
        <Filter small label={w.log.kinds} kinds={kinds} chosen={show} onChoose={choose} />
        {waiting ? (
          <>
            <View aria-hidden style={{ width: 1, height: 20, backgroundColor: c.control }} />
            <Filter small label={w.log.confirm} kinds={[toConfirm]} chosen={show} onChoose={choose} />
          </>
        ) : null}
      </View>
    ) : (
      <Filter small label={w.log.kinds} kinds={waiting ? [...kinds, toConfirm] : kinds} chosen={show} onChoose={choose} />
    );
  const ways = [{ id: 'table' as const, words: w.log.ways.table }, { id: 'map' as const, words: w.log.ways.map }];
  const lookAs = (id: 'table' | 'map') => router.setParams({ as: id === 'map' ? 'map' : undefined });
  const one = (
    <Showing
      groups={[
        { label: w.log.ways.label, kinds: ways, chosen: map ? 'map' : 'table', onChoose: (id) => lookAs(id as 'table' | 'map') },
        ...(map ? [] : [{ label: w.log.kinds, kinds: waiting ? [...kinds, toConfirm] : kinds, chosen: show as string, onChoose: (id: string) => choose(id as TableShow) }]),
      ]}
      {...(map ? null : { more: { words: w.log.filter, on: on.size, onPress: () => setPanel('filter') } })}
    />
  );
  const chips = [...on];
  const { said, hold } = useTableSaid();
  const picked = !phone && chosen.length ? <Chosen chosen={chosen} w={w} onExport={() => setPanel('chosen')} onClear={() => setTicked(new Set())} /> : null;
  const foot =
    said || picked ? (
      <View style={{ gap: 8 }}>
        {said}
        {picked}
      </View>
    ) : null;
  const at = onMap(log);
  // What is looked for or filtered makes the page smaller and never the log.
  const looked = !map && (!!find.trim() || on.has('past') || on.has('owner'));
  const whole = show === 'confirm' ? log.drafts.length : log.entries.length;
  const count = [looked ? w.shownOf(counts[show], whole) : w.inLog(log.entries.length, log.entries.filter((e) => !e.open).length), ...(waiting ? [w.confirmOf(log.drafts.length)] : [])].join(' · ');
  const byContract = page.manages && (show === 'issue' || show === 'dependency') ? <ByContract of={show} today={log.today} w={w} /> : null;
  return (
    <>
      <Workbench
        name={w.title}
        count={count}
        one={one}
        back={<BackTo {...back} />}
        views={<Views at="line" label={w.log.ways.label} of={ways} shown={map ? 'map' : 'table'} onShow={lookAs} />}
        end={
          <>
            <Menu
              label={w.more}
              groups={[
                [
                  ...(page.edits ? [{ words: lacking ? w.gapsOf(lacking) : w.gaps.all, onPress: () => setPanel('gaps') }] : []),
                  { words: w.export, onPress: () => setPanel('export') },
                ],
              ]}
              button={(way) => <Tool icon={DotsThreeIcon} label={w.more} {...way} />}
            />
            {page.edits ? phone ? <Tool icon={PlusIcon} label={w.add} onPress={() => setAsked({ kind: kindOf(show) })} /> : <Go onPress={() => setAsked({ kind: kindOf(show) })}>{w.add}</Go> : null}
          </>
        }
        row={
          map ? (
            <Words as="note" tone="mute">
              {w.mapSaid(at.placed.length, at.placed.filter((x) => x.e.needsAttention).length)}
            </Words>
          ) : phone ? (
            looking
          ) : inLine ? (
            <>
              {byKind}
              <View style={{ marginStart: 'auto', flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                {looking}
                {filters}
              </View>
            </>
          ) : (
            <View style={{ flex: 1 }}>
              {byKind}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginStart: -12 }}>
                {looking}
                {filters}
              </View>
            </View>
          )
        }
        foot={map ? said : foot}
        flow={map || !rows.length}
      >
        {map ? (
          <RiskMap placed={at.placed} three={at.three} unrated={at.unrated} w={w} says={says} onOpen={open} />
        ) : (
          <>
            {chips.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 8 }}>
                {chips.map((id) => (
                  <Chip key={id} words={w.log.by[id]} label={interpolate(w.log.drop, { what: w.log.by[id] })} onPress={() => turn(id)} />
                ))}
              </View>
            ) : null}
            {rows.length ? (
              <FullTable
                hold={hold}
                label={w.log.title}
                columns={cells}
                rows={rows}
                idOf={idOf}
                groups={groups.map((g): TableGroup<Entry> => ({ id: g.id, name: g.id === 'confirm' ? w.log.confirm : m.registerPages.kindsPlural[g.id], rows: g.entries, ...(g.id === 'confirm' && page.edits && g.entries.length > 1 ? { end: <ConfirmAll of={g.entries} w={w} changes={changes} onDone={() => hold.current?.back()} /> } : null) }))}
                onOpen={(e) => open(e.id)}
                entry={(e) => {
                  const who = says.whoOf(e);
                  return e.state === 'draft'
                    ? { mark: <Stone state="forecast" />, note: w.unconfirmed[e.kind as RaidKind] }
                    : { mark: <Stone state={stoneOf(e)} />, note: <Facts of={[e.label, says.state(e).first, says.state(e).under, says.text.date(e)]} />, end: <Face size="small" {...(who ? personOf(page, who) : { side: 'none' as const })} /> };
                }}
                {...(page.edits ? { ticks: { chosen: ticked, onChoose: setTicked, label: (e: Entry) => interpolate(w.log.choose, { name: e.title }) } } : null)}
                span={(e) => (e.state === 'draft' ? <Drafted e={e} page={page} w={w} changes={changes} onAside={() => setAside(e)} /> : null)}
                foot={
                  <>
                    {empty.length && !phone ? (
                      <Words as="note" tone="mute">
                        {w.hiddenColumns(empty.map((id) => w.log.col[id]))}
                      </Words>
                    ) : null}
                    {byContract}
                  </>
                }
              />
            ) : (
              <View style={{ paddingTop: 24, gap: 8, alignItems: 'flex-start' }}>
                <Words as="name">{find.trim() ? interpolate(w.log.nothing, { words: find.trim() }) : on.size ? w.log.nothingLeft : w.noneIn(show, !!project?.archivedOn)}</Words>
                {find.trim() || on.size ? <Act onPress={clear}>{w.log.clear}</Act> : null}
                {byContract}
              </View>
            )}
          </>
        )}
      </Workbench>
      <EntryPanel
        asked={asked}
        page={page}
        w={w}
        changes={changes}
        onClose={() => setAsked(null)}
        onAdded={(row) => {
          tell(interpolate(w.panel.added[row.kind], { label: entryLabel(row.kind, row.number) ?? '' }));
          open(row.id);
        }}
      />
      <AsidePanel e={aside} w={w} changes={changes} onClose={shutAside} onDone={() => undefined} />
      <Panel open={panel === 'filter'} onClose={shut} title={w.log.filter}>
        <Pills label={w.log.kinds}>
          {FILTERS.map((id) => (
            <Pill key={id} words={w.log.by[id]} on={on.has(id)} onPress={() => turn(id)} />
          ))}
        </Pills>
      </Panel>
      <GapsPanel open={panel === 'gaps'} id={null} w={w} onClose={shut} onOpen={open} />
      <ExportOf open={panel === 'export' || panel === 'chosen'} register={REGISTER_OF[LISTED[show]]} name={w.title} {...(panel === 'chosen' ? { entryIds: chosen.map((e) => e.id) } : null)} onClose={shut} />
    </>
  );
}

const idOf = (e: Entry) => e.id;
/** What "Add" starts with: the kind that is shown, and a risk where it is all of them. */
const kindOf = (show: TableShow): RaidKind => (show === 'all' || show === 'confirm' ? 'risk' : show);

/** A filter that is on, and the press that lets it go. */
function Chip({ words, label, onPress }: { words: string; label: string; onPress: () => void }) {
  const { c, layout } = useLook();
  return (
    <Target to={{ onPress }} aria-label={label} style={({ hovered }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: layout === 'desktop' ? 32 : 44, paddingStart: 14, paddingEnd: 10, borderRadius: corners.full, backgroundColor: hovered ? c.hover : c.fill })}>
      <Words as="note" weight="500">
        {words}
      </Words>
      <Icon icon={XIcon} weight="bold" size={12} color={c.mute} />
    </Target>
  );
}

/** Every draft that is shown confirmed at once. It waits, and says what stopped it, where it was pressed. */
function ConfirmAll({ of, w, changes: { confirmAll }, onDone }: { of: readonly Entry[]; w: RiskPageWords; changes: ReturnType<typeof useEntryChanges>; onDone: () => void }) {
  const phone = useLook().layout === 'phone';
  const tell = useTell();
  const make = () =>
    confirmAll.mutate(
      { of },
      {
        onSuccess: () => {
          tell(w.allConfirmedOf(of.length));
          onDone();
        },
      },
    );
  return (
    <View style={phone ? { alignItems: 'flex-start', marginBottom: 8 } : { flexDirection: 'row-reverse', alignItems: 'center', columnGap: 24 }}>
      <Act small waiting={confirmAll.isPending} onPress={make}>
        {w.confirmAllOf(of.length)}
      </Act>
      {confirmAll.error ? (
        <View style={{ flexShrink: 1 }}>
          <NotSaved error={confirmAll.error} why={httpStatus(confirmAll.error) === 409 ? w.changedSome : undefined} />
        </View>
      ) : null}
    </View>
  );
}

/** What Deputy or a check-in drafted, across its row: what it would be, where it comes from, and the two answers. */
function Drafted({ e, page, w, changes, onAside }: { e: Entry; page: LogPage; w: RiskPageWords; changes: ReturnType<typeof useEntryChanges>; onAside: () => void }) {
  const { m, locale } = useLook();
  const tell = useTell();
  const { confirm } = changes;
  const mine = confirm.variables?.of.id === e.id;
  const from = sourcesText({ m, locale }, e, page.clauses) || e.why;
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 24, rowGap: 2 }}>
        <Words as="note" tone="mute" style={{ flexGrow: 1, flexShrink: 1, flexBasis: 220 }}>
          <Words weight="600" tone="ink">
            {m.registerPages.kinds[e.kind]}
          </Words>
          {from ? `: ${isolate(from)}` : null}
        </Words>
        {page.edits ? (
          <Acts>
            <Act small waiting={confirm.isPending && mine} said={`${w.confirm}: ${e.title}`} onPress={() => !confirm.isPending && confirm.mutate({ of: e }, { onSuccess: () => tell(m.registerPages.drafts.confirmed) })}>
              {w.confirm}
            </Act>
            <Act small said={`${w.notThis}: ${e.title}`} onPress={onAside}>
              {w.notThis}
            </Act>
          </Acts>
        ) : null}
      </View>
      <Failed error={mine ? confirm.error : null} w={w} />
    </View>
  );
}

/** What can be done with the rows that are chosen: who can see them, and a file of them alone. */
function Chosen({ chosen, w, onExport, onClear }: { chosen: readonly Entry[]; w: RiskPageWords; onExport: () => void; onClear: () => void }) {
  const { m } = useLook();
  const tell = useTell();
  const client = useTRPCClient();
  const refresh = useRefreshRegisters();
  const ids = chosen.map((e) => e.id).join();
  const share = useMutation({
    meta: { saysWhy: true },
    mutationFn: ({ sharing, of }: { sharing: Entry['sharing']; of: readonly Entry[]; ids: string }) => client.registers.setSharing.mutate({ sharing, rows: of.map((e) => ({ id: e.id, version: e.version })) }).then(refresh),
    onSuccess: (_kept, { sharing }) => tell(w.log.shared[sharing]),
  });
  const done = share.isSuccess && share.variables.ids === ids ? share.variables.sharing : null;
  const all = (sharing: Entry['sharing']) => chosen.every((e) => e.sharing === sharing);
  return (
    <FootBar
      acts={
        <>
          {done ? (
            <Done words={w.log.shared[done]} landing="log:shared" />
          ) : (
            <Menu
              label={w.log.who}
              groups={[(['internal', 'external_safe'] as const).map((sharing) => ({ words: m.registerPages.sharing[sharing], on: all(sharing), onPress: () => !share.isPending && share.mutate({ sharing, of: chosen, ids }) }))]}
              button={(way) => (
                <Act {...way} landing="log:shared">
                  {w.log.who}
                </Act>
              )}
            />
          )}
          <Act onPress={onExport}>{w.log.these_}</Act>
          <Tool icon={XIcon} label={w.log.letGo} onPress={onClear} />
        </>
      }
    >
      <View style={{ flexShrink: 1 }}>
        <Words weight="600">{w.chosenOf(chosen.length)}</Words>
        <Failed error={share.error} w={w} />
      </View>
    </FootBar>
  );
}
