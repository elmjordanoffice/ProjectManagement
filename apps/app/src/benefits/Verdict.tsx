import { View } from 'react-native';
import type { BenefitVerdictKey } from '@almodeer/domain';
import { benefitAmount, benefitPageWords, benefitWhen, interpolate, isolate, isolateName, slipDay, type SlipReader } from '@almodeer/i18n';
import type { ReactNode } from 'react';
import { Act, Acts, Done, Lines, Row, Rows, Tile, Words } from '../kit';
import { verdictsOf, type VerdictRow } from './compose';
import type { BenefitSeen } from './contract';

interface VerdictProps {
  seen: BenefitSeen;
  at: SlipReader;
  /** The one the page offers as its next step, so it isn't offered here again. */
  main: BenefitVerdictKey | null;
  onJudge: (verdict: BenefitVerdictKey) => void;
  /** A verdict given today is taken back in one press. */
  onUndo: () => void;
  /** Why it couldn't be. */
  children: ReactNode;
}

/** What somebody said of the benefit in the end, or can say: that it was realised, that it wasn't, or that nobody measures it any more. */
export function Verdict({ seen: { today, benefit, offered, history }, at, main, onJudge, onUndo, children }: VerdictProps) {
  const { locale } = at;
  const w = benefitPageWords(locale).verdict;
  const [last, ...earlier] = verdictsOf(history);
  const now = benefit.verdict ? last : undefined;
  const undone = now?.on === today && offered.includes('measuring');
  const ways = offered.filter((verdict) => verdict !== main && !(undone && verdict === 'measuring'));
  const before = now ? earlier : [last, ...earlier].filter((one) => one !== undefined);
  return (
    <Tile name={w.title}>
      <View style={{ marginTop: 6, gap: 12 }}>
        {now ? (
          <View style={{ gap: 4 }}>
            {undone ? <Done words={w.marked[now.verdict]} undo={onUndo} landing={VERDICT} /> : <Words weight="600">{w.marked[now.verdict]}</Words>}
            <Lines of={factsOf(at, now, benefit)} />
          </View>
        ) : (
          <Words as="note" tone="mute">
            {offered.includes('realised') ? w.ready : w.none}
          </Words>
        )}
        {ways.length ? (
          <Acts>
            {ways.map((verdict) => (
              <Act key={verdict} small onPress={() => onJudge(verdict)}>
                {w[verdict]}
              </Act>
            ))}
          </Acts>
        ) : null}
        {before.length ? (
          <Rows label={w.title}>
            {before.map((one) => (
              <Row key={one.id} plain name={<>{w.marked[one.verdict]}</>} note={<Lines of={factsOf(at, one, benefit)} />} />
            ))}
          </Rows>
        ) : null}
        {children}
      </View>
    </Tile>
  );
}

/** Where the keyboard is put once a verdict is given. */
export const VERDICT = 'benefit-verdict';

/** When and by whom, why, and the figures that were kept with it. */
function factsOf(at: SlipReader, { on, by, reason, verdict, facts }: VerdictRow, { measure }: BenefitSeen['benefit']): (string | null)[] {
  const { locale } = at;
  const w = benefitPageWords(locale).verdict;
  const day = slipDay(at, on);
  const kept = facts.for && facts.value ? interpolate(w.kept, { period: benefitWhen(at, measure.every, facts.for), value: benefitAmount(locale, facts.value, measure) }) : w.keptNone;
  return [by ? interpolate(w.by, { date: day, name: isolateName(locale, by) }) : day, reason ? isolate(reason) : null, verdict === 'measuring' ? null : kept];
}
