import type { ReactNode } from 'react';
import { View } from 'react-native';

/** What the last press did, on a line of its own between the tiles. */
export function Told({ children }: { children: ReactNode }) {
  return <View style={{ width: '100%', paddingHorizontal: 6 }}>{children}</View>;
}
