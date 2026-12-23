import { View } from 'react-native';
import { layRating, type RatingPlace } from '@almodeer/charts';
import { impactWord, likelihoodWord, ratingNeedsAttention } from '@almodeer/domain';
import { useLook } from '../../kit/look';
import { Stepper } from '../../kit/parts/Choosing';
import { useTell } from '../../kit/parts/tell';
import { Target } from '../../kit/Target';
import { Words } from '../../kit/Words';
import { Drawing } from '../Drawing';
import { Stone } from '../marks';
import { Shapes } from '../Shapes';
import type { Grade, Rating, RatingSquareProps } from './contract';
import { useChainWords } from './shared';

const needs = ({ likelihood, impact }: RatingPlace) => ratingNeedsAttention(likelihood as Grade, impact as Grade);

/**
 * Likelihood and impact: five by five places, and two steppers that say the words and do the same. A pointer or a
 * finger may press a place; the keyboard and a screen reader have the steppers, and hear the square as one sentence.
 */
export function RatingSquare({ value, onChange }: RatingSquareProps) {
  const { m } = useLook();
  const say = useChainWords('');
  const tell = useTell();
  const words = { likelihood: (n: Grade) => m.registerPages.likelihood[likelihoodWord(n)], impact: (n: Grade) => m.registerPages.impact[impactWord(n)] };
  const said = (of: Rating) => say.rating.said(words.likelihood(of.likelihood), words.impact(of.impact), needs(of));
  const laid = layRating(value, needs);
  const attention = needs(value);

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 32 }}>
      <View style={{ width: laid.side }}>
        <Words as="small" tone="mute" hidden style={{ marginBottom: 6 }}>
          {say.rating.likelihood}
        </Words>
        <Drawing
          said={said(value)}
          draw={() => ({
            height: laid.side,
            over: <Shapes of={laid.shapes} />,
            labels: [],
            press: onChange
              ? laid.places.map(({ likelihood, impact, s, y }) => (
                  <Target
                    key={`${likelihood}.${impact}`}
                    to={{
                      onPress: () => {
                        const next = { likelihood: likelihood as Grade, impact: impact as Grade };
                        onChange(next);
                        tell(said(next));
                      },
                    }}
                    tabIndex={-1}
                    accessible={false}
                    aria-hidden
                    importantForAccessibility="no"
                    style={{ position: 'absolute', start: s, top: y, width: 44, height: 44 }}
                  />
                ))
              : null,
          })}
        />
        <Words as="small" tone="mute" hidden align="end" style={{ marginTop: 6 }}>
          {say.rating.impact}
        </Words>
      </View>
      <View style={{ gap: 8 }}>
        {(['likelihood', 'impact'] as const).map((of) => (
          <Stepper key={of} label={say.rating[of]} value={value[of]} from={1} to={5} sayOf={(n) => words[of](n as Grade)} heard={(n) => said({ ...value, [of]: n as Grade })} onChange={onChange && ((n) => onChange({ ...value, [of]: n as Grade }))} />
        ))}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
          <Stone state={attention ? 'risk' : 'open'} />
          <Words as="note" weight={attention ? '600' : '400'} tone={attention ? 'ink' : 'mute'}>
            {attention ? m.registerPages.needsAttention : say.rating.below}
          </Words>
        </View>
      </View>
    </View>
  );
}
