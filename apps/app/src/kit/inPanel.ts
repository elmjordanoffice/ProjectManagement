import { createContext } from 'react';
import type { PanelNow } from '../lib/fromPanel';

/** The panel that these parts stand in, or null on a page. */
export const InPanel = createContext<PanelNow | null>(null);
