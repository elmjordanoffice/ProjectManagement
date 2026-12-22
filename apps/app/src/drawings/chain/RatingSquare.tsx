import { useState } from 'react';
import { View } from 'react-native';
import { layRating, type RatingPlace } from '@almodeer/charts';
import { impactWord, likelihoodWord, ratingNeedsAttention } from '@almodeer/domain';
import { useLook } from '../../kit/look';
import { Target } from '../../kit/Target';
import { Words } from '../../kit/Words';
import { MinusIcon, PlusIcon } from '../../ui/icons';
import { Drawing } from '../Drawing';
import { Stone } from '../marks';
import { Shapes } from '../Shapes';
import type { Grade, Rating, RatingSquareProps } from './contract';
import { Ring } from './Ring';
import { Told, useChainWords } from './shared';

const needs = ({ likelihood, impact }: RatingPlace) => ratingNeedsAttention(likelihood as Grade, impact as Grade);

/**
 * Likelihood and impact: five by five places, and two steppers that say the words and do the same. A pointer or a
 * finger may press a place; the keyboard and a screen reader have the steppers, and hear the square as one sentence.
 */
export function RatingSquare({ value, onChange }: RatingSquareProps) {
  const { m } = useLook();
  const say = useChainWords('');
  const [told, setTold] = useState('');
  const words = { likelihood: (n: Grade) => m.registerPages.likelihood[likelihoodWord(n)], impact: (n: Grade) => m.registerPages.impact[impactWord(n)] };
  const said = (of: Rating) => say.rating.said(words.likelihood(of.likelihood), words.impact(of.impact), needs(of));
  const laid = layRating(value, needs);
  const change = (next: Rating) => {
    onChange?.(next);
    setTold(said(next));
  };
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
                    to={{ onPress: () => change({ likelihood: likelihood as Grade, impact: impact as Grade }) }}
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
        <Step label={say.rating.likelihood} value={value.likelihood} sayOf={words.likelihood} onChange={onChange && ((likelihood) => change({ ...value, likelihood }))} />
        <Step label={say.rating.impact} value={value.impact} sayOf={words.impact} onChange={onChange && ((impact) => change({ ...value, impact }))} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
          <Stone state={attention ? 'risk' : 'open'} />
          <Words as="note" weight={attention ? '600' : '400'} tone={attention ? 'ink' : 'mute'}>
            {attention ? m.registerPages.needsAttention : say.rating.below}
          </Words>
        </View>
      </View>
      <Told words={told} />
    </View>
  );
}

/** One of the two words, with a ring on each side of it that goes a step down or up. */
function Step({ label, value, sayOf, onChange }: { label: string; value: Grade; sayOf: (value: Grade) => string; onChange: ((value: Grade) => void) | undefined }) {
  const { rtl, scale } = useLook();
  const say = useChainWords('');
  return (
    <View role="group" aria-label={label} style={{ gap: 4 }}>
      <Words as="note" tone="mute">
        {label}
      </Words>
      {onChange ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Ring icon={MinusIcon} label={say.rating.lower(label)} off={value === 1} onPress={() => onChange((value - 1) as Grade)} />
          <Words as="name" align="center" style={{ minWidth: (rtl ? 92 : 108) * scale }}>
            {sayOf(value)}
          </Words>
          <Ring icon={PlusIcon} label={say.rating.higher(label)} off={value === 5} onPress={() => onChange((value + 1) as Grade)} />
        </View>
      ) : (
        <Words as="name">{sayOf(value)}</Words>
      )}
    </View>
  );
}
