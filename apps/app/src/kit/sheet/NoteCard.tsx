import type { ReactNode } from 'react';
import { View } from 'react-native';
import { usePlace } from '../parts/landing';
import { Words, type TextNode } from '../Words';

/** What a note beside a sheet asks: its name, why it asks, and the answers under it. The way through what must be settled leads to its name (`note:` and its key), and Tab goes on to its answers. */
export function NoteCard({ id, title, body, children }: { id: string; title: string; body?: string | null | undefined; children: ReactNode }) {
  const node = usePlace<TextNode>(`note:${id}`);
  return (
    <View>
      <Words as="note" weight="600" heading={3} landing ref={node}>
        {title}
      </Words>
      {body ? (
        <Words as="note" tone="mute">
          {body}
        </Words>
      ) : null}
      <View style={{ marginTop: 8 }}>{children}</View>
    </View>
  );
}
