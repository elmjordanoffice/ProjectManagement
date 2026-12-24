import { View } from 'react-native';
import { Stones } from '../../drawings/marks';
import { useLook } from '../look';
import { Words } from '../Words';

export interface PaperStep {
  words: string;
  is: 'done' | 'now' | 'next';
  /** The day it was done. */
  on?: string | null | undefined;
}

/** How far a paper has come, in its one line on a desktop: a stone for each step, solid once it is done, and the step it stands at in ink. */
export function PaperSteps({ label, of }: { label: string; of: readonly PaperStep[] }) {
  const { scale } = useLook();
  // With larger letters the line has more than one row, and the steps with it.
  const large = scale > 1.4;
  return (
    <View role="list" aria-label={label} style={{ flexDirection: 'row', flexWrap: large ? 'wrap' : 'nowrap', alignItems: 'center', columnGap: 20, rowGap: 4, flexShrink: large ? 1 : 0 }}>
      {of.map(({ words, is, on }) => (
        <View key={words} role="listitem" aria-current={is === 'now' ? 'step' : undefined} style={{ flexDirection: 'row', alignItems: 'center', columnGap: 7 * scale }}>
          <View style={{ opacity: is === 'next' ? 0.5 : 1 }}>
            <Stones of={[is === 'done' ? 'done' : 'open']} />
          </View>
          <Words as="note" weight={is === 'now' ? '600' : '400'} tone={is === 'now' ? 'ink' : 'mute'} piece>
            {on ? `${words} ${on}` : words}
          </Words>
        </View>
      ))}
    </View>
  );
}
