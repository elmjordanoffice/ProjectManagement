import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useLook, Words } from '../../kit';

/** Words that can be said to someone as they stand, set apart from what is only for the reader. */
export function Aloud({ children, record = false }: { children: ReactNode; /** They were written, in a language of their own. */ record?: boolean }) {
  const { c } = useLook();
  return (
    <View style={{ borderStartWidth: 2, borderColor: c.ink, paddingStart: 14, marginTop: 8 }}>
      <Words record={record ? 'whole' : undefined}>{children}</Words>
    </View>
  );
}
