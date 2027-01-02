import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { formatNumber, headlines, interpolate, ownDay, partsWords, waitWords, type CommitmentPageWords, type HeadlineSaid, type RunCounts, type RunWords } from '@almodeer/i18n';
import type { Asks, SayFor } from '../commitments/page/asks';
import type { Piece, Pieces } from '../commitments/page/view';
import { Face, Months } from '../drawings';
import {
  Act,
  Acts,
  DatedRow,
  DayCards,
  Facts,
  FigureLine,
  FootLinks,
  Go,
  GroupHeading,
  LateRows,
  LeadFoot,
  LeadLine,
  ListPanel,
  NotSaved,
  PageHead,
  PageTiles,
  Row,
  Rows,
  Second,
  StonesKey,
  Tile,
  TileActs,
  TilePage,
  TrackBars,
  useLook,
  Words,
  type Day,
  type DoneProps,
  type LateRow,
  type LeadFootProps,
  type Person,
  type Way,
} from '../kit';
import { dueDay } from '../today/due';
import { askedOf, askingOf, byMonth, nextDates, pastTheirDates, willMiss, type DecisionDay, type RunLead } from './view';


/** A page of the space, and what of it stands on its tile. One that holds nothing to count is there by what it is for. */
export interface RunPage {
  key: string;
  name: string;
  href: string;
  /** The one line on it that matters. */
  line: string | null;
  /** What its own page says first, in a few words, for a phone's tiles. `needs`: it waits for the reader. */
  fact: { words: string; needs: boolean } | null;
  holds?: { is: 'tasks'; counts: RunCounts } | { is: 'decisions'; days: readonly DecisionDay[]; /** One of them waits for the reader. */ asks: boolean } | { is: 'heard'; lines: readonly { key: string; name: string; last: Day | null }[] };
}

export interface RunViewProps {
  w: RunWords;
  cw: CommitmentPageWords;
  pieces: Pieces;
  lead: RunLead;
  /** Due within a week and nobody has said anything of them; for the managers. */
  unheard: readonly Piece[];
  asks: Asks | null;
  /** Opens the letter to whoever has a late piece and can't be asked in the app. */
  onWrite: (id: string) => void;
  sayFor: SayFor;
  onSay: (id: string) => void;
  onOpen: (id: string) => void;
  /** The days the contract gives, by their month. */
  contract: ReadonlyMap<string, readonly { on: Day; or: Day | null }[]>;
  /** Every page with a line in the menu, and those of them with a tile of their own under the lead. */
  lines: readonly RunPage[];
  pages: readonly RunPage[];
  /** When the page was read. */
  updated: string;
  /** What moved since the reader last looked, and the way to it. */
  moved?: Way | null;
  children?: ReactNode;
}

const COMMITMENTS = '/run/commitments';
/** The most rows a tile holds before the rest go behind it. */
const MOST = 3;

/**
 * Run's home as a page of tiles: the late work and the one action that would move it, what else waits for the reader, and
 * under it how the work stands. A page of the space is behind the round arrow of the tile that says what is live on it.
 */
export function RunView(props: RunViewProps) {
  const { w, pieces, lead, lines, pages, updated, moved, children } = props;
  const { frame, locale, layout, m } = useLook();
  const phone = layout === 'phone';
  const at = { locale, today: pieces.today };
  const says: HeadlineSaid =
    lead.kind === 'late' || lead.kind === 'unheard' || lead.kind === 'kept'
      ? headlines.run[lead.kind](at, { n: lead.n })
      : lead.kind === 'first'
        ? headlines.run.first(at, { on: ownDay(dueDay(lead.piece)) })
        : headlines.run[lead.kind](at);
  const waits = (page: RunPage) => page.holds?.is === 'heard' || (page.holds?.is === 'decisions' && page.holds.asks);
  const needs = pages.filter(waits);
  const rest = pages.filter((page) => !waits(page) && holdsMore(page));
  // A page with nothing of its own to show is in the sidebar, and on a phone it has its tile right after the lead. Beside the rail, which has no pages, all of them stand in one tile.
  const bare = frame === 'tablet' || frame === 'railed' ? pages.filter((page) => !waits(page) && !holdsMore(page)) : [];
  // What waits on one of them has one line to say, and stands in the page's own.
  const news = phone ? [] : pages.flatMap((page) => (page.fact?.needs && !holdsMore(page) ? [{ ...page, words: page.fact.words }] : []));
  const next = nextDates(pieces);
  const first = lead.kind === 'late' || lead.kind === 'unheard' || lead.kind === 'none' || needs.length > 0;
  const spacePages = phone ? <PageTiles label={m.nav.spaces.run} pages={lines.map(({ key, name, href, fact }) => ({ key, name, href, fact: fact?.words ?? null, needs: fact?.needs }))} /> : null;
  const tileOf = (page: RunPage) => <PageTile key={page.key} {...props} page={page} />;
  return (
    <>
      <TilePage
        head={
          <PageHead
            title={says.lines.join(' ')}
            {...(phone ? {} : { line: updated })}
            {...(news.length
              ? {
                  end: (
                    <Acts>
                      {news.map(({ key, name, href, words }) => (
                        <Act key={key} href={href} said={`${name}: ${words}`}>
                          {words}
                        </Act>
                      ))}
                    </Acts>
                  ),
                }
              : {})}
          />
        }
      >
        {lead.kind === 'late' ? <Late {...props} under={spacePages} /> : lead.kind === 'unheard' ? <Unheard {...props} /> : lead.kind === 'none' ? <NoneYet {...props} /> : null}
        {lead.kind === 'late' ? null : spacePages}
        <Misses {...props} />
        {needs.map(tileOf)}
        {first && (pieces.all.length > 0 || rest.length > 0) ? <GroupHeading>{w.itStands}</GroupHeading> : null}
        {lead.kind === 'kept' ? <Kept {...props} of={lead.pieces} /> : null}
        {pieces.all.length > 0 ? <ByMonth {...props} /> : null}
        {next.length > 0 ? (
          <Tile size="lead" name={w.next}>
            <DayCards none="" cards={next.map((c) => ({ id: c.id, on: ownDay(dueDay(c)), tone: 'time', name: c.name, note: [c.otherDue ? w.orOn(c.otherDue) : c.off ? w.soBy(c.off) : null, whose(props, c) ?? w.nobody].filter(Boolean).join(locale === 'ar' ? '، ' : ', '), open: { onPress: () => props.onOpen(c.id) } }))} />
          </Tile>
        ) : null}
        {rest.filter(bars).map(tileOf)}
        {rest.filter((page) => !bars(page)).map(tileOf)}
        {bare.length ? (
          <Tile size="full">
            <Rows label={m.nav.spaces.run}>
              {bare.map((page) => (
                <Row key={page.key} name={page.name} note={page.line ?? undefined} open={{ href: page.href }} caret />
              ))}
            </Rows>
          </Tile>
        ) : null}
        {moved ? <FootLinks ways={[moved]} /> : null}
        {/* On a phone the first action needs the room at the head, so when the page was read stands at its foot. */}
        {phone ? (
          <View style={{ width: '100%', paddingHorizontal: 6, paddingTop: 6 }}>
            <Words as="note" tone="mute">
              {updated}
            </Words>
          </View>
        ) : null}
      </TilePage>
      {children}
    </>
  );
}

/** It stands beside the next dates, which are as tall. Beside a page with one line to say it would leave that one's tile empty. */
const bars = ({ holds }: RunPage) => holds?.is === 'tasks';

/** There is more of it to show than its line. */
const holdsMore = ({ holds }: RunPage) => !!holds && (holds.is !== 'decisions' || holds.days.length > 0);

type Seen = Pick<RunViewProps, 'w' | 'cw' | 'pieces'>;
const whose = ({ w, cw, pieces }: Seen, c: Piece) => (c.owners.length === 0 ? null : c.owners.length === 1 && c.owners[0]!.id === pieces.me ? w.you : cw.names(c.owners.map((p) => p.name)));

/** What one page of the space says on its tile. */
function PageTile({ page, w }: RunViewProps & { page: RunPage }) {
  const { locale, layout } = useLook();
  // On a phone the page's tile over it has said the count.
  const phone = layout === 'phone';
  const { holds, name, line } = page;
  const open = { href: page.href, words: w.openPageOf(name) };
  if (holds?.is === 'decisions' && holds.days.length > 0)
    return (
      <Tile size="lead" name={name} under={phone ? undefined : (line ?? undefined)} open={open}>
        <DayCards none="" cards={holds.days.map((d) => ({ id: d.id, on: d.on, tone: d.late ? 'late' : d.is === 'lookBack' ? 'time' : 'risk', name: d.name, note: w.decisionNote(d.is, d.of), open: { href: `/run/decisions/${d.id}` } }))} />
      </Tile>
    );
  if (holds?.is === 'heard')
    return (
      <Tile size="beside" name={name} under={phone ? undefined : w.heardCount(holds.lines.length)} open={open}>
        <Rows label={name}>
          {holds.lines.slice(0, MOST).map((l) => (
            <Row key={l.key} plain name={l.name} note={w.lastWord(l.last)} />
          ))}
        </Rows>
      </Tile>
    );
  if (holds?.is === 'tasks') {
    const { count, words, parts, none } = w.startedParts(holds.counts);
    return (
      <Tile size="beside" name={name} open={open}>
        {count > 0 && !phone ? <FigureLine value={formatNumber(locale, count)} words={words} /> : null}
        <TrackBars rows={parts} none={none} />
      </Tile>
    );
  }
  return null;
}

/** What is past its date, whose it is and what would move it. What is late only behind it stands on a tile beside. */
function Late(props: RunViewProps & { /** What stands right after the tile with the action. */ under: ReactNode }) {
  const { w, cw, pieces, asks, lead, onOpen } = props;
  const { layout } = useLook();
  const [listed, setListed] = useState(false);
  const phone = layout === 'phone';
  const all = lead.kind === 'late' ? lead.n : 0;
  const { first, behind } = pastTheirDates(pieces);
  const { roots, behind: held } = pieces.holding;
  const ahead = held.filter((c) => c.state !== 'late');
  // What is known of a late piece since: an answer, or that it was asked for. That nothing is known is said by the action.
  const since = (c: Piece) => {
    const asked = asks?.asked.get(c.id);
    if (c.word?.expected && c.word.expected >= pieces.today) return interpolate(w.expected, { date: w.day(c.word.expected) });
    if (asked) return cw.askedOn(asked);
    return c.owners.length === 0 || phone ? undefined : w.noDate;
  };
  const person = (c: Piece): Person => (c.owners[0] ? { ...c.owners[0], name: whose(props, c)! } : { name: w.nobody, initials: '?', side: 'none' });
  const row = (c: Piece): LateRow => ({ id: c.id, who: person(c), name: c.name, days: c.lateBy, late: cw.lateBy(c.lateBy, c.milestone), since: since(c), open: { onPress: () => onOpen(c.id) } });
  const shown = (first.length > 0 ? first : behind).slice(0, 2);
  const says = held.length > 0 ? w.waitOn(held.length, all, roots.length) : { words: first.length > 0 ? w.alone(all) : w.earlierWork(all) };
  const heading = behind.length === 0 ? undefined : first.length === 0 ? w.also : w.behindThem(behind.length, first.length);
  const beside = first.length > 0 && behind.length > 0;
  const more = first.length > shown.length || (!beside && behind.length > shown.length);
  const seeAll = (n: number) => <Second onPress={() => setListed(true)}>{w.seeAllOf(n)}</Second>;
  const faces = ahead.flatMap((c) => c.owners.slice(0, 1)).filter((p, i, list) => list.findIndex((x) => x.id === p.id) === i);
  return (
    <>
      <Tile tone="lead" size="lead">
        <LeadLine {...says} />
        <LateRows rows={shown.map(row)} />
        <Asking {...props} first={first} behind={!beside && ahead.length > 0 ? { people: faces.slice(0, 2), more: Math.max(0, ahead.length - Math.min(2, faces.length)) || undefined, words: w.stillAhead(ahead.length, false) } : undefined}>
          {more ? seeAll(first.length > 0 ? first.length : all) : null}
        </Asking>
      </Tile>
      {props.under}
      {beside ? (
        <Tile size="beside" name={heading} under={ahead.length > 0 ? w.stillAhead(ahead.length, true) : undefined}>
          <Rows label={heading!}>
            {behind.slice(0, MOST).map((c) => (
              <Row
                key={c.id}
                name={c.name}
                note={<Facts of={[whose(props, c) ?? w.nobody, waitsFor(props, c, first)]} />}
                end={
                  <Words as="note" weight="600" tone="lateInk" align="end" piece>
                    {cw.lateBy(c.lateBy, c.milestone)}
                  </Words>
                }
                open={{ onPress: () => onOpen(c.id) }}
              />
            ))}
          </Rows>
          {behind.length > MOST ? <TileActs>{seeAll(behind.length)}</TileActs> : null}
        </Tile>
      ) : null}
      <ListPanel
        open={listed}
        onClose={() => setListed(false)}
        title={w.list.late}
        groups={[
          { id: 'first', title: undefined, items: first },
          { id: 'behind', title: heading, items: behind },
        ]
          .filter((group) => group.items.length > 0)
          .map(({ items, ...group }) => ({ ...group, counted: true, items: items.map((c) => item(props, c)) }))}
      />
    </>
  );
}

/** What a piece late behind others waits for: both of the two above, or the first by its name. */
function waitsFor({ w, cw }: Seen, c: Piece, first: readonly Piece[]): string | null {
  if (first.length === 2 && c.waitsFor.length > 1 && first.every((root) => c.before.includes(root.id))) return w.forBoth;
  return c.waitsFor.length > 0 ? interpolate(cw.waitsOnAlone, { what: cw.awaited(c.waitsFor.slice(0, 1)) }) : null;
}

const item = (props: RunViewProps, c: Piece) => ({
  id: c.id,
  name: c.name,
  note: whose(props, c) ?? props.w.nobody,
  end: c.doneOn ? props.w.day(c.doneOn) : c.delivered ? props.w.day(c.delivered.on) : c.owesNoDay ? undefined : props.cw.due(dueDay(c)),
  state: c.state,
  open: { onPress: () => props.onOpen(c.id) },
});

/**
 * One question to whoever holds the rest up. Those the app can reach read it at once, and what was asked stands in the
 * button's place, with its way back that day; beside it the first of the rest is written to. Someone whose own work is late
 * says when it will land, and whoever can do neither is led to the commitments themselves.
 */
function Asking({ w, cw, pieces, asks, sayFor, onSay, onWrite, first, behind, children }: RunViewProps & { first: readonly Piece[]; behind: LeadFootProps['behind']; children: ReactNode }) {
  const { here, away, asked, wrote, mine } = askingOf(first, pieces, asks, sayFor);
  const did = (list: readonly Piece[], words: (names: readonly string[]) => string, landing: string): DoneProps[] => {
    const back = list.filter((c) => asks!.asked.get(c.id)?.mayTakeBack).map((c) => c.id);
    return list.length > 0 ? [{ words: words(askedOf(list)), landing, ...(back.length > 0 ? { undo: () => asks!.takeBack(back) } : null) }] : [];
  };
  const done = [...did(asked, w.asked, 'run:ask'), ...did(wrote, w.wroteTo, 'run:write')];
  const say = mine ? { children: mine.word?.expected ? cw.land.change : w.say, onPress: () => onSay(mine.id), landing: 'run:say' } : null;
  const sayFirst = here.length === 0 && done.length === 0;
  const [to] = away;
  const write = to && asks ? { children: w.writeTo([to.owners[0]!.name]), waiting: away.some((c) => asks.waiting.includes(c.id)), onPress: () => onWrite(to.id), landing: 'run:write' } : null;
  return (
    <>
      <LeadFoot behind={behind} done={done}>
        {here.length > 0 && asks ? (
          <Go arrow waiting={here.some((c) => asks.waiting.includes(c.id))} landing="run:ask" onPress={() => asks.ask(here.map((c) => c.id), 'here')}>
            {w.askFor(askedOf(here))}
          </Go>
        ) : null}
        {say && sayFirst ? <Go arrow {...say} /> : null}
        {write ? here.length === 0 && !(say && sayFirst) ? <Go arrow {...write} /> : <Second {...write} /> : null}
        {say && !sayFirst ? <Second {...say} /> : null}
        {!say && sayFirst && !write ? (
          <Go arrow href={COMMITMENTS}>
            {w.open}
          </Go>
        ) : null}
        {children}
      </LeadFoot>
      {asks?.failed ? <NotSaved error={asks.failed.error} /> : null}
    </>
  );
}

/** What will be late, by the word of whoever has it: there is still time to do something about it. */
function Misses(props: RunViewProps) {
  const { w, pieces, onOpen } = props;
  const { locale } = useLook();
  const waits = waitWords(locale, pieces.today);
  const all = willMiss(pieces);
  if (all.length === 0) return null;
  return (
    <Tile size="full" name={w.missesOf(all.length)}>
      <Rows label={w.missesOf(all.length)}>
        {all.map((c) => (
          <DatedRow
            key={c.id}
            when={dueDay(c)}
            today={pieces.today}
            two={all.some((x) => x.otherDue)}
            name={c.name}
            note={
              <Facts
                of={[
                  whose(props, c),
                  c.expected ? waits.expected(c.expected) : c.lands && c.lands > c.due ? waits.earliest(c.lands) : null,
                  c.downstream > 0 ? waits.held(c.downstream) : null,
                ]}
              />
            }
            open={{ onPress: () => onOpen(c.id) }}
          />
        ))}
      </Rows>
    </Tile>
  );
}

/** Nothing is late, and nobody has said a word of what is due within the week. */
function Unheard(props: RunViewProps) {
  const { w, pieces, unheard, onOpen } = props;
  return (
    <Tile tone="lead" size="lead">
      <LeadLine words={w.nobodySaid(unheard.length)} />
      <View style={{ marginTop: 14 }}>
        <Rows label={w.unheard.said}>
          {unheard.slice(0, MOST).map((c) => (
            <DatedRow key={c.id} when={dueDay(c)} today={pieces.today} two={unheard.some((x) => x.otherDue)} name={c.name} note={whose(props, c) ?? w.nobody} open={{ onPress: () => onOpen(c.id) }} />
          ))}
        </Rows>
      </View>
      <LeadFoot>
        <Go arrow href="/run/not-heard">
          {w.unheard.go}
        </Go>
      </LeadFoot>
    </Tile>
  );
}

/** A project with no commitments: where they come from, and the way there. */
function NoneYet({ w, pieces }: RunViewProps) {
  const go = { href: '/plan/schedule', children: w.none.go };
  return (
    <Tile tone="lead" size="lead">
      <LeadLine words={w.none.body} />
      <LeadFoot>{pieces.manages ? <Go arrow {...go} /> : <Second {...go} />}</LeadFoot>
    </Tile>
  );
}

/** What was finished this week, and by whom. */
function Kept(props: RunViewProps & { of: readonly Piece[] }) {
  const { w, cw, of, onOpen } = props;
  const [listed, setListed] = useState(false);
  return (
    <Tile size="full" name={cw.keptAlone}>
      <Rows label={cw.keptAlone}>
        {of.slice(0, MOST).map((c) => (
          <Row
            key={c.id}
            face={<Face {...(c.owners[0] ? { initials: c.owners[0].initials, side: c.owners[0].side } : {})} size="small" />}
            name={c.name}
            plain
            note={<Facts of={[whose(props, c), interpolate(w.kept, { date: w.day(c.doneOn!) })]} />}
            open={{ onPress: () => onOpen(c.id) }}
          />
        ))}
      </Rows>
      {of.length > MOST ? (
        <TileActs>
          <Second onPress={() => setListed(true)}>{w.seeAllOf(of.length)}</Second>
        </TileActs>
      ) : null}
      <ListPanel open={listed} onClose={() => setListed(false)} title={cw.keptAlone} groups={[{ id: 'kept', title: undefined, items: of.map((c) => item(props, c)) }]} />
    </Tile>
  );
}

/** Every commitment as a stone in its month. The page of commitments is behind it. */
function ByMonth(props: RunViewProps) {
  const { w, cw, pieces, contract } = props;
  const { locale } = useLook();
  const [listed, setListed] = useState(false);
  const { stones, count, held } = byMonth(pieces);
  const states = [
    ...(['done', 'late', 'risk'] as const).filter((state) => count[state] > 0).map((state) => ({ state, words: w.keyOf(state === 'risk' && held ? 'held' : state, count[state]) })),
    ...(count.open + count.delivered > 0 ? [{ state: 'open' as const, words: w.openOf(count.open, count.delivered) }] : []),
  ];
  const groups = (['late', 'risk', 'delivered', 'open', 'done'] as const).map((state) => ({ id: state, title: state === 'risk' && held ? w.list.held : w.list[state], items: pieces.all.filter((c) => (c.delivered ? 'delivered' : c.state) === state).map((c) => item(props, c)) })).filter((group) => group.items.length > 0);
  const title = w.inMonths(pieces.all.length);
  return (
    <Tile size="full" name={title} open={{ href: COMMITMENTS, words: w.open }}>
      <View style={{ marginTop: 16 }}>
        <Months
          today={pieces.today}
          said={interpolate(w.months.said, { all: title, states: states.map((s) => s.words).join(locale === 'ar' ? '، ' : ', ') })}
          items={stones}
          contract={new Map([...contract].map(([month, days]) => [month, { words: w.daysIn(days), heard: cw.inContract.replace('{date}', '').trim() }]))}
        />
      </View>
      <StonesKey of={states} />
      <View style={{ marginTop: 10, alignItems: 'flex-start' }}>
        <Act small onPress={() => setListed(true)}>
          {partsWords(locale).asList}
        </Act>
      </View>
      <ListPanel open={listed} onClose={() => setListed(false)} title={title} groups={groups} />
    </Tile>
  );
}
