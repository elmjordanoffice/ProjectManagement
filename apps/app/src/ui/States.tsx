import { createContext } from 'react';

/**
 * Whether the open project is archived, and so read-only (docs/knowledge-and-archive.md section 10.2):
 * the shell says so, and a page's main action, which always writes, is not offered.
 */
export const ReadOnlyContext = createContext(false);
