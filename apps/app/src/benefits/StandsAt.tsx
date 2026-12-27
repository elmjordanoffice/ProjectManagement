import { View } from 'react-native';
import { Stone } from '../drawings/marks';
import { useLook, Words } from '../kit';
import { stoneOf } from './compose';
import type { BenefitItem } from './data';
import { standsOf } from './say';

/** How a benefit stands: its stone, and the words that say what it means. */
export function StandsAt({ benefit, today }: { benefit: BenefitItem; today: string }) {
  const { locale, scale } = useLook();
  const state = stoneOf(benefit);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 7 }}>
      <View style={{ width: 16 * scale, height: 20 * scale, alignItems: 'center', justifyContent: 'center' }}>
        <Stone state={state} />
      </View>
      <Words as="note" weight={state === 'risk' || state === 'late' ? '500' : '400'} tone={state === 'risk' ? 'riskInk' : state === 'late' ? 'lateInk' : 'ink'} style={{ flexShrink: 1 }}>
        {standsOf({ locale, today }, benefit)}
      </Words>
    </View>
  );
}
