import { View } from 'react-native';
import { layRating, type RatingPlace } from '@almodeer/charts';
import { impactWord, likelihoodWord, ratingNeedsAttention } from '@almodeer/domain';
import { useLook } from '../../kit/look';
import { Stepper } from '../../kit/parts/Choosing';
import { PickField } from '../../kit/parts/PickField';
import { useTell } from '../../kit/parts/tell';
import { Target } from '../../kit/Target';
import { Words } from '../../kit/Words';
import { Drawing } from '../Drawing';
import { Stone } from '../marks';
import { Shapes } from '../Shapes';
import type { Grade, Rating, RatingPickProps, RatingSquareProps } from './contract';
import { useChainWords } from './shared';

const GRADES = [1, 2, 3, 4, 5] as const;
const OF = ['likelihood', 'impact'] as const;
const needs = ({ likelihood, impact }: RatingPlace) => ratingNeedsAttention(likelihood as Grade, impact as Grade);

function useRatingWords() {
  const { m } = useLook();
  const say = useChainWords('');
  const words = { likelihood: (n: Grade) => m.registerPages.likelihood[likelihoodWord(n)], impact: (n: Grade) => m.registerPages.impact[impactWord(n)] };
  return { say, words, said: (of: Rating) => say.rating.said(words.likelihood(of.likelihood), words.impact(of.impact), needs(of)) };
}

/** Five by five places. A pointer or a finger may press one; the keyboard and a screen reader have what stands beside it, and hear the square as one sentence. */
function Square({ value, heard, onChange }: { value: Rating | null; heard: string; onChange?: ((value: Rating) => void) | undefined }) {
  const { say, said } = useRatingWords();
  const tell = useTell();
  const laid = layRating(value, needs);
  return (
    <View style={{ width: laid.side }}>
      <Words as="small" tone="mute" hidden style={{ marginBottom: 6 }}>
        {say.rating.likelihood}
      </Words>
      <Drawing
        said={heard}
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
  );
}

/** By the project's own rule, never as a score. */
function Attention({ of }: { of: Rating }) {
  const { m } = useLook();
  const { say } = useRatingWords();
  const attention = needs(of);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
      <Stone state={attention ? 'risk' : 'open'} />
      <Words as="note" weight={attention ? '600' : '400'} tone={attention ? 'ink' : 'mute'}>
        {attention ? m.registerPages.needsAttention : say.rating.below}
      </Words>
    </View>
  );
}

const BESIDE = { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 32 } as const;

/** Likelihood and impact: five by five places, and two steppers that say the words and do the same. */
export function RatingSquare({ value, onChange }: RatingSquareProps) {
  const { say, words, said } = useRatingWords();
  return (
    <View style={BESIDE}>
      <Square value={value} heard={said(value)} onChange={onChange} />
      <View style={{ gap: 8 }}>
        {OF.map((of) => (
          <Stepper key={of} label={say.rating[of]} value={value[of]} from={1} to={5} sayOf={(n) => words[of](n as Grade)} heard={(n) => said({ ...value, [of]: n as Grade })} onChange={onChange && ((n) => onChange({ ...value, [of]: n as Grade }))} />
        ))}
        <Attention of={value} />
      </View>
    </View>
  );
}

/** Rating something for the first time: nothing is chosen until a place is pressed, or a word in each list. */
export function RatingPick({ value, onChange, error }: RatingPickProps) {
  const { m } = useLook();
  const { say, words, said } = useRatingWords();
  const { likelihood, impact } = value;
  const rated = likelihood && impact ? { likelihood, impact } : null;
  return (
    <View style={BESIDE}>
      <Square value={rated} heard={rated ? said(rated) : say.rating.none} onChange={onChange} />
      <View style={{ flexGrow: 1, flexBasis: 200, gap: 14 }}>
        {OF.map((of) => (
          <PickField
            key={of}
            label={say.rating[of]}
            groups={[GRADES.map((n) => ({ id: String(n), words: words[of](n) }))]}
            chosen={value[of] ? String(value[of]) : null}
            onChoose={(id) => onChange({ ...value, [of]: Number(id) as Grade })}
            none={m.registerPages.form.none}
            error={error && !value[of] ? error : null}
          />
        ))}
        {rated ? <Attention of={rated} /> : null}
      </View>
    </View>
  );
}
