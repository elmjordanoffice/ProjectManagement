import { createContext } from 'react';

/** How long what grows takes to show, in milliseconds. A pane shows its layers itself: glass whose parent is half clear has nothing behind it. */
export const GrowthContext = createContext<number | null>(null);
