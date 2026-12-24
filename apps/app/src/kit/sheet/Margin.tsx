import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useLook } from '../look';
import { useSheet } from '../Paper';
import { TEXT_ROOM } from './room';

/** Whether a sheet's own margin has room for the clauses its lines stand on, as numbers. Elsewhere each follows its line's last word. */
export function useMargin(): boolean {
  const { layout, scale } = useLook();
  return layout === 'desktop' && scale <= TEXT_ROOM;
}

/** The clauses a line stands on, in the sheet's margin beside its first line. It stands in the line, which is as wide as the sheet's words. */
export function Margin({ children, line }: { children: ReactNode; /** How tall the first line is. */ line: number }) {
  const { letters } = useLook();
  const { words, inside } = useSheet();
  return (
    <View style={{ position: 'absolute', top: (line - letters('small').lineHeight) / 2, start: words + 12, width: inside - 16, flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, rowGap: 2 }}>{children}</View>
  );
}
