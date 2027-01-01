import { View } from 'react-native';
import { isoOfDay, type SlipLabel, type SlipOf, type SlipPiece } from '@almodeer/charts';
import { axisMonth, interpolate, landedLateness, slipBasis, slipDated, slipDay, slipDue, slipLanded, slipLive, slipMore, slipNoDay, slipRoom, slipText, slipTwice, slipWords, type SlipBasis, type SlipBit } from '@almodeer/i18n';
import { useLook } from '../../kit/look';
import { Act } from '../../kit/parts/Buttons';
import { Words } from '../../kit/Words';
import type { Label } from '../Drawing';
import { Fades } from './bend';
import { landingOf, type SlipHand } from './facts';
import { Bits, Said } from './said';

const quiet = (words: string): SlipBit => ({ words });

/** Why go-live has no day at the pace so far. */
const noDay = ({ at, goLive, plans, shown }: SlipHand): string => slipNoDay(at.locale, landingOf(plans[shown]!.lands, goLive));

/** A day of go-live with all it rests on, as the drawing's ends and its short form say it. */
function dayOf({ at, goLive }: SlipHand, on: string, of: readonly SlipOf[], brief: boolean): SlipBit[] {
  if (of.includes('live')) {
    const lateness = landedLateness(at.locale, on, goLive.due);
    return [...slipLive(at, on, brief), { words: ` ${lateness}`, ...(on > goLive.due.on ? { late: true } : {}) }];
  }
  const basis = of as readonly SlipBasis[];
  if (slipTwice(goLive.due) && basis.includes('due')) return [{ words: slipDue(at, goLive.due, brief), strong: true }, quiet(` ${slipBasis(at.locale, basis, brief)}`)];
  return slipDated(at, on, basis, { brief, late: on > goLive.due.on });
}

/** The lines under a name where the line stands up: where it lands and how that stands to its date, then its date. */
function rowLines(hand: SlipHand, i: number, lands: readonly [number | null, number | null]): SlipBit[][] {
  const { at, open, goLive } = hand;
  const { locale, today } = at;
  const w = slipWords(locale);
  const one = open[i]!;
  const [plan, pace] = lands.map((on) => (on === null ? null : isoOfDay(on)));
  const due = quiet(interpolate(w.due, { date: slipDue(at, one.due, true) }));
  const contract: SlipBit[] = [{ words: slipDue(at, one.due, true), strong: true }, quiet(` ${w.basis.due}`)];
  if (one.metOn) return [dayOf(hand, one.metOn, ['live'], true), [due]];
  if (one !== goLive) {
    // A date that was missed stands over Today with its own words, so its row doesn't say it again.
    const missed = one.due.on < today;
    if (pace) return [slipLanded(at, pace, one.due), ...(missed ? [] : [[due]])];
    return [...(plan ? [slipDated(at, plan, ['plan'], { brief: true })] : []), ...(missed ? [] : [contract])];
  }
  const twice = slipTwice(one.due);
  const planOf: SlipBasis[] = [...(plan === one.due.on && !twice ? (['due'] as const) : []), 'plan', ...(plan === pace ? (['pace'] as const) : [])];
  const paceOf: SlipBasis[] = [...(pace === one.due.on && !twice ? (['due'] as const) : []), 'pace'];
  const alone = twice || (plan !== one.due.on && pace !== one.due.on);
  return [
    ...(pace && pace !== plan ? [paceOf.length === 1 ? slipLanded(at, pace, one.due, true) : dayOf(hand, pace, paceOf, true)] : []),
    ...(plan ? [dayOf(hand, plan, planOf, true)] : []),
    ...(alone ? [plan || pace ? [due] : contract] : []),
    ...(pace ? [] : [[quiet(noDay(hand))]]),
  ];
}

/** What the drawing of dates says at each of its places, in the reader's words. */
export function SlipWords({ piece, of: hand, onList }: { piece: SlipPiece; of: SlipHand; /** What the line that counts the rest opens. Only the standing line has it. */ onList?: () => void }) {
  const { rtl } = useLook();
  const { at, open, met, apart, goLive } = hand;
  const { locale } = at;
  const w = slipWords(locale);
  switch (piece.is) {
    case 'more': {
      if (!onList) return null;
      const more = slipMore(locale, piece.left);
      return (
        <Act small said={more.said} onPress={onList}>
          {more.words}
        </Act>
      );
    }
    case 'month':
      return (
        <Words as="small" tone="mute" piece>
          {axisMonth(locale, isoOfDay(piece.on), piece.year)}
        </Words>
      );
    case 'today':
      return (
        <Words as="small" weight="600" tone="today" piece>
          {w.today}
        </Words>
      );
    case 'flag':
    case 'met': {
      const one = piece.is === 'flag' ? open[piece.i]! : met[piece.i]!;
      const date = piece.is === 'flag' ? slipDue(at, one.due) : slipDay(at, one.metOn!, true);
      return (
        <Said words={`${one.name}${w.of}${piece.is === 'flag' ? interpolate(w.due, { date }) : date}`}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: rtl ? 8 : 5 }}>
            <Words as="note" weight="600" piece style={{ flexShrink: 0 }}>
              {date}
            </Words>
            <Words as="note" tone="mute" record={1} style={{ flexShrink: 1 }}>
              {one.name}
            </Words>
          </View>
        </Said>
      );
    }
    case 'missed': {
      const { name, due } = open[piece.i]!;
      const bits: SlipBit[] = [{ words: slipDue(at, due, true), strong: true }, quiet(` ${w.basis.due}`)];
      return (
        <Said words={`${name}${w.of}${slipText(bits)}`}>
          <Bits of={bits} />
        </Said>
      );
    }
    case 'landed': {
      const { name, due } = open[piece.i]!;
      const on = isoOfDay(piece.on);
      const [date, late] = slipLanded(at, on, due);
      const said = `${name}${w.of}${slipDay(at, on)}${w.comma}${landedLateness(locale, on, due)}`;
      if (piece.part === 'late') return <Bits of={[{ ...late!, words: late!.words.trim() }]} />;
      return (
        <Said words={said}>
          <Bits of={piece.part === 'date' ? [date!] : [date!, late!]} />
        </Said>
      );
    }
    case 'end': {
      const bits = dayOf(hand, isoOfDay(piece.on), piece.of, false);
      const lead = bits.findIndex((bit) => bit.strong);
      const [before, day, after] = [bits.slice(0, lead), bits[lead]!, bits.slice(lead + 1)];
      const beside = (of: readonly SlipBit[]) =>
        of.map(({ words, late }, i) => (
          <Words key={i} as="note" weight="400" tone={late ? 'lateInk' : 'mute'}>
            {words}
          </Words>
        ));
      return (
        <View>
          <Words as="name" tone={day.late ? 'lateInk' : 'ink'}>
            {beside(before)}
            {day.words}
            {piece.block ? null : beside(after)}
          </Words>
          {piece.block ? <Bits as="note" balance of={after.map((bit) => ({ ...bit, words: bit.words.trim() }))} /> : null}
          {piece.early ? <Words as="note">{noDay(hand)}</Words> : null}
        </View>
      );
    }
    case 'brief':
      return <Bits balance of={dayOf(hand, isoOfDay(piece.on), piece.of, true)} />;
    case 'old':
      return (
        <Said words={`${goLive.name}${w.of}${slipDay(at, isoOfDay(piece.on))} ${w.asItIs}`}>
          <Words as="note" weight="600" tone="mute" piece>
            {slipDay(at, isoOfDay(piece.on))}
          </Words>
          <Words as="note" tone="mute" piece>
            {w.asItIs}
          </Words>
        </Said>
      );
    case 'apart': {
      const { name, due } = apart[piece.i]!;
      const lands = piece.on === null ? null : [...slipLanded(at, isoOfDay(piece.on), due), ...(piece.rests ? [{ words: `${w.comma}${slipBasis(locale, [piece.rests])}` }] : [])];
      const given = interpolate(w.due, { date: slipDue(at, due, true) });
      const room = piece.before === null ? null : slipRoom(locale, piece.before);
      const rest = piece.stands ? [given, ...(room ? [room] : [])] : [[given, ...(room ? [room] : [])].map((words) => words.replaceAll(' ', '\u00A0')).join(' · ')];
      // In a row of its own the name keeps its place; in a lane the words follow the mark, so they go out and come in as one.
      const lines = [...(lands ? [lands] : []), ...rest.map((words) => [quiet(words)])].map((bits, i) => <Bits key={i} of={bits} balance />);
      return (
        <View>
          <Words as={piece.stands ? 'note' : 'small'} weight="600" record tight={piece.stands}>
            {name}
          </Words>
          {piece.stands ? <Fades>{lines}</Fades> : lines}
        </View>
      );
    }
    case 'row':
      return (
        <View>
          <Words as="note" weight="600" record tight>
            {open[piece.i]!.name}
          </Words>
          <Fades>
            {rowLines(hand, piece.i, piece.lands).map((bits, i) => (
              <Bits key={i} of={bits} balance />
            ))}
          </Fades>
        </View>
      );
  }
}

/** The names on their flags, which stand over every line, the months under the drawing, and the words of the standing line, whose names have a column of their own beside it. */
const CLEAR: ReadonlySet<SlipPiece['is']> = new Set(['flag', 'month', 'today', 'met', 'missed', 'row', 'more']);

/** A layout's label with its words. */
export const labelled = (hand: SlipHand, { piece, ...label }: SlipLabel, onList?: () => void): Label => ({
  ...label,
  // Go-live's own days and Today are in the sentence a screen reader hears for the drawing, and a count is in its date's.
  silent: label.silent ?? (piece.is === 'end' || piece.is === 'brief' || piece.is === 'today' || (piece.is === 'landed' && piece.part === 'late')),
  // Nothing is drawn under these, and on a tile with a light of its own a patch of ground would show.
  bare: CLEAR.has(piece.is),
  words: <SlipWords piece={piece} of={hand} onList={onList} />,
});
