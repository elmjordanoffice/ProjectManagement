import { View } from 'react-native';
import { chancesSaid, type ChancesForWords } from '@almodeer/i18n';
import { Stones } from '../drawings';
import { useLook, Words } from '../kit';

/**
 * What the chances of the end come to: how many make the contract's date and when the slowest of them ends, a stone for
 * each with those that make it filled, and then what each of them is. While it is too early, why.
 */
export function Chances({ of, dates = 'long', small = false }: { of: ChancesForWords; /** Short where every other date of the page is. */ dates?: 'long' | 'short'; /** Under a drawing it belongs to, rather than a part of its own. */ small?: boolean }) {
  const { locale } = useLook();
  const words = chancesSaid(locale, of, { dates });
  if (!words) return null;
  const { said, each } = words;
  return (
    <View style={{ gap: 8 }}>
      <Words as={small ? 'note' : 'body'} weight={each ? '600' : '400'} tone={each ? 'ink' : 'mute'}>
        {said}
      </Words>
      {of.case === 'chances' && of.m !== null ? <Stones of={Array.from({ length: of.k }, (_, i) => (i < of.m! ? 'done' : 'open'))} /> : null}
      {each ? (
        <Words as="note" tone="mute">
          {each}
        </Words>
      ) : null}
    </View>
  );
}
