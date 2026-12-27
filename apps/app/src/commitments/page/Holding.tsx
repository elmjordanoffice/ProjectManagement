import { canBeAsked } from '@almodeer/domain';
import { interpolate, type CommitmentPageWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { View } from 'react-native';
import { Face } from '../../drawings';
import { Act, Acts, Ground, Row, Rows, Target, useLook, Words } from '../../kit';
import { web } from '../../ui/web';
import { AskForDate, type Asks, type SayFor } from './asks';
import { Say } from './Say';
import { comma, counted, standing, type Piece, type Pieces } from './view';
import { WaitBars, type WaitBarsProps } from './WaitBars';
import { Basis } from './Waits';

interface HoldingProps extends Pick<WaitBarsProps, 'contract' | 'links'> {
  w: CommitmentPageWords;
  pieces: Pieces;
  asks: Asks | null;
  sayFor: SayFor;
  onSay: (id: string) => void;
  onOpen: (id: string) => void;
  onLate: () => void;
}

/** What holds others up: the late pieces everything hangs from, and what waits behind them on its days. */
export function Holding({ w, pieces, contract, links, asks, sayFor, onSay, onOpen, onLate }: HoldingProps) {
  const { layout } = useLook();
  const phone = layout === 'phone';
  const { roots, behind } = pieces.holding;
  const open = pieces.all.filter((c) => c.state !== 'done');
  const late = open.filter((c) => c.state === 'late');
  if (roots.length === 0) {
    // What was delivered waits for its party: it is not something still to land.
    const next = open.filter((c) => !c.delivered).sort((a, b) => (a.lands ?? a.due).localeCompare(b.lands ?? b.due) || a.row - b.row);
    const first = next[0];
    return (
      <>
        <View style={{ paddingTop: 22, paddingBottom: 6 }}>
          <Words as="title" heading={2}>
            {w.calm.title}
          </Words>
          {first ? (
            <Words tone="mute" style={{ marginTop: 4 }}>
              {[w.calmly(next.length, late.length), interpolate(w.calm.next, { name: w.name(first.name), date: w.day(first.lands ?? first.due) })].join(' ')}
            </Words>
          ) : null}
          {late.length ? (
            <Acts>
              <Act small onPress={onLate}>
                {w.groups.own}
              </Act>
            </Acts>
          ) : null}
        </View>
        {next.length ? <Behind w={w} title={w.calm.then} rows={next.slice(0, 13).sort((a, b) => a.row - b.row)} today={pieces.today} contract={contract} links={links} onOpen={onOpen} /> : null}
      </>
    );
  }
  const alone = late.filter((c) => c.group === 'own' && c.after.length === 0);
  return (
    <>
      <View style={{ flexDirection: phone ? 'column' : 'row', flexWrap: 'wrap', gap: phone ? 12 : 20, paddingTop: 12 }}>
        {roots.map((c) => (
          <Holder key={c.id} w={w} c={c} pieces={pieces} asks={asks} sayFor={sayFor} onSay={onSay} onOpen={onOpen} wide={phone || roots.length === 1} />
        ))}
      </View>
      {alone.length ? (
        <View style={{ marginTop: 8 }}>
          <Act small onPress={onLate}>
            {w.alsoLate(alone.length)}
          </Act>
        </View>
      ) : null}
      <Behind w={w} title={w.behindThem(roots.length)} before={roots} rows={behind} today={pieces.today} contract={contract} links={links} onOpen={onOpen} />
      <Basis w={w} />
    </>
  );
}

function Behind({ title, before = [], ...bars }: Omit<WaitBarsProps, 'label'> & { title: string; /** What they wait on, which the drawing begins with. A list has it over itself. */ before?: readonly Piece[] }) {
  const { layout } = useLook();
  const { w, rows, onOpen } = bars;
  if (rows.length === 0) return null;
  const phone = layout === 'phone';
  const list = (
    <Rows label={title}>
      {rows.map((c) => (
        <PieceRow key={c.id} w={w} c={c} onOpen={onOpen} />
      ))}
    </Rows>
  );
  return (
    <>
      <Words as={phone ? 'name' : 'body'} weight="600" heading={2} style={{ marginTop: phone ? 30 : 28, marginBottom: 4 }}>
        {title}
      </Words>
      {phone ? list : <WaitBars label={title} {...bars} rows={[...before, ...rows]} list={list} />}
    </>
  );
}

/** One piece in a list: its face, its name and how it stands. */
export function PieceRow({ w, c, onOpen }: { w: CommitmentPageWords; c: Piece; onOpen: (id: string) => void }) {
  const p = c.owners[0];
  return <Row face={<Face size="small" side={p?.side ?? 'none'} {...(p ? { initials: p.initials } : null)} />} name={c.name} plain note={<Say of={standing(w, c, { brief: true })} />} open={{ onPress: () => onOpen(c.id) }} landing={`row:${c.id}`} />;
}

/** A late piece that others wait behind: who has it, how much is done, what they last said, and what can be done about it. */
function Holder({ w, c, pieces, asks, sayFor, onSay, onOpen, wide }: Pick<HoldingProps, 'w' | 'pieces' | 'asks' | 'sayFor' | 'onSay' | 'onOpen'> & { c: Piece; wide: boolean }) {
  const { c: colours, lift } = useLook();
  const { word } = c;
  const mine = c.owners.some((p) => p.id === pieces.me);
  return (
    <Ground of="raised" style={{ flexGrow: 1, flexShrink: 1, flexBasis: wide ? 'auto' : '45%', borderRadius: corners.card, paddingTop: 14, paddingHorizontal: 16, paddingBottom: 12, boxShadow: lift }}>
      <View role="group" aria-label={c.name} style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          {c.owners.length === 0 ? <Face size="small" side="none" /> : c.owners.slice(0, 2).map((p) => <Face key={p.id} size="small" initials={p.initials} side={p.side} />)}
          <Words weight="600" style={{ flexShrink: 1 }}>
            {c.owners.length ? w.names(c.owners.map((p) => p.name)) : w.nobody}
          </Words>
          <Words as="note" style={{ marginStart: 'auto' }}>
            <Say of={standing(w, c)} />
          </Words>
        </View>
        <Target to={{ onPress: () => onOpen(c.id) }} style={{ minHeight: 44, justifyContent: 'center', marginTop: 4 }}>
          {({ hovered }) => (
            <Words weight="500" record heading={3} style={hovered ? web({ textDecorationLine: 'underline', textUnderlineOffset: '5px' }) : undefined}>
              {c.name}
            </Words>
          )}
        </Target>
        <Share of={c.percent} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginTop: 8 }}>
          <Words as="note">{w.percentDone(c.percent)}</Words>
          <Words as="note">
            <Say of={counted(w.behindIt(c.downstream))} />
          </Words>
        </View>
        {word ? (
          <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderColor: colours.hair, gap: 2 }}>
            {word.note ? (
              <Words as="note" record="whole" balance={false}>
                {w.quoted(word.note)}
              </Words>
            ) : null}
            <Words as="note" tone="mute">
              {`${w.list.word}: ${w.word(word.confidence, word.on)}`}
              {word.toldTo ? `${comma(w)}${interpolate(w.toldBy, { name: w.name(word.toldTo) })}` : ''}
            </Words>
            {word.expected ? (
              <Words as="note" weight="600">
                {interpolate(w.expects, { date: w.longDay(word.expected) })}
              </Words>
            ) : null}
          </View>
        ) : null}
        <View style={{ marginTop: 'auto', paddingTop: 10 }}>
          <Acts>
            <AskForDate w={w} piece={c} asks={asks} sayFor={sayFor} me={pieces.me} onSay={onSay} onOpen={onOpen} as="act" place="card" />
            {!mine && sayFor(c) && c.owners.some(canBeAsked) ? (
              <Act small onPress={() => onSay(c.id)} landing={`say:${c.id}`}>
                {word?.expected ? w.land.change : w.say}
              </Act>
            ) : null}
          </Acts>
        </View>
      </View>
    </Ground>
  );
}

/** How much of a piece is done, solid in an outline. The words under it say it. */
function Share({ of }: { of: number }) {
  const { c } = useLook();
  return (
    <View aria-hidden style={{ height: 10, marginTop: 6 }}>
      <View style={{ height: 10, borderRadius: 5, borderWidth: 1.5, borderColor: c.planned }} />
      {of ? <View style={{ position: 'absolute', top: 0, bottom: 0, start: 0, width: `${of}%`, minWidth: 10, backgroundColor: c.ink, borderRadius: 5 }} /> : null}
    </View>
  );
}
