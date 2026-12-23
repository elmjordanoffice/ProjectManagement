import { View } from 'react-native';
import { Go, Words, type Press } from '../kit';

/** A paper that isn't there yet, as all that its page has to say: what it waits for, and the one way on. */
export function NotHere({ words, start }: { words: string; start?: { words: string } & Press }) {
  return (
    <View style={{ gap: 20, maxWidth: 640 }}>
      <Words as="title" heading={1} landing>
        {words}
      </Words>
      {start ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Go {...(start.href === undefined ? { onPress: start.onPress } : { href: start.href, onPress: start.onPress })}>{start.words}</Go>
        </View>
      ) : null}
    </View>
  );
}
