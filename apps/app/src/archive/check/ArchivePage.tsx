/**
 * What the archive will hold (docs/knowledge-and-archive.md sections 9 and 10), for the project's managers. The first thing
 * that is still open is the page's first words, with the way to settle it; under it the rest of them, what else to see to
 * before the project is archived, and what is in place. Once everything is kept, archiving is the page's action. An archived
 * project says since when, and is restored from here.
 */
import { useId, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { StoneState } from '@almodeer/charts';
import { archiveCheckLine, archivePageWords, documentsPageWords, firstName, formatNumber, interpolate, isolate, isolateName, packTitle, personName, pluralise, slipDay, thingsSaidOnToday } from '@almodeer/i18n';
import { ExportAll } from '../../documents/ExportAll';
import { heldOf } from '../../documents/held';
import { SignedPanel } from '../../documents/SignedPanel';
import { Stone, Stones } from '../../drawings';
import { Act, Acts, BackTo, Band, Brief, Col, Cols, Go, Heading, LargeThing, Lines, Loading, NotSaved, NotShared, Pile, Row, Rows, Second, Unfolds, useInFrame, useLanding, useLook, useRest, useTell, Words } from '../../kit';
import { useSpots } from '../../kit/sheet';
import { useTRPC } from '../../lib/trpc';
import { useManages } from '../../living/data';
import { useProjectManager } from '../../living/outgoing/useOutgoingPage';
import { useLetter } from '../../matters/letter';
import { useTaskSheet } from '../../plan/TaskSheet';
import { useProject } from '../../screens/hooks';
import { PAGE_HREF } from '../../shell/nav';
import { useShut } from '../../state/goOn';
import { useSession } from '../../state/session';
import { initialsOf } from '../../ui';
import { lostOf } from '../../ui/untilHere';
import { useArchiveCheck, useArchiveItems, useArchiveRefresh, type ArchiveCheck } from '../data';
import { AnswerPanel, ArchivePanel, RestorePanel } from './panels';
import { leftWith, namedLine, sorted, waysOf, type CheckLine, type WayTo } from './ways';

const STAGES = PAGE_HREF.stages;
/** Where a project is moved to its last stage, the one it is archived from. */
const CLOSING = `${STAGES}?stage=closing`;
/** How many papers a check names before the rest fold. The one that leads the page names them all. */
const NAMED = 3;
/** Where the page's action leads while its first check names several papers. */
const LED = 'led';

type Open = { is: 'answer'; line: CheckLine } | { is: 'signed'; id: string; name: string } | { is: 'archive' } | { is: 'restore' } | { is: 'export' };

export function ArchivePage() {
  const { locale, m } = useLook();
  const { name } = archivePageWords(locale);
  const back = { words: m.nav.stages, href: STAGES };
  useInFrame({ name, back });
  const manages = useManages();
  const check = useArchiveCheck(manages);
  const files = useArchiveItems();
  const project = useProject();
  const today = project.data?.today;
  if (!manages) return <Brief name={name} back={<BackTo {...back} />} waiting top={<NotShared back={back} />} />;
  // The list of files says where each paper is read. Without it the rest of the page still stands.
  if (!check.data || !today || (!files.data && !files.isError)) return <Brief name={name} back={<BackTo {...back} />} waiting top={lostOf(check) ?? lostOf(project) ?? <Loading blocks={[{ kind: 'large' }, { kind: 'rows', count: 4 }]} />} />;
  return <Checked of={check.data} today={today} back={<BackTo {...back} />} />;
}

/** The way that settles a check, whichever kind it is. */
const pressOf = (to: WayTo, open: (o: Open) => void, task: (id: string) => void) => (to.is === 'page' ? { href: to.href } : { onPress: () => (to.is === 'task' ? task(to.id) : open({ is: 'signed', id: to.id, name: to.name })) });

function Checked({ of, today, back }: { of: ArchiveCheck; today: string; back: ReactNode }) {
  const { locale, m } = useLook();
  const w = archivePageWords(locale);
  const { project, projectRole } = useSession();
  const task = useTaskSheet().open;
  const files = useArchiveItems();
  const [panel, setPanel] = useState<Open | null>(null);
  const shut = useShut(panel, setPanel);
  const date = (on: string) => slipDay({ locale, today }, on);
  const num = (n: number) => formatNumber(locale, n);
  const manager = projectRole === 'manager';
  const leads = useProjectManager();
  const { open, answered, inPlace: had, none } = sorted(of.lines.map((l) => namedLine(m, l)));
  const hrefOf = (id: string) => {
    const item = files.data?.items.find((i) => i.id === id);
    return (item && heldOf(locale, m, item).href) ?? `/plan/documents/outgoing/${id}`;
  };
  /** Where the papers that a check names are read isn't known: that is said in their place. */
  const lost = (l: CheckLine) => (l.check === 'outgoing_unsent' ? lostOf(files) : null);
  const ways = (l: CheckLine) => (lost(l) ? [] : waysOf({ locale, m, hrefOf }, of.lines.find((x) => x.check === l.check)!));
  const [first, ...others] = of.archived ? [] : open;
  const led = first ? ways(first) : [];
  const [way] = led;
  // Several papers are never settled by the first of them: the action leads to where each is named, with its own way on.
  const several = led.length > 1 && first ? w.several[first.check] : undefined;
  const { spot, goTo } = useSpots();
  const land = useLanding();
  const toAll = () => {
    goTo(LED);
    land(LED);
  };
  const answer = (line: CheckLine) => setPanel({ is: 'answer', line });
  const archive = () => setPanel({ is: 'archive' });

  const says = of.archived ? [interpolate(w.archived, { date: date(project?.archivedOn ?? today) })] : first ? [pluralise(locale, w.open[0], open.length), w.open[1]] : answered.length ? [of.stage === 'closing' ? w.readyBut : w.soFarBut, leftWith(locale, answered)] : of.stage === 'closing' ? [...w.kept] : [...w.soFar];
  const about = of.archived ? w.onlyRead : first ? archiveCheckLine(locale, first) : of.canArchive ? null : of.stage === 'closing' ? (leads ? interpolate(w.tell.by, { name: personName(locale, leads) }) : m.archive.archiving.onlyPm) : w.notYet;
  const acts = of.archived ? (
    manager ? (
      <Second landing="restore" onPress={() => setPanel({ is: 'restore' })}>
        {w.restore.go}
      </Second>
    ) : null
  ) : first ? (
    <>
      {several ? <Go onPress={toAll}>{pluralise(locale, w.ways.which, led.length)}</Go> : way ? <Go {...pressOf(way, setPanel, task)}>{way.words}</Go> : lost(first) ? null : <Go onPress={() => answer(first)}>{w.answer}</Go>}
      {way || lost(first) ? <Act onPress={() => answer(first)}>{w.answer}</Act> : null}
    </>
  ) : of.canArchive ? (
    <Go landing="archive" onPress={archive}>
      {w.archive}
    </Go>
  ) : of.stage === 'closing' ? (
    leads ? <TellReady name={leads} of={of} /> : null
  ) : (
    <Act href={CLOSING}>{w.stages}</Act>
  );
  const top = <LargeThing says={{ lines: says }} line={first ? undefined : about} />;
  const next = (
    <View style={{ gap: 16 }}>
      {first && about ? <Words style={{ maxWidth: 640 }}>{about}</Words> : null}
      {first?.answer ? <Came of={first} /> : null}
      {first ? lost(first) : null}
      {acts ? <Acts>{acts}</Acts> : null}
      <Counted
        stones={[...Array.from({ length: of.summary.met }, () => 'done' as const), ...answered.map(() => 'forecast' as const), ...open.map(() => 'open' as const)]}
        words={interpolate(w.counted, { met: num(of.summary.met), total: num(of.summary.total) })}
        folded={first ? had : []}
      />
    </View>
  );

  const press = (to: WayTo) => pressOf(to, setPanel, task);
  const asks: ReactNode[] = [
    several ? (
      <View key="led" ref={spot(LED)}>
        <Heading landing={LED}>{several}</Heading>
        <Named ways={led} label={several} place={LED} press={press} />
      </View>
    ) : null,
    others.length ? (
      <View key="others">
        <Heading>{w.others}</Heading>
        <Rows label={w.others}>
          {others.map((l) => (
            <OpenCheck key={l.check} of={l} ways={ways(l)} lost={lost(l)} press={press} onAnswer={() => answer(l)} />
          ))}
        </Rows>
      </View>
    ) : null,
    !of.archived && (of.packs.length || of.thingsSaid) ? <Before key="before" of={of} date={date} /> : null,
    of.links.length + of.packLinks.length ? <Links key="links" of={of} date={date} /> : null,
  ].filter(Boolean);
  // Once it is archived nothing can be settled any more, and what was left open is still said.
  const left =
    of.archived && open.length ? (
      <View key="left">
        <Heading>{w.left}</Heading>
        <Rows label={w.left}>
          {open.map((l) => (
            <Row key={l.check} plain mark={<Stone state="open" />} name={<>{archiveCheckLine(locale, l)}</>} />
          ))}
        </Rows>
      </View>
    ) : null;
  const all = (
    <View key="all">
      <Heading>{w.takeAll}</Heading>
      <Words tone="mute" style={{ marginTop: 4, maxWidth: 520 }}>
        {w.takeAllNote}
      </Words>
      <Acts>
        <Act landing="export" onPress={() => setPanel({ is: 'export' })}>
          {documentsPageWords(locale).go.export}
        </Act>
      </Acts>
    </View>
  );
  // What was answered with a reason still isn't kept: it stands over what is, with the way to settle it once it comes.
  const withReason = answered.length ? (
    <View key="withReason">
      <Heading>{w.withReason}</Heading>
      <Rows label={w.withReason}>
        {answered.map((l) => {
          const to = of.archived ? [] : ways(l);
          return (
            <Row
              key={l.check}
              plain
              mark={<Stone state="forecast" />}
              name={<>{archiveCheckLine(locale, l)}</>}
              note={l.answer ? interpolate(w.answered, { name: isolate(l.answer.by), reason: isolate(l.answer.reason) }) : undefined}
              acts={
                to.length === 1 ? (
                  <Act small {...press(to[0]!)}>
                    {to[0]!.words}
                  </Act>
                ) : undefined
              }
            />
          );
        })}
      </Rows>
    </View>
  ) : null;
  // A check that had nothing of its kind to look at is neither in place nor counted.
  const inPlace =
    had.length && !first ? (
      <View key="inPlace">
        <Heading>{w.inPlace}</Heading>
        <InPlace of={had} />
      </View>
    ) : null;
  const nothing = none.length ? (
    <View key="nothing">
      <Heading>{w.nothing}</Heading>
      <Rows label={w.nothing}>
        {none.map((l) => (
          <Row key={l.check} plain mark={<Stone state="none" />} name={<>{archiveCheckLine(locale, l)}</>} />
        ))}
      </Rows>
    </View>
  ) : null;
  // It is a choice and not the next step, so it stands after everything that would close what is open.
  const anyway =
    first && of.canArchive ? (
      <View key="anyway" style={{ alignItems: 'flex-start' }}>
        <Second landing="archive" onPress={archive}>
          {pluralise(locale, w.archiveOpen, open.length)}
        </Second>
      </View>
    ) : first && of.stage !== 'closing' ? (
      // Whoever comes here to archive a project that isn't closing yet is told where that begins, whatever is open.
      <View key="anyway">
        <Words tone="mute">{w.notYet}</Words>
        <Acts>
          <Act href={CLOSING}>{w.stages}</Act>
        </Acts>
      </View>
    ) : null;
  const past = <Past key="past" date={date} />;
  // What is asked leads. With nothing to ask, what is in place takes the room.
  const [lead, beside] = asks.length || first ? [[...asks, all, anyway], [left, withReason, inPlace, nothing, past]] : [[left, withReason, inPlace, nothing], [all, anyway, past]];

  return (
    <Brief name={w.name} back={back} top={top} first={next}>
      <Band>
        <Cols>
          <Col of={7}>
            <Pile>{lead}</Pile>
          </Col>
          <Col of={5}>
            <Pile>{beside}</Pile>
          </Col>
        </Cols>
      </Band>
      {panel?.is === 'answer' ? <AnswerPanel key={panel.line.check} line={panel.line} onClose={shut} /> : null}
      {panel?.is === 'signed' ? <SignedPanel key={panel.id} id={panel.id} name={panel.name} onDone={shut} onClose={shut} /> : null}
      {panel?.is === 'archive' ? <ArchivePanel of={of} onClose={shut} /> : null}
      {panel?.is === 'restore' ? <RestorePanel onClose={shut} /> : null}
      {panel?.is === 'export' ? <ExportAll onClose={shut} /> : null}
    </Brief>
  );
}

/** A mark for each check, and how many of them are in place. While another one is still open, those are folded into these words. */
function Counted({ stones, words, folded }: { stones: readonly StoneState[]; words: string; folded: readonly CheckLine[] }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', columnGap: 12, minHeight: 44 }}>
        <Stones of={stones} size={1.2} fixed level />
        {folded.length ? (
          <Act small opens={{ id, open }} onPress={() => setOpen(!open)}>
            {words}
          </Act>
        ) : (
          <Words as="note" tone="mute">
            {words}
          </Words>
        )}
      </View>
      <Unfolds open={open && folded.length > 0} id={id} style={{ maxWidth: 640 }}>
        <InPlace of={folded} />
      </Unfolds>
    </View>
  );
}

function InPlace({ of }: { of: readonly CheckLine[] }) {
  const { locale } = useLook();
  return (
    <Rows label={archivePageWords(locale).inPlace}>
      {of.map((l) => (
        <Row key={l.check} plain mark={<Stone state="done" />} name={<>{archiveCheckLine(locale, l)}</>} />
      ))}
    </Rows>
  );
}

/** For a manager who can't archive it: a message to the one who does, from their own email. */
function TellReady({ name, of }: { name: string; of: ArchiveCheck }) {
  const { locale } = useLook();
  const { me, project } = useSession();
  const w = archivePageWords(locale);
  const num = (n: number) => formatNumber(locale, n);
  const at = { name: firstName(name), project: project!.name, met: num(of.summary.met), total: num(of.summary.total), page: w.name, me: me.user.name };
  const { button, panel } = useLetter(`archive:${project!.id}`, { to: { name, initials: initialsOf(name), side: 'us' }, language: locale, subject: interpolate(w.tell.subject, at), body: interpolate(w.tell.body, at) });
  return (
    <>
      {button({ as: 'second', name: interpolate(w.tell.go, { name: isolateName(locale, firstName(name)) }) })}
      {panel}
    </>
  );
}

/** The reason a check was once answered with, where it has come back since. */
function Came({ of }: { of: CheckLine }) {
  const { locale } = useLook();
  if (!of.answer) return null;
  return (
    <Words as="note" tone="mute" style={{ maxWidth: 640 }}>
      {interpolate(archivePageWords(locale).back, { reason: isolate(of.answer.reason) })}
    </Words>
  );
}

type PressOf = (to: WayTo) => { href: string } | { onPress: () => void };

/** The papers a check names, each a row that opens what settles it, and a `place` to land on. A signed copy is added from its row: the paper itself is here already. */
function Named({ ways, label, place, press }: { ways: readonly WayTo[]; label: string; place: string; press: PressOf }) {
  const { locale } = useLook();
  const w = archivePageWords(locale).ways;
  return (
    <Rows label={label}>
      {ways.map((to) => {
        const name = to.typed ? to.name : <>{to.name}</>;
        return to.is === 'signed' ? (
          <Row
            key={to.key}
            plain
            landing={place + to.key}
            name={name}
            acts={
              <Act small said={to.words} {...press(to)}>
                {w.signed}
              </Act>
            }
          />
        ) : (
          <Row key={to.key} plain landing={place + to.key} name={name} open={press(to)} caret />
        );
      })}
    </Rows>
  );
}

/** A check that is still open: what it found, the way to each paper it names, and the way to leave it as it is. */
function OpenCheck({ of, ways, lost, press, onAnswer }: { of: CheckLine; ways: readonly WayTo[]; lost: ReactNode; press: PressOf; onAnswer: () => void }) {
  const { locale } = useLook();
  const w = archivePageWords(locale);
  const [all, setAll] = useState(false);
  const rest = useRest();
  const id = useId();
  const words = archiveCheckLine(locale, of);
  const shown = all ? ways : ways.slice(0, NAMED);
  const several = ways.length > 1;
  return (
    <View style={{ paddingVertical: 12, gap: 4 }}>
      <Words weight="600">{words}</Words>
      <Came of={of} />
      {lost}
      {several ? <Named ways={shown} label={words} place={id} press={press} /> : null}
      <Acts>
        {several
          ? null
          : ways.map((to) => (
              <Act key={to.key} small {...press(to)}>
                {to.words}
              </Act>
            ))}
        {ways.length > shown.length ? (
          <Act small onPress={() => rest(id + ways[shown.length]!.key, () => setAll(true))}>
            {pluralise(locale, w.ways.more, ways.length - shown.length)}
          </Act>
        ) : null}
        <Act small said={interpolate(w.answerSaid, { check: words })} onPress={onAnswer}>
          {w.answer}
        </Act>
      </Acts>
    </View>
  );
}

/** What no check asks for and archiving would leave behind: a pack that nobody has answered, and what was said and not recorded. */
function Before({ of, date }: { of: ArchiveCheck; date: (on: string) => string }) {
  const { locale } = useLook();
  const w = archivePageWords(locale);
  const said = thingsSaidOnToday(locale, of.thingsSaid);
  return (
    <View>
      <Heading>{w.before}</Heading>
      <Rows label={w.before}>
        {of.packs.map((p) => (
          <Row key={p.id} name={<>{packTitle(locale, { number: p.number, party: p.party })}</>} note={interpolate(w.pack, { date: date(p.sentOn) })} open={{ href: `/report/stages/closure/${p.id}` }} caret />
        ))}
        {said ? <Row key="said" name={<>{said}</>} /> : null}
      </Rows>
    </View>
  );
}

function Links({ of, date }: { of: ArchiveCheck; date: (on: string) => string }) {
  const { locale } = useLook();
  const w = archivePageWords(locale);
  const trpc = useTRPC();
  const { project } = useSession();
  const tell = useTell();
  const refresh = useArchiveRefresh();
  const stop = useMutation(
    trpc.archive.stopLinks.mutationOptions({
      onSuccess: async () => {
        await refresh();
        tell(w.stopped);
      },
    }),
  );
  const count = of.links.length + of.packLinks.length;
  const until = (on: string) => interpolate(w.until, { date: date(on) });
  return (
    <View>
      <Heading>{w.links}</Heading>
      <Rows label={w.links}>
        {of.packLinks.map((l) => (
          <Row key={l.id} name={<>{packTitle(locale, { number: l.number, party: l.party })}</>} note={until(l.expiresOn)} />
        ))}
        {of.links.map((l) => (
          <Row key={l.id} name={l.title} note={until(l.expiresOn)} />
        ))}
      </Rows>
      <Words as="note" tone="mute" style={{ marginTop: 8 }}>
        {w.linksStay}
      </Words>
      <Acts>
        <Act waiting={stop.isPending} onPress={() => stop.mutate({ projectId: project!.id })}>
          {pluralise(locale, w.stop, count, { count: formatNumber(locale, count) })}
        </Act>
      </Acts>
      {stop.error ? <NotSaved error={stop.error} /> : null}
    </View>
  );
}

/** Every time the project was archived and restored, and why. */
function Past({ date }: { date: (on: string) => string }) {
  const { locale } = useLook();
  const { project } = useSession();
  const w = archivePageWords(locale);
  const history = useQuery(useTRPC().archive.history.queryOptions({ projectId: project!.id }));
  const past = history.data;
  const lost = lostOf(history);
  if (lost)
    return (
      <View>
        <Heading>{w.history}</Heading>
        {lost}
      </View>
    );
  if (!past?.length) return null;
  return (
    <View>
      <Heading>{w.history}</Heading>
      <Rows label={w.history}>
        {past.map((e, i) => (
          <Row key={i} plain name={<>{interpolate(w.past[e.event], { name: isolate(e.by) })}</>} note={<Lines of={[e.gaps ? pluralise(locale, w.pastOpen, e.gaps, { date: date(e.on), count: formatNumber(locale, e.gaps) }) : date(e.on), e.note ? isolate(e.note) : null]} />} />
        ))}
      </Rows>
    </View>
  );
}
