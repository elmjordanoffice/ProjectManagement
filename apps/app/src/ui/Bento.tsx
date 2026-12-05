import { createContext, useContext, useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { space } from '@almodeer/tokens';

const BentoContext = createContext<{ cols: number; col: number; gap: number }>({
  cols: 1,
  col: 0,
  gap: 0,
});

/**
 * A grid of tiles that reflows by the space it has (not the window): up to `max` columns, each at
 * least `minColumn` wide. Tiles say how many columns they span.
 */
export function Bento({
  children,
  minColumn = 260,
  max = 3,
  gap = space[4],
}: {
  children: ReactNode;
  minColumn?: number;
  max?: number;
  gap?: number;
}) {
  const [width, setWidth] = useState(0);
  const cols = width ? Math.max(1, Math.min(max, Math.floor((width + gap) / (minColumn + gap)))) : 1;
  const col = width ? (width - gap * (cols - 1)) / cols : 0;
  return (
    <BentoContext.Provider value={{ cols, col, gap }}>
      <View
        onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap,
          alignItems: 'stretch',
        }}
      >
        {children}
      </View>
    </BentoContext.Provider>
  );
}

export function BentoItem({ span = 1, children, style }: { span?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { cols, col, gap } = useContext(BentoContext);
  const n = Math.min(span, cols);
  const width = !col || n >= cols ? '100%' : col * n + gap * (n - 1);
  return <View style={[{ width }, style]}>{children}</View>;
}
