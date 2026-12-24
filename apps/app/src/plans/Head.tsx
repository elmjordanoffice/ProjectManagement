import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useLook, Words, type TextNode } from '../kit';
import { usePlace } from '../kit/parts/landing';
import { DeputyStone } from '../ui/DeputyStone';

/** What is said of a paper as a whole, at the head of the column beside its sheet. */
export function Head({ title, deputy = false, landing, children }: { title: string | null; deputy?: boolean; landing?: string; children?: ReactNode }) {
  const { scale } = useLook();
  const node = usePlace<TextNode>(landing);
  return (
    <View>
      {title === null ? null : (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', columnGap: 10 }}>
          {deputy ? (
            <View style={{ paddingTop: 7 * scale }}>
              <DeputyStone size={20 * Math.min(scale, 1.6)} />
            </View>
          ) : null}
          <Words as="name" heading={2} landing ref={node} style={{ flexShrink: 1 }}>
            {title}
          </Words>
        </View>
      )}
      {children}
    </View>
  );
}

export const Say = ({ children }: { children: ReactNode }) => (
  <Words as="note" balance={false} style={{ marginTop: 6 }}>
    {children}
  </Words>
);
