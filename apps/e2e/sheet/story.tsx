import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useLook, Words } from '@/kit';

/** A thing to look at. A page story is given the whole window; the others stand on the paper with room round them. */
export type Story = (() => ReactNode) | { page: () => ReactNode };

export const page = (draw: () => ReactNode): Story => ({ page: draw });

/** What a file in `stories` gives, by name. The file's own name is the track's. */
export type Stories = Record<string, Story>;

/** The words of a story, which only the sheet holds: English first, then Arabic. */
export function useSay(): (en: string, ar: string) => string {
  const { locale } = useLook();
  return (en, ar) => (locale === 'ar' ? ar : en);
}

/** One group of a story, under its name. */
export function Shelf({ name, children }: { name: string; children: ReactNode }) {
  return (
    <View style={{ gap: 12, marginBottom: 40 }}>
      <Words as="small" tone="mute">
        {name}
      </Words>
      {children}
    </View>
  );
}
