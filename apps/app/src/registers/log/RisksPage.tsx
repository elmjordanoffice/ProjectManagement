import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { calendarDaysBetween, entryLabel, RAID_KINDS, type RaidKind } from '@almodeer/domain';
import { interpolate, riskPageWords, type RiskPageWords } from '@almodeer/i18n';
import { usePathname } from '../../lib/here';
import { Act, Acts, Awaited, Brief, Facts, Filter, Loading, Nothing, NotLoaded, NotSaved, NotShared, OpenList, Showing, StonesKey, useInFrame, useLook, useTell, Words } from '../../kit';
import { Round } from '../../kit/parts/Choosing';
import { land } from '../../kit/parts/landing';
import { Bits } from '../../health/Bits';
import { useLooked } from '../../lib/looked';
import { PlusIcon } from '../../ui/icons';
import { useTaskSheet } from '../../plan/TaskSheet';
import { useShut } from '../../state/goOn';
import { useSession } from '../../state/session';
import { ExportOf, REGISTER_OF } from './ExportOf';
import { useEntries, useGaps, usePageViews, useStartRegisters } from '../data';
import { EntryPanel, type EntryAsked } from './EntryPanel';
import { FirstDay } from './FirstDay';
import { OpenEntry, type Beside } from './OpenEntry';
import { AsidePanel, CommentsPanel, GapsPanel, GivePanel, gapsIn } from './SmallPanels';
import { ToRehearsal } from './ToRehearsal';
import { useEntryChanges, useLog, type LogPage } from './useLog';
import { groupsOf, isOf, lacksWho, openCounts, openFirst, SHOWS, showFrom, stoneOf, type Dated, type Show } from './view';

const HERE = '/plan/risks';
export const TABLE = '/plan/risks/table';
const PLAN = '/plan';
/** What a view adds when nobody says otherwise. */
const ADDS: Record<Show, RaidKind> = { all: 'risk', risks: 'risk', issues: 'issue', relied: 'assumption' };

/** Risks: the log as a list, and the entry that bites first open beside it. */
export function RisksPage() {
  const { locale, m } = useLook();
  const views = usePageViews('risks');
  const offered = views.offered.length > 0;
  const log = useLog(offered);
  const { page } = log;
  const failed = views.failed ?? log.failed;
  const today = page?.log.today ?? '';
  const w = useMemo(() => riskPageWords(locale, today), [locale, today]);
  const back = { words: m.nav.spaces.plan, href: PLAN };
  if (failed)
    return (
      <Alone name={w.title} back={back}>
        <NotLoaded error={failed.error} onRetry={failed.retry} />
      </Alone>
    );
  if (!offered && !views.waits)
    return (
      <Alone name={w.title} back={back}>
        <NotShared back={back} />
      </Alone>
    );
  if (!page)
    return <Coming name={w.title} back={back} />;
  return <Loaded page={page} w={w} />;
}

/** The page's frame while there is no list to stand in it. */
export function Alone({ name, back, children }: { name: string; back: { words: string; href: string }; children: React.ReactNode }) {
  useInFrame({ name, back });
  return <Brief name={name} waiting top={children} />;
}

const ENTRY = [{ kind: 'large' }, { kind: 'drawing', height: 280 }] as const;

/** The list and the entry beside it while they are on their way, each in its own place. */
function Coming({ name, back }: { name: string; back: { words: string; href: string } }) {
  useInFrame({ name, back });
  return (
    <OpenList
      open={null}
      onOpen={() => undefined}
      groups={[]}
      head={
        <View style={{ minHeight: 44, justifyContent: 'center' }}>
          <Words as="lead" heading={1}>
            {name}
          </Words>
        </View>
      }
      above={
        <View style={{ marginTop: 16 }}>
          <Loading blocks={[{ kind: 'rows', count: 6 }]} />
        </View>
      }
    >
      <Loading blocks={ENTRY} />
    </OpenList>
  );
}

interface Added {
  id: string;
  words: string;
  /** Why it couldn't be taken back. */
  failed?: unknown;
}
/** What was added a moment ago: on a phone its entry is a page of its own, which is drawn anew. */
const latest: { added: Added | null } = { added: null };

function Loaded({ page, w }: { page: LogPage; w: RiskPageWords }) {
  const { locale, m, layout } = useLook();
  const { project } = useSession();
  const router = useRouter();
  const tell = useTell();
  const start = useStartRegisters(
    () => tell(w.first.drafting),
    () => undefined,
  );
  const params = useLocalSearchParams<{ show?: string; view?: string; filter?: string; entry?: string; add?: string; task?: string }>();
  const show = showFrom(params);
  const changes = useEntryChanges();
  const sheet = useTaskSheet();
  const gaps = useGaps();
  const [asked, setAsked] = useState<EntryAsked | null>(() => ((RAID_KINDS as readonly string[]).includes(params.add ?? '') && page.edits ? { kind: params.add as RaidKind, taskId: params.task ?? null } : null));
  /** What stands beside an entry, and which: the one that is open by itself changes as the list does. */
  const [beside, setBeside] = useState<{ what: Beside; of: string } | null>(null);
  const [all, setAll] = useState<'gaps' | 'export' | null>(null);
  const [added, setAdded] = useState<Added | null>(() => (latest.added?.id === params.entry ? latest.added : null));
  useEffect(() => {
    if (!params.entry) latest.added = null;
  }, [params.entry]);
  const { log } = page;
  const groups = groupsOf(show, log);
  const phone = layout === 'phone';
  const open = openFirst(params.entry, groups, !phone);
  const entryOf = (id: string | null | undefined) => [...log.entries, ...log.drafts].find((e) => e.id === id) ?? null;
  const entry = entryOf(open);
  const back = { words: m.nav.spaces.plan, href: PLAN };
  // On a phone an open entry is a page of its own, and the bar leads back to the list.
  useInFrame({ name: w.title, back: phone && params.entry ? { words: w.title, href: addressOf(show) } : back });
  const reading = useEntries('raid');
  const looked = useLooked(params.entry ?? null, !!entry, reading);
  /** Nobody can say yet that the entry that was asked for isn't here. */
  const waits = looked === 'coming' || looked === 'unread';
  const openAt = (id: string | null, among: Show = show) => {
    // There it has a place of its own too, so Back returns to the list it was opened from.
    if (phone && id && id !== params.entry) router.push(addressOf(among, id) as Href);
    else router.setParams({ ...(among === show ? null : { show: among, view: undefined, filter: undefined }), entry: id ?? undefined });
  };
  const empty = !log.entries.length && !log.drafts.length;
  const shutBeside = useShut(beside, setBeside);
  const shutAll = useShut(all, setAll);
  /** Back to the list, from the entry that was open at the press. */
  const leave = useShut(params.entry ?? null, () => openAt(null));
  const besides = (what: Beside) => (beside?.what === what ? entryOf(beside.of) : null);
  // Pressed in a message, which may stand over another page by then, and over this one as it is by then.
  const again = useRef<((id: string) => void) | null>(null);
  const at = usePathname();
  useLayoutEffect(() => {
    if (at !== HERE) return;
    again.current = (id) => {
      openAt(id, 'all');
      const e = entryOf(id);
      if (e && lacksWho(e)) setBeside({ what: 'give', of: id });
    };
    return () => void (again.current = null);
  });
  const giveAgain = (id: string) => (again.current ? again.current(id) : router.push(addressOf('all', id) as Href));

  const panels = (
    <>
      <EntryPanel
        asked={asked}
        page={page}
        w={w}
        changes={changes}
        onClose={() => setAsked(null)}
        onAdded={(row) => {
          const words = interpolate(w.panel.added[row.kind], { label: entryLabel(row.kind, row.number) ?? '' });
          latest.added = { id: row.id, words };
          setAdded(latest.added);
          openAt(row.id, isOf(show, { kind: row.kind }) ? show : 'all');
          tell(words);
          land(`added:${row.id}`);
        }}
      />
      <GivePanel e={besides('give')} page={page} w={w} changes={changes} onClose={shutBeside} onAgain={giveAgain} />
      <AsidePanel e={besides('aside')} w={w} changes={changes} onClose={shutBeside} onDone={leave} />
      <CommentsPanel e={besides('comments')} w={w} onClose={shutBeside} />
      <GapsPanel open={beside?.what === 'gaps' || all === 'gaps'} id={beside?.what === 'gaps' ? beside.of : null} w={w} onClose={() => (setBeside(null), setAll(null))} onOpen={(id) => openAt(id, 'all')} />
      <ExportOf open={all === 'export'} register={REGISTER_OF[show]} name={w.title} onClose={shutAll} />
    </>
  );

  if (empty && !waits)
    return (
      <>
        <FirstDay page={page} w={w} onAdd={() => setAsked({ kind: 'risk' })} />
        {panels}
      </>
    );

  const counts = openCounts(show, log);
  const issues = [...log.entries, ...log.drafts].some((e) => e.kind === 'issue');
  const kinds = SHOWS.filter((id) => id !== 'issues' || issues || show === 'issues').map((id) => ({ id, words: w.show[id] }));
  const choose = (id: Show) => router.setParams({ show: id === 'all' ? undefined : id, view: undefined, filter: undefined, entry: undefined });
  const lacking = page.edits ? gapsIn(gaps.data, null).length : 0;
  const stones = [...new Set(groups.flatMap((g) => g.entries.map((x) => stoneOf(x.entry))))];
  const keys = (['late', 'risk', 'open', 'forecast'] as const).filter((s) => stones.includes(s));
  return (
    <>
      <OpenList
        open={open}
        onOpen={openAt}
        groups={groups.map((g) => ({ id: g.id, title: w.groups[g.id], entries: g.entries.map((x) => listed(x, w, page.log.today)) }))}
        head={
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              {/* Beside an open entry the entry's own words are the page's first heading. */}
              <Words as={layout === 'tablet' ? 'title' : 'lead'} heading={phone || !entry ? 1 : 2} style={{ flexShrink: 1 }}>
                {w.title}
              </Words>
              {page.edits ? (
                <View style={{ marginEnd: -8 }}>
                  <Round icon={PlusIcon} label={w.add} onPress={() => setAsked({ kind: ADDS[show] })} />
                </View>
              ) : null}
            </View>
            <Words tone="mute" style={{ marginTop: 2 }}>
              {[w.inHand(counts.all, counts.attention), ...(counts.drafts ? [w.confirmOf(counts.drafts)] : [])].join(' · ')}
            </Words>
            {page.manages ? <ToRehearsal today={page.log.today} /> : null}
          </>
        }
        above={
          <View style={phone ? null : { marginTop: 8 }}>
            {phone ? null : <Filter label={w.show.label} kinds={kinds} chosen={show} onChoose={choose} />}
            {groups.length || waits ? null : (
              <Words tone="mute" style={{ marginTop: 20 }}>
                {w.noneIn(show, !!project?.archivedOn)}
              </Words>
            )}
          </View>
        }
        one={<Showing groups={[{ label: w.show.label, kinds, chosen: show, onChoose: (id) => choose(id as Show) }]} />}
        below={
          <View style={{ marginTop: 20, gap: 12 }}>
            {keys.length ? <StonesKey of={keys.map((state) => ({ state, words: w.key[state] }))} /> : null}
            <Acts>
              <Act small href={tableHref(show)}>{w.table}</Act>
              <Act small onPress={() => setAll('export')}>{w.export}</Act>
              {lacking ? <Act small onPress={() => setAll('gaps')}>{w.gapsOf(lacking)}</Act> : null}
              {page.edits && page.offered && !start.isPending ? <Act small onPress={() => project && start.mutate({ projectId: project.id, language: locale })}>{m.drafting.offer.yes}</Act> : null}
            </Acts>
            {start.error ? <NotSaved error={start.error} /> : null}
          </View>
        }
      >
        {entry ? (
          <OpenEntry
            key={entry.id}
            page={page}
            e={entry}
            w={w}
            changes={changes}
            justAdded={added?.id === entry.id ? added.words : null}
            undoFailed={added?.failed}
            onUndoAdd={() => {
              // Another may have been added, or opened, by the time the answer is here.
              const of = (one: Added | null) => one?.id === entry.id;
              const failed = (why: unknown) => setAdded((was) => (was && of(was) ? { ...was, failed: why } : was));
              failed(null);
              changes.aside.mutate({ of: entry, reason: null }, { onSuccess: () => (setAdded((was) => (of(was) ? null : was)), tell(w.asideDone), leave()), onError: failed });
            }}
            onBeside={(what) => (what === 'correct' ? setAsked({ entry }) : setBeside({ what, of: entry.id }))}
            onOpen={(id) => openAt(id, 'all')}
            onStay={() => openAt(entry.id)}
            onTask={page.plan ? sheet.open : null}
          />
        ) : waits ? (
          <Awaited looked={looked} reading={reading} blocks={ENTRY} />
        ) : params.entry ? (
          <NotShared back={{ words: w.title, href: HERE }} />
        ) : (
          <Nothing words={w.choose} />
        )}
      </OpenList>
      {panels}
    </>
  );
}

const addressOf = (show: Show, entry?: string): string => {
  const query = new URLSearchParams({ ...(show === 'all' ? null : { show }), ...(entry ? { entry } : null) }).toString();
  return query ? `${HERE}?${query}` : HERE;
};
const tableHref = (show: Show) => (show === 'all' ? TABLE : `${TABLE}?show=${show}`);

const listed = ({ entry: e, date }: Dated, w: RiskPageWords, today: string) => {
  const state = stoneOf(e);
  return {
    id: e.id,
    name: e.title,
    state,
    said: state === 'done' ? w.groups.closed : state === 'none' ? w.key.open : w.key[state],
    note: e.state === 'draft' ? w.unconfirmed[e.kind as RaidKind] : e.open ? <Facts of={w.entryNote({ lacks: lacksWho(e), on: date.on, for: date.for, past: date.on ? calendarDaysBetween(date.on, today) : 0, asks: e.asksIfHeld }).map((said, i) => <Bits key={i} of={said} />)} /> : e.closedOn ? w.day(e.closedOn) : w.groups.closed,
  };
};
