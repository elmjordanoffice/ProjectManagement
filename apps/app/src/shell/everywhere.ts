import { createContext, useContext } from 'react';

/** Opens search over the page with these words in it, looking in every project. Null where the page stands in no shell. */
export const SearchEverywhere = createContext<((words: string) => void) | null>(null);

export const useSearchEverywhere = (): ((words: string) => void) | null => useContext(SearchEverywhere);
