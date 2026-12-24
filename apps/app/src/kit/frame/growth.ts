import { createContext } from 'react';
import type { DerivedValue } from 'react-native-reanimated';

/**
 * A pane shows its layers itself while it opens or goes: glass whose parent is half clear has nothing behind it. On the web
 * it hands them, its glass, its words and its rim, to what moves it, and is handed back what forgets them.
 */
export const LayersContext = createContext<((layers: Element[]) => void) | null>(null);

/** In the apps: how strong what is in it stands. */
export const StrengthContext = createContext<DerivedValue<number> | null>(null);
