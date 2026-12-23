import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { headlines, interpolate, partsWords, type CommitmentPageWords, type RunWords } from '@almodeer/i18n';
import type { Asks, SayFor } from '../commitments/page/asks';
import type { Piece, Pieces } from '../commitments/page/view';
import { Countdown, Face, Lates, Months, type CountdownProps, type LatesProps, type PastDue } from '../drawings';
import { Act, Acts, Band, Brief, Col, Cols, DatedRow, Done, Facts, Go, Heading, LargeThing, ListPanel, NotSaved, Row, Rows, StonesKey, useLook, Words, type Day } from '../kit';
import { byMonth, nextDates, pastTheirDates, type RunLead } from './view';

export interface RunPage {
  key: string;
  name: string;
  /** The one line on it that matters. */
  line: string | null;
  href: string;
}

export interface RunViewProps {
  w: RunWords;
  cw: CommitmentPageWords;
  pieces: Pieces;
  lead: RunLead;
  /** Due within a week and nobody has said anything of them; for the managers. */
  unheard: readonly Piece[];
  asks: Asks | null;
  sayFor: SayFor;
  onSay: (id: string) => void;
  onOpen: (id: string) => void;
  calendar: CountdownProps['calendar'];
  /** The days the contract gives, by their month. */
  contract: ReadonlyMap<string, readonly { on: Day; or: Day | null }[]>;
  pages: readonly RunPage[];
  /** The end of the page's line: what moved since the reader last looked, or when it was read. */
  end: ReactNode;
  children?: ReactNode;
}

const COMMITMENTS = '/run/commitments';

/** Run's home: what is past its date and what would move it, every commitment by its month, and the pages of the space. */
export function RunView(props: RunViewProps) {
  const { w, pieces, lead, end, children } = props;
  const { locale, m, layout } = useLook();
  const wide = layout === 'desktop';
  const at = { locale, today: pieces.today };
  const says =
    lead.kind === 'late' || lead.kind === 'unheard' || lead.kind === 'kept'
      ? headlines.run[lead.kind](at, { n: lead.n })
      : lead.kind === 'first'
        ? headlines.run.first(at, { on: lead.piece.due })
        : headlines.run[lead.kind](at);
  const next = nextDates(pieces);
  return (
    <>
      <Brief
        name={m.nav.spaces.run}
        end={end}
        top={
          <>
            <LargeThing says={says} />
            <Lead {...props} next={next} />
          </>
        }
      >
        {pieces.all.length > 0 ? (
          <Band ground="quiet">
            <ByMonth {...props} />
          </Band>
        ) : null}
        {props.pages.length > 0 || next.length > 0 ? (
          <Band>
            <Cols>
              {props.pages.length > 0 ? (
                <Col of={next.length > 0 ? 7 : 12}>
                  <Heading>{interpolate(w.pages, { space: m.nav.spaces.run })}</Heading>
                  <Rows label={interpolate(w.pages, { space: m.nav.spaces.run })}>
                    {props.pages.map((page) => (
                      <Row key={page.key} name={<Words weight="500">{page.name}</Words>} note={page.line} open={{ href: page.href }} caret />
                    ))}
                  </Rows>
                </Col>
              ) : null}
              {next.length > 0 ? (
                <Col of={props.pages.length > 0 ? 5 : 12}>
                  <View style={{ paddingStart: wide && props.pages.length > 0 ? 36 : 0 }}>
                    <Heading>{w.next}</Heading>
                    <Dates {...props} of={next} />
                  </View>
                </Col>
              ) : null}
            </Cols>
          </Band>
        ) : null}
      </Brief>
      {children}
    </>
  );
}

const whose = ({ w, cw, pieces }: Pick<RunViewProps, 'w' | 'cw' | 'pieces'>, c: Piece) => (c.owners.length === 0 ? null : c.owners.length === 1 && c.owners[0]!.id === pieces.me ? w.you : cw.names(c.owners.map((p) => p.name)));

function Dates({ of, state, ...props }: RunViewProps & { of: readonly Piece[]; /** What stands at the end of each. */ state?: ReactNode }) {
  const { w, pieces, onOpen } = props;
  return (
    <Rows label={w.next}>
      {of.map((c) => (
        <DatedRow key={c.id} when={{ on: c.due, or: c.otherDue }} today={pieces.today} two={of.some((x) => x.otherDue)} name={c.name} note={whose(props, c) ?? w.nobody} end={state} open={{ onPress: () => onOpen(c.id) }} />
      ))}
    </Rows>
  );
}

/** What the large thing rests on, and what can be done about it. */
function Lead(props: RunViewProps & { next: readonly Piece[] }) {
  const { w, cw, pieces, lead, unheard, calendar, onOpen, next } = props;
  const { layout } = useLook();
  const phone = layout === 'phone';
  if (lead.kind === 'late') return <Late {...props} />;
  const open = <Act href={COMMITMENTS}>{w.open}</Act>;
  const apart = { marginTop: phone ? 20 : 28 };
  if (lead.kind === 'none')
    return (
      <View style={apart}>
        <Words tone="mute" balance>
          {w.none.body}
        </Words>
        <View style={{ marginTop: 20 }}>{pieces.manages ? <Go href="/plan/schedule" wide={phone}>{w.none.go}</Go> : <Act href="/plan/schedule">{w.none.go}</Act>}</View>
      </View>
    );
  if (lead.kind === 'unheard')
    return (
      <View style={apart}>
        <Dates {...props} of={unheard} state={<Words as="note" tone="mute">{w.unheard.said}</Words>} />
        <Ways main={<Go href="/run/not-heard" wide={phone}>{w.unheard.go}</Go>}>{open}</Ways>
      </View>
    );
  if (lead.kind === 'kept')
    return (
      <View style={apart}>
        <Rows label={cw.keptAlone}>
          {lead.pieces.map((c) => (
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
        <Ways>{open}</Ways>
      </View>
    );
  const soonest = lead.kind === 'first' ? lead.piece : next[0];
  return (
    <View style={{ marginTop: phone ? 28 : 40 }}>
      {soonest ? <Countdown today={pieces.today} until={soonest.due} calendar={calendar} notes={[{ on: soonest.due, words: soonest.name }]} /> : null}
      <Ways>{open}</Ways>
    </View>
  );
}

/** The one thing to do, and what stands beside it; on a phone under each other. */
function Ways({ main, children }: { main?: ReactNode; children: ReactNode }) {
  const { layout } = useLook();
  if (layout !== 'phone')
    return (
      <View style={{ marginTop: 24 }}>
        <Acts>
          {main}
          {children}
        </Acts>
      </View>
    );
  return (
    <View style={{ marginTop: 20, gap: 6 }}>
      {main}
      <Acts>{children}</Acts>
    </View>
  );
}

function Late(props: RunViewProps) {
  const { w, cw, pieces, asks, onOpen, lead } = props;
  const { layout } = useLook();
  const [listed, setListed] = useState(false);
  const phone = layout === 'phone';
  const { first, behind } = pastTheirDates(pieces);
  const facts = (c: Piece) => [whose(props, c), interpolate(w.due, { date: cw.due(c.due, c.otherDue) }), !phone && c.percent > 0 ? cw.percentDone(c.percent) : null].filter((fact) => fact !== null);
  const moves = (c: Piece): PastDue['moves'] => {
    if (c.group !== 'own' && first.length === 2 && c.waitsFor.length > 1 && first.every((root) => c.before.includes(root.id))) return { words: w.forBoth, mine: false };
    if (c.group !== 'own') return c.waitsFor.length > 0 ? { words: interpolate(cw.waitsOnAlone, { what: cw.awaited(c.waitsFor.slice(0, 1)) }), mine: false } : null;
    const asked = asks?.askedOn.get(c.id);
    if (asked) return { words: cw.askedOn(asked), mine: true };
    if (c.owners.length === 0) return { words: w.nobody, mine: true };
    if (c.word?.expected && c.word.expected >= pieces.today) return { words: interpolate(w.expected, { date: w.day(c.word.expected) }), mine: false };
    if (pieces.manages || c.owners.some((p) => p.id === pieces.me)) return { words: w.noDate, mine: true };
    return c.downstream > 0 ? { words: cw.behindIt(c.downstream), mine: false } : null;
  };
  const row = (c: Piece): PastDue => ({ id: c.id, name: c.name, who: c.owners[0] ?? null, facts: facts(c), due: c.due, moves: moves(c), open: { onPress: () => onOpen(c.id) } });
  const label = lead.kind === 'late' ? w.keyOf('late', lead.n) : '';
  const lates = (rows: LatesProps['rows']) => <Lates today={pieces.today} label={label} rows={rows} onList={() => setListed(true)} />;
  const heading = behind.length === 0 ? null : first.length === 0 ? w.also : w.behindThem(behind.length, first.length);
  const list = (
    <ListPanel
      open={listed}
      onClose={() => setListed(false)}
      title={w.list.late}
      groups={[
        { id: 'first', title: undefined, items: first },
        { id: 'behind', title: heading ?? undefined, items: behind },
      ]
        .filter((group) => group.items.length > 0)
        .map(({ items, ...group }) => ({ ...group, counted: true, items: items.map((c) => item(props, c)) }))}
    />
  );
  if (phone)
    return (
      <View style={{ marginTop: 28 }}>
        {first.length > 0 ? lates(first.map(row)) : null}
        <Asking {...props} first={first} />
        {behind.length > 0 ? (
          <View style={{ marginTop: 32 }}>
            <Words as="name" heading={2} style={{ marginBottom: 16 }}>
              {heading}
            </Words>
            {lates(behind.map(row))}
          </View>
        ) : null}
        {list}
      </View>
    );
  return (
    <View style={{ marginTop: 28 }}>
      {lates([...first.map(row), ...(heading ? [{ head: 'behind', words: heading }, ...behind.map(row)] : [])])}
      <Asking {...props} first={first} />
      {list}
    </View>
  );
}

const item = (props: RunViewProps, c: Piece) => ({
  id: c.id,
  name: c.name,
  note: whose(props, c) ?? props.w.nobody,
  end: c.doneOn ? props.w.day(c.doneOn) : c.delivered ? props.w.day(c.delivered.on) : c.owesNoDay ? undefined : props.cw.due(c.due, c.otherDue),
  state: c.state,
  open: { onPress: () => props.onOpen(c.id) },
});

/**
 * One question to whoever holds the rest up. Those the app can reach read it at once, so what was asked has no way back
 * and stands in the button's place; the rest are asked in person, and that is kept too. Someone whose own work is late
 * says when it will land.
 */
function Asking({ w, cw, pieces, asks, sayFor, onSay, first }: RunViewProps & { first: readonly Piece[] }) {
  const { layout } = useLook();
  const phone = layout === 'phone';
  const isMine = (c: Piece) => c.owners.some((p) => p.id === pieces.me);
  const firsts = (list: readonly Piece[]) => [...new Set(list.flatMap((c) => c.owners.slice(0, 1).map((p) => cw.first(p.name))))];
  const others = first.filter((c) => !isMine(c) && c.owners.length > 0 && !(c.word?.expected && c.word.expected >= pieces.today));
  const reached = (c: Piece) => c.owners.some((p) => p.ours && p.account);
  const left = asks ? others.filter((c) => !asks.askedOn.has(c.id)) : [];
  const canAsk = left.filter(reached);
  const inPerson = left.filter((c) => !reached(c));
  const askedToday = asks ? others.filter((c) => asks.askedOn.get(c.id) === pieces.today) : [];
  const mine = first.find((c) => isMine(c) && sayFor(c) !== null);
  const waiting = (asks?.waiting.length ?? 0) > 0;
  const say = mine ? { words: mine.word?.expected ? cw.land.change : w.say, onPress: () => onSay(mine.id) } : null;
  const ask = canAsk.length > 0 && asks ? (
    <Go wide={phone} waiting={waiting} landing="run:ask" onPress={() => asks.ask(canAsk.map((c) => c.id), false)}>
      {w.askFor(firsts(canAsk))}
    </Go>
  ) : askedToday.length > 0 ? (
    <Done words={w.askedFor(firsts(askedToday))} landing="run:ask" />
  ) : null;
  return (
    <View>
      <Ways
        main={
          ask ??
          (say ? (
            <Go wide={phone} onPress={say.onPress} landing="run:say">
              {say.words}
            </Go>
          ) : null)
        }
      >
        {ask && say ? (
          <Act onPress={say.onPress} landing="run:say">
            {say.words}
          </Act>
        ) : null}
        <Act href={COMMITMENTS}>{w.open}</Act>
      </Ways>
      {inPerson.length > 0 && canAsk.length === 0 ? (
        <View style={{ marginTop: 10 }}>
          <Acts>
            <Words as="note" tone="mute" style={{ flexShrink: 1 }}>
              {w.unreachable(firsts(inPerson))}
            </Words>
            <Act small waiting={waiting} landing="run:person" onPress={() => asks!.ask(inPerson.map((c) => c.id), true)}>
              {w.ask.did}
            </Act>
          </Acts>
        </View>
      ) : null}
      {asks?.failed ? <NotSaved error={asks.failed.error} /> : null}
    </View>
  );
}

function ByMonth(props: RunViewProps) {
  const { w, cw, pieces, contract } = props;
  const { locale } = useLook();
  const [listed, setListed] = useState(false);
  const { stones, count, held } = byMonth(pieces);
  const states = [
    ...(['done', 'late', 'risk'] as const).filter((state) => count[state] > 0).map((state) => ({ state, words: w.keyOf(state === 'risk' && held ? 'held' : state, count[state]) })),
    ...(count.open + count.delivered > 0 ? [{ state: 'open' as const, words: w.openOf(count.open, count.delivered) }] : []),
  ];
  const { roots, behind } = pieces.holding;
  const lateBehind = behind.filter((c) => c.state === 'late').length;
  const groups = (['late', 'risk', 'delivered', 'open', 'done'] as const).map((state) => ({ id: state, title: state === 'risk' && held ? w.list.held : w.list[state], items: pieces.all.filter((c) => (c.delivered ? 'delivered' : c.state) === state).map((c) => item(props, c)) })).filter((group) => group.items.length > 0);
  const title = w.inMonths(pieces.all.length);
  return (
    <View>
      <Heading end={<Act onPress={() => setListed(true)}>{partsWords(locale).asList}</Act>}>{title}</Heading>
      <View style={{ marginTop: 20 }}>
        <Months
          today={pieces.today}
          said={interpolate(w.months.said, { all: title, states: states.map((s) => s.words).join(', ') })}
          items={stones}
          contract={new Map([...contract].map(([month, days]) => [month, { words: w.daysIn(days), heard: cw.inContract.replace('{date}', '').trim() }]))}
        />
      </View>
      <StonesKey of={states} />
      {roots.length > 0 && behind.length > 0 ? (
        <Words as="note" tone="mute" style={{ marginTop: 10, maxWidth: 720 }}>
          {w.waitsOn(roots.map((c) => c.name), lateBehind, behind.length - lateBehind)}
        </Words>
      ) : null}
      <ListPanel open={listed} onClose={() => setListed(false)} title={title} groups={groups} />
    </View>
  );
}

