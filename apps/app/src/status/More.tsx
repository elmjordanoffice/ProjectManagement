import { useId, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Act, Unfolds } from '../kit';

/** The method behind a line, for whoever asks for it. */
export function More({ words, children }: { words: string; children: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ alignItems: 'flex-start' }}>
      <Act small opens={{ id, open }} onPress={() => setOpen(!open)}>
        {words}
      </Act>
      <Unfolds open={open} id={id} style={{ alignSelf: 'stretch', gap: 14, paddingTop: 8, paddingBottom: 4 }}>
        {children}
      </Unfolds>
    </View>
  );
}
