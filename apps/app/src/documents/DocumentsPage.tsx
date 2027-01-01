/**
 * Plan → Documents (docs/ui/pages/paper.md section 8): whether every file that a record asks for is here, drawn as the files
 * themselves, and under it every other file on its shelf. A brief, for everyone on the project; each reads what is shared
 * with them. The managers add files here, have them read, and take them all with them.
 */
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { View, type TextInput } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { runsProject } from '@almodeer/domain';
import { clauseLabel, contractPageWords, contractPaperWords, documentsPageWords, firstName, formatNumber, headlines, interpolate, isolate, isolateName, missingLine, paperWords, pluralise, questionLetter, questionWords } from '@almodeer/i18n';
import { Clause, ClauseSources } from '../contract/clauses';
import { ContractViews } from '../contract/ContractViews';
import { useStartReading } from '../contract/useContract';
import { Act, Acts, Band, Brief, Done, Filter, Go, LargeThing, Loading, Menu, NotLoaded, NotSaved, Showing, Tool, Words, useInFrame, useLanding, useLook, type Headline, type Press } from '../kit';
import { DropPlace, FindBox, useSpots } from '../kit/sheet';
import type { PickedFile } from '../lib/files';
import { useKept } from '../lib/useKept';
import { useTyped } from '../lib/typed';
import { useLetter } from '../matters/letter';
import { useTaskSheet } from '../plan/TaskSheet';
import { PAGE_HREF } from '../shell/nav';
import { useShut } from '../state/goOn';
import { useSession } from '../state/session';
import { initialsOf } from '../ui';
import { DotsThreeIcon, DownloadSimpleIcon, PlusIcon } from '../ui/icons';
import { AddPanel, dropped, type Added, type Adding } from './AddPanel';
import { ExportAll } from './ExportAll';
import { FilterPanel } from './FilterPanel';
import { Found } from './Found';
import { KeepTaskFile } from './KeepTaskFile';
import { List } from './List';
import { Newest, Shelves, SmallShelf } from './Shelf';
import { isNarrowed, narrowed, WHOLE, type Held, type Order } from './held';
import { SignedPanel, WhyPanel } from './SignedPanel';
import { Pages, Readout, useGaps, useRoomBeside, type Gap } from './Top';
import { useAddress } from './useAddress';
import { useShelf, type MissingFile, type Shelved } from './useShelf';

type Open = { is: 'add'; adding: Adding; first?: PickedFile | null } | { is: 'signed' | 'why' | 'export' } | { is: 'keep'; file: Held };

/** A project whose files beside its plans are few enough to stand on one shelf by whose they are. */
const SMALL = 9;
/** The contract's files that stand under the large thing. */
const BESIDE = 3;
/** What the page asks for that a press answers. */
const ASKING: ReadonlySet<Shelved['asks']['is']> = new Set(['missing', 'unsigned', 'contract', 'unread', 'reading']);

export default function DocumentsPage({ list = false }: { list?: boolean }) {
  const { m } = useLook();
  const { projectRole } = useSession();
  // Whoever reads the contract has its files as the second view of its page. For everyone else they are the page.
  const name = runsProject(projectRole) ? m.nav.contract : m.nav.documents;
  useInFrame({ name: m.nav.documents, back: { words: m.nav.spaces.plan, href: '/plan' } });
  const { manages, data, lost, failed } = useShelf();
  const views = <ContractViews shown="documents" />;
  if (failed) return <Brief name={name} views={views} waiting top={<NotLoaded error={failed.error} onRetry={failed.retry} />} />;
  if (!data) return <Brief name={name} views={views} waiting top={<Loading blocks={[{ kind: 'large' }, { kind: 'drawing', height: 330 }, { kind: 'button' }]} />} />;
  return (
    <ClauseSources>
      <Kept name={name} views={views} data={data} lost={lost} manages={manages && !data.archived} sees={manages} list={list} />
    </ClauseSources>
  );
}

/** `manages`: they can change something here. `sees`: they are told what is missing and what was read. `lost`: the points to settle didn't come. */
function Kept({ name, views, data, lost, manages, sees, list }: { name: string; views: ReactNode; data: Shelved; lost: ReactNode; manages: boolean; sees: boolean; list: boolean }) {
  const { locale, layout } = useLook();
  const w = documentsPageWords(locale);
  const phone = layout === 'phone';
  const task = useTaskSheet();
  const params = useLocalSearchParams<{ add?: string }>();
  const [open, setOpen] = useState<Open | null>(null);
  const shut = useShut(open, setOpen);
  const [added, setAdded] = useState<Added | null>(null);
  const { asks } = data;
  const hasContract = data.sources.some((s) => s.of.kind === 'contract');

  // A page that needs a file sends its reader here with what it needs: `1` for any, `contract`, a meeting's `minutes`, or a file by its name.
  const asked = useRef(false);
  useEffect(() => {
    if (!params.add || asked.current || !manages) return;
    asked.current = true;
    const file = params.add;
    setOpen({ is: 'add', adding: file === '1' ? { is: 'other' } : file === 'minutes' ? { is: 'other', kind: 'minutes' } : file === 'contract' ? { is: 'contract' } : { is: 'named', file } });
  }, [params.add, manages]);

  const add = manages ? (adding: Adding, first?: PickedFile) => setOpen({ is: 'add', adding, first: first ?? null }) : null;
  const gaps = useGaps(data, add ? (file) => add({ is: 'named', file }) : null);
  const opens = (f: Held): Press | null => {
    if (f.href) return { href: f.href };
    const { taskId } = f;
    if (!taskId) return null;
    return { onPress: () => (manages ? setOpen({ is: 'keep', file: f }) : task.open(taskId)) };
  };

  const panel = open?.is === 'add' ? <AddPanel key={open.adding.is === 'named' ? open.adding.file : open.adding.is} adding={open.adding} first={open.first ?? null} parties={data.parties} tags={data.tags} hasContract={hasContract} deputy={data.canRead || data.unwritten} onAdded={(a) => (setAdded(a), shut())} onClose={shut} /> : null;

  if (asks.is === 'none') {
    return (
      <Brief name={name} views={views} top={<FirstDay manages={manages} today={data.today} onAdd={add} />}>
        {panel}
      </Brief>
    );
  }

  const files = [...data.files, ...data.talk];
  const others = files.filter((f) => f.shelf !== 'plans' && !data.sources.some((s) => s.file === f));
  const small = others.length <= SMALL && data.sources.length + gaps.length <= BESIDE;
  const contracts = data.sources.map((s) => s.file);
  const pages: readonly Held[] = asks.is === 'unsigned' ? [asks.file] : asks.is === 'unread' ? asks.files.slice(0, BESIDE) : small ? contracts : asks.is === 'missing' ? contracts.slice(0, 2) : [];
  const beside: readonly Gap[] = asks.is === 'unsigned' ? [{ key: 'signed', words: w.page.signed, note: w.page.needed, said: `${w.page.signed}: ${w.page.missing}. ${w.go.signed}`, onPress: manages ? () => setOpen({ is: 'signed' }) : null }] : gaps.slice(0, Math.max(1, BESIDE - pages.length));
  const facts = data.read;
  // While a project closes, what the page asks for is a check of its archive, so the way there stands under what it asks for and what was read from the files steps back.
  const readout =
    facts && !data.before
      ? {
          title: w.read.title,
          rows: [
            ...(facts.toCheck ? [{ count: facts.toCheck, words: pluralise(locale, w.read.check, facts.toCheck), open: { href: '/plan/documents/review' } }] : []),
            ...(facts.confirmed ? [{ count: facts.confirmed, words: pluralise(locale, w.read.confirmed, facts.confirmed), open: { href: '/plan/documents/review' } }] : []),
            ...(facts.toSettle ? [{ count: facts.toSettle, words: pluralise(locale, w.read.settle, facts.toSettle), open: { href: '/plan/contract' } }] : []),
          ].slice(0, 3),
          lost,
        }
      : null;
  // What an archived project holds can still be taken out of it whole.
  const takeAll = sees ? () => setOpen({ is: 'export' }) : null;
  const more = takeAll ? (
    <Menu
      label={paperWords(locale).more}
      button={({ opens, onPress }) => <Tool icon={DotsThreeIcon} label={paperWords(locale).more} opens={opens} onPress={onPress} />}
      groups={[
        [
          ...(add ? [{ words: w.go.file, icon: PlusIcon, onPress: () => add({ is: 'other' }) }] : []),
          { words: w.go.export, icon: DownloadSimpleIcon, onPress: takeAll },
        ],
      ]}
    />
  ) : null;

  const under = pages.length + beside.length > 0 || !!readout?.rows.length || (manages && (!!added || ASKING.has(asks.is)));
  // Whoever is shown two files under the large thing and no more needs no shelf to look on.
  const rest = sees || !small || files.some((f) => !contracts.includes(f));

  return (
    <Brief
      name={name}
      views={views}
      end={phone ? undefined : more}
      top={
        <>
          <Says data={data} added={added} />
          {/* Where nothing else is asked or shown under it, the ways there are the page's own. */}
          {data.before && !under ? (
            <View style={{ marginTop: 14 }}>
              <Before of={data.before} asked={false} />
            </View>
          ) : null}
        </>
      }
      first={under ? <Does data={data} manages={manages} added={added} pages={pages} gaps={beside} readout={readout} onOpen={setOpen} /> : null}
    >
      {rest ? (
        <Band>
          <Rest data={data} small={small} sees={sees} gaps={gaps} list={list} open={opens} files={files} beside={contracts} onAdd={add ? () => add({ is: 'other' }) : null} onExport={takeAll} />
        </Band>
      ) : null}

      {panel}
      {open?.is === 'signed' && asks.is === 'unsigned' ? <SignedPanel key={asks.file.id} id={asks.file.id} name={asks.code} onDone={shut} onClose={shut} /> : null}
      {open?.is === 'why' ? <WhyPanel onDone={shut} onClose={shut} /> : null}
      {open?.is === 'export' ? <ExportAll onClose={shut} /> : null}
      {open?.is === 'keep' ? <KeepTaskFile key={open.file.id} file={open.file} tags={data.tags} onTask={() => (shut(), task.open(open.file.taskId!))} onClose={shut} /> : null}
    </Brief>
  );
}

/** What the page says first. */
function Says({ data, added }: { data: Shelved; added: Added | null }) {
  const { locale, m } = useLook();
  const { projectRole } = useSession();
  const theirs = projectRole === 'client_rep' || projectRole === 'vendor_rep';
  const w = documentsPageWords(locale);
  const { asks } = data;
  const at = { locale, today: data.today };
  const h = headlines.documents;
  const says: Headline = {
    none: () => h.none(at),
    open: () => (asks.is === 'open' && asks.n ? h.open(at, { n: asks.n }) : h.closed(at)),
    contract: () => headlines.contract.contract(at),
    missing: () => h.missing(at, asks.is === 'missing' ? { n: asks.files.length, file: clauseLabel(locale, asks.files[0]!.name) } : { n: 1, file: null }),
    unread: () => h.read(at, { n: asks.is === 'unread' ? asks.files.length : 0 }),
    unsigned: () => h.unsigned(at),
    full: () => h.full(at, { n: asks.is === 'full' ? asks.n : 0 }),
    reading: () => h.reading(at),
    here: () => h.here(at),
  }[asks.is]();
  const arrived = added ? interpolate(added.read ? w.line.arrived : w.line.arrivedKept, { file: isolate(added.name) }) : null;
  const line = {
    none: null,
    open: asks.is !== 'open' ? null : asks.sent === 'all' ? pluralise(locale, w.line.openSent, asks.n) : [theirs ? null : w.line.open, asks.sent ? pluralise(locale, w.line.openMore, asks.sent) : null].filter(Boolean).join(' '),
    contract: w.line.noContract,
    missing: asks.is === 'missing' ? missingLine(locale, asks.files.map((f) => f.name)) : null,
    unread: data.canRead ? w.line.unread : data.unwritten ? m.reading.errors.recording_missing : m.reading.notConfigured,
    unsigned: asks.is === 'unsigned' ? interpolate(w.line.unsigned, { name: isolate(asks.code) }) : null,
    full: null,
    reading: w.line.reading,
    here: data.reading ? w.line.reading : w.line.here,
  }[asks.is];
  const one = asks.is === 'missing' && asks.files.length === 1 ? asks.files[0]! : null;
  const contract = one ? data.sources.find((s) => s.file.id === one.documentId) : undefined;
  return (
    <LargeThing
      says={says}
      line={
        arrived ??
        (line ? (
          <>
            {line}
            {one ? <Clause at={{ documentId: one.documentId, passageId: one.passageId, documentTitle: contract?.file.name ?? '', clause: one.clause, quote: one.name }} /> : null}
          </>
        ) : undefined)
      }
    />
  );
}

/** The files it is about, and what can be done about them. */
function Does({ data, manages, added, pages, gaps, readout, onOpen }: {
  data: Shelved;
  manages: boolean;
  added: Added | null;
  pages: readonly Held[];
  gaps: readonly Gap[];
  readout: Parameters<typeof Readout>[0] | null;
  onOpen: (open: Open) => void;
}) {
  const { locale, layout } = useLook();
  const room = useRoomBeside(pages.length + gaps.length);
  const w = documentsPageWords(locale);
  const phone = layout === 'phone';
  const { asks } = data;
  const reading = useStartReading();
  const main =
    asks.is === 'missing' ? (
      <>
        <Go wide={phone} landing="add" onPress={() => onOpen({ is: 'add', adding: { is: 'named', file: asks.files[0]!.name } })}>
          {asks.files.length === 1 ? w.go.addIt : interpolate(w.go.add, { file: clauseLabel(locale, asks.files[0]!.name) })}
        </Go>
        <AskForIt file={asks.files[0]!} data={data} />
      </>
    ) : asks.is === 'unsigned' ? (
      <>
        <Go wide={phone} landing="add" onPress={() => onOpen({ is: 'signed' })}>
          {w.go.signed}
        </Go>
        <Act small={phone} onPress={() => onOpen({ is: 'why' })}>
          {w.go.why}
        </Act>
      </>
    ) : asks.is === 'contract' ? (
      <Go wide={phone} landing="add" onPress={() => onOpen({ is: 'add', adding: { is: 'contract' } })}>
        {w.go.contract}
      </Go>
    ) : asks.is === 'unread' ? (
      // Without Deputy, the contract's own dates can still be gone through.
      <Go wide={phone} {...(data.canRead ? { waiting: reading.waiting, onPress: reading.start } : { href: PAGE_HREF.contract })}>
        {data.canRead ? w.go.read : contractPageWords(locale).written.through}
      </Go>
    ) : asks.is === 'reading' ? (
      <Act small={phone} href={PAGE_HREF.contract}>
        {w.go.follow}
      </Act>
    ) : null;
  const actions =
    manages && (main || added) ? (
      <View key="acts" style={{ gap: 12 }}>
        {added ? <Done words={interpolate(w.go.added, { file: isolate(added.name) })} landing="add" /> : null}
        {main ? phone ? <View style={{ gap: 8 }}>{main}</View> : <Acts>{main}</Acts> : null}
        {reading.error ? <NotSaved error={reading.error} /> : null}
      </View>
    ) : null;
  const beside = readout && readout.rows.length ? readout : null;
  const shown = pages.length + gaps.length ? (
    <Pages key="pages" of={data} files={pages} gaps={gaps} end={beside && room ? <Readout {...beside} width={room} /> : null} />
  ) : null;
  // What the page asks for comes first. Its archive's check is the way on from there, so it closes the line, or stands under it where the line is short.
  const before = data.before ? <Before key="before" of={data.before} asked={asks.is === 'unsigned'} /> : null;
  const foot =
    actions && before ? (
      <View key="foot" style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', columnGap: 40, rowGap: 14 }}>
        {actions}
        {before}
      </View>
    ) : (
      (actions ?? before)
    );
  return (
    <View style={{ gap: phone ? 22 : 26 }}>
      {/* On a phone the pages take what is left of the window, so what can be done stands before them. */}
      {phone ? [actions, shown, before] : [shown, foot]}
      {beside && !(shown && room) ? <Readout {...beside} /> : null}
    </View>
  );
}

/** The ways from the files of a project that is closing, or has closed: to the check of its archive, and to its closure pack. */
function Before({ of: { met, total, pack }, asked }: { of: NonNullable<Shelved['before']>; /** The page asks for what one of the checks is waiting for. */ asked: boolean }) {
  const { locale } = useLook();
  const w = documentsPageWords(locale).before;
  const at = { met: formatNumber(locale, met), total: formatNumber(locale, total) };
  return (
    <Acts>
      <Act small href="/report/stages/archive">
        {interpolate(asked && total - met === 1 ? w.last : w.checks, at)}
      </Act>
      {pack ? (
        <Act small href={`/report/stages/closure/${pack.id}`}>
          {pluralise(locale, w.pack, pack.files)}
        </Act>
      ) : null}
    </Acts>
  );
}

/** A letter to the client that asks for a file the contract names, in the contract's language. */
function AskForIt({ file, data }: { file: MissingFile; data: Shelved }) {
  const { locale, layout } = useLook();
  const { project } = useSession();
  const { ask } = contractPaperWords(locale).point;
  const person = data.person?.name || null;
  const called = person ?? (data.person?.client || questionWords(locale).letter.client);
  const letter = questionLetter(file.language, data.today, person, [{ by: 'file', file: file.name, question: null, findings: [], options: null, task: null }]);
  const { button, panel } = useLetter(`file:${project!.id}:${file.name}`, { to: { name: called, initials: initialsOf(called), side: 'client' }, language: file.language, ...letter });
  return (
    <>
      {button({ as: 'act', small: layout === 'phone', name: person ? interpolate(ask.file, { name: isolateName(locale, firstName(person)) }) : ask.anyone })}
      {panel}
    </>
  );
}

/** Every other file, on its shelf or as a list, with a way to find one by its name or its words. */
function Rest({ data, small, sees, gaps, list, open, files, beside, onAdd, onExport }: {
  data: Shelved;
  small: boolean;
  sees: boolean;
  gaps: readonly Gap[];
  /** Its address asks for the list. */
  list: boolean;
  open: (f: Held) => Press | null;
  files: readonly Held[];
  /** What already stands under the large thing. */
  beside: readonly Held[];
  onAdd: (() => void) | null;
  onExport: (() => void) | null;
}) {
  const { locale, layout, scale } = useLook();
  const w = documentsPageWords(locale);
  const phone = layout === 'phone';
  const land = useLanding();
  const { spot, goTo } = useSpots();
  const find = useRef<ComponentRef<typeof TextInput>>(null);
  // How this person likes to see files is kept on this device. An address that asks for one way isn't.
  const [last, keep] = useKept('documents.as', ['pages', 'list'], 'pages');
  const [as, setAs] = useState(list ? 'list' : last);
  // On a phone the address of the list opens it by date, and any order that is chosen is the shelves'.
  const [flat, setFlat] = useState(list);
  const { at, sent, put } = useAddress();
  const { order, only, narrow } = at;
  const [narrowing, setNarrowing] = useState(false);
  const [words, setWords, settle] = useTyped();
  const [whole, setWhole] = useState(false);
  const looking = words.trim().length > 1;
  const left = narrowed(files, narrow);
  const held = only === null ? left : left.filter((f) => (only === 'outgoing' ? f.item.type === 'outgoing' : order === 'stage' ? f.item.stage === only : f.shelf === only));
  const choose = (to: 'pages' | 'list') => {
    setAs(to);
    put({ only: null });
    keep(to);
  };
  const all = (id: string) => {
    put({ only: id });
    land('files');
    requestAnimationFrame(() => goTo('files', true));
  };
  const every = () => {
    put({ only: null });
    if (only) land(`all:${only}`);
  };
  // A page that sends its reader to what waits to go out brings them to it.
  useEffect(() => {
    if (!sent) return;
    const wait = setTimeout(() => goTo('files', true), 60);
    return () => clearTimeout(wait);
  }, [sent, goTo]);
  const listed = only !== null || (phone ? flat : as === 'list');
  const names: Record<string, string> = { ...w.kinds, ...(sees ? null : { outgoing: w.kinds.got }), ...w.stages };
  const isWhole = !isNarrowed(narrow);
  const orders = { label: w.order.label, kinds: (['kind', 'stage', 'new'] as const).map((id) => ({ id, words: w.order[id] })), chosen: phone && flat ? 'new' : order } as const;
  const sort = (to: Order) => {
    setFlat(false);
    put({ order: to, only: null });
    setWhole(false);
  };
  const pagesOrList = phone ? null : <Filter small label={w.as.label} kinds={(['pages', 'list'] as const).map((id) => ({ id, words: w.as[id] }))} chosen={as} onChoose={choose} />;
  return (
    <View>
      <View ref={spot('files')} style={{ flexDirection: 'row', flexWrap: scale >= 1.5 ? 'wrap' : 'nowrap', alignItems: 'center', columnGap: 20, rowGap: 12 }}>
        <FindBox ref={find} words={w.find} value={words} onChange={setWords} onLeave={settle} />
        {looking || phone ? null : small ? (
          pagesOrList
        ) : (
          <Act small landing="filter" onPress={() => setNarrowing(true)} on={!isWhole}>
            {isWhole ? w.filter.open : w.filter.on}
          </Act>
        )}
        {!phone && onAdd ? (
          <View style={{ marginStart: 'auto' }}>
            <Act onPress={onAdd}>{w.go.file}</Act>
          </View>
        ) : null}
      </View>
      {looking ? (
        <Found words={words} of={data} files={files} open={open} onClear={() => (setWords(''), find.current?.focus())} />
      ) : (
        <>
          {small || (only !== null && phone) ? null : phone ? (
            <View style={{ marginTop: 14, marginBottom: 6 }}>
              <Showing groups={[{ ...orders, onChoose: (id) => sort(id as Order) }]} more={{ words: w.filter.open, on: Object.values(narrow).filter(Boolean).length, onPress: () => setNarrowing(true) }} />
            </View>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', columnGap: 24, rowGap: 4, marginTop: 22 }}>
              <View style={{ flexShrink: 1 }}>{listed ? null : <Filter small {...orders} onChoose={sort} />}</View>
              {pagesOrList}
            </View>
          )}
          {held.length === 0 && !(listed && gaps.length) ? (
            <View style={{ marginTop: 32, gap: 8 }}>
              <Words tone="mute">{isWhole ? (sent && sees ? w.shelf.nothingSent : w.nothing) : w.filter.none}</Words>
              <Acts>
                <Act small onPress={() => put({ narrow: WHOLE, only: null })}>
                  {w.filter.clear}
                </Act>
              </Acts>
            </View>
          ) : listed ? (
            <List of={data} files={held} open={open} gaps={isWhole && only === null ? gaps : []} only={only === null ? null : { name: names[only] ?? '', onAll: every }} />
          ) : (
            <View style={{ marginTop: phone ? (small ? 28 : 18) : 36 }}>
              {small ? (
                <SmallShelf of={data} open={open} files={held.filter((f) => !beside.includes(f))} manages={sees} />
              ) : order === 'new' ? (
                <Newest of={data} open={open} files={held} all={whole} onAll={() => setWhole(true)} />
              ) : (
                <Shelves of={data} open={open} files={held} by={order} onAll={all} />
              )}
            </View>
          )}
        </>
      )}
      {phone && (onAdd ?? onExport) ? (
        <View style={{ marginTop: 28 }}>
          <Acts>
            {onAdd ? (
              <Act small onPress={onAdd}>
                {w.go.file}
              </Act>
            ) : null}
            {onExport ? (
              <Act small onPress={onExport}>
                {w.go.export}
              </Act>
            ) : null}
          </Acts>
        </View>
      ) : null}
      {narrowing ? <FilterPanel files={files} now={narrow} onNarrow={(to) => (put({ narrow: to }), setNarrowing(false))} onClose={() => setNarrowing(false)} /> : null}
    </View>
  );
}

/** The first day: the page asks for the one file that everything else is read from. The page that will stand here is the button. */
function FirstDay({ manages, today, onAdd }: { manages: boolean; today: string; onAdd: ((adding: Adding, first?: PickedFile) => void) | null }) {
  const { c, locale, layout, scale } = useLook();
  const w = documentsPageWords(locale);
  const desktop = layout === 'desktop';
  const [width, high] = layout === 'phone' ? [210, 297] : [300, 424];
  const grown = Math.min(scale, 1.4);
  return (
    <>
      <LargeThing says={headlines.documents.none({ locale, today })} line={manages ? w.line.noContract : w.line.noneYet} />
      {onAdd ? (
        <>
          <View style={{ marginTop: layout === 'phone' ? 22 : 32 }}>
            <DropPlace words={w.first.choose} let={w.add.let} kinds={w.first.kinds} width={width * grown} high={high * grown} onPress={() => onAdd({ is: 'contract' })} onDrop={(file) => onAdd({ is: 'contract' }, dropped(file))}>
              {() => (
                <>
                  <View style={{ minHeight: 48, borderRadius: 24 * grown, paddingHorizontal: 22, paddingVertical: 10, justifyContent: 'center', backgroundColor: c.accent }}>
                    <Words weight="600" tone="onAccent" align="center">
                      {desktop ? w.first.choose : w.first.tap}
                    </Words>
                  </View>
                  {desktop ? <Words weight="500">{w.first.drop}</Words> : null}
                  <Words as="note" tone="mute" align="center">
                    {w.first.kinds}
                  </Words>
                </>
              )}
            </DropPlace>
          </View>
          <View style={{ marginTop: 20 }}>
            <Acts>
              <Act small onPress={() => onAdd({ is: 'other' })}>
                {w.first.another}
              </Act>
            </Acts>
          </View>
        </>
      ) : null}
    </>
  );
}
