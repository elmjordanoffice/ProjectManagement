import { View } from 'react-native';
import { Act, Acts } from '../kit/parts';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { useSlow } from '../lib/instant/Provider';

/** Under the words that say what was just done: that the server hasn't answered yet, once that has taken a second. `words` where more than saving is waited for. */
export function Saving({ record, words }: { record?: string; words?: string }) {
  const { m } = useLook();
  if (!useSlow(record)) return null;
  return (
    <View role="status">
      <Words as="note" tone="mute">
        {words ?? m.feel.saving}
      </Words>
    </View>
  );
}

/** That the last change was made on another page, with the press that undoes it from here. */
export function LastElsewhere({ words, undo }: { words: string; undo?: () => void }) {
  const { m } = useLook();
  return (
    <Acts>
      <View role="status" style={{ flexShrink: 1 }}>
        <Words weight="600">{words}</Words>
      </View>
      {undo ? (
        <Act small onPress={undo}>
          {m.feel.undoIt}
        </Act>
      ) : null}
    </Acts>
  );
}
