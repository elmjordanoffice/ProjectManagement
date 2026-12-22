import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import type { SlipBit } from '@almodeer/i18n';
import type { StyleName, StyleWeight } from '@almodeer/tokens';
import { HEARD, Words, type WordsProps } from '../../kit/Words';
import { isWeb } from '../../ui/web';

/** Words set apart for the eye, a date over its count or a name beside its date, that a screen reader hears as one sentence. */
export function Said({ words, children }: { words: string; children: ReactNode }) {
  if (!isWeb) {
    return (
      <View accessible accessibilityLabel={words}>
        {children}
      </View>
    );
  }
  return (
    <View>
      <Text style={HEARD}>{words}</Text>
      <View aria-hidden>{children}</View>
    </View>
  );
}

/** A word for a screen reader alone, on the web. In the apps a part's own label says it. */
export function Heard({ children }: { children: string }) {
  return isWeb ? <Text style={HEARD}>{children}</Text> : null;
}

/** A line of dates and what they rest on: what it is for is strong, a day past its own is red, and the rest is quiet. */
export function Bits({ of, as = 'small', strong: heavy = '600', rest = 'mute', ...line }: { of: readonly SlipBit[]; as?: StyleName; strong?: StyleWeight; /** The colour of what a date rests on. */ rest?: 'ink' | 'mute' } & Pick<WordsProps, 'balance' | 'style'>) {
  return (
    <Words as={as} tone={rest} weight="400" {...line}>
      {of.map(({ words, strong, late }, i) =>
        strong || late ? (
          <Words key={i} weight={strong ? heavy : '400'} tone={late ? 'lateInk' : 'ink'}>
            {words}
          </Words>
        ) : (
          words
        ),
      )}
    </Words>
  );
}
