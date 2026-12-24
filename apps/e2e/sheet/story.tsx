import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { DrawnList } from '@/drawings';
import { Act, Acts, ListPanel, useLook, Words } from '@/kit';

/** A thing to look at. A page story is given the whole window; the others stand on the paper with room round them. */
export type Story = ((() => ReactNode) | { page: () => ReactNode }) & { covers?: Covers };

/** What a story covers on purpose: the name of the button that lies under something, and why that is right. */
export type Covers = Readonly<Record<string, string>>;
export const covering = (story: Story, covers: Covers): Story => ('page' in story ? { ...story, covers } : Object.assign(() => story(), { covers }));

/** A phone's bar once the page has moved on: it shows the space it is in, under a cover for the finger alone. */
export const FOLDED: Covers = { Plan: 'The folded bar unfolds at the first press, and goes to the space at the next.' };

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

/** Drawings as lists, each in the panel it opens in on a page. The first stands open, so that a picture of the story shows it. */
export function Listed({ lists }: { lists: readonly (readonly [name: string, list: DrawnList])[] }) {
  const [shown, setShown] = useState(0);
  const [open, setOpen] = useState(true);
  return (
    <>
      <Acts>
        {lists.map(([name], i) => (
          <Act
            key={name}
            onPress={() => {
              setShown(i);
              setOpen(true);
            }}
          >
            {name}
          </Act>
        ))}
      </Acts>
      <ListPanel {...lists[shown]![1]} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
