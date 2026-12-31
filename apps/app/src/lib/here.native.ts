import { createContext, useContext } from 'react';
import { useGlobalSearchParams as useOpenAsked, usePathname as useOpenPath } from 'expo-router';

type Asked = ReturnType<typeof useOpenAsked>;

/** The page that something is drawn in: its address, what is asked of it, and whether it is the one that is open. Null for what stands round the pages. */
export const ShownPage = createContext<{ path: string; asked: Asked; open: boolean } | null>(null);

export function usePathname(): string {
  const open = useOpenPath();
  return useContext(ShownPage)?.path ?? open;
}

export function useGlobalSearchParams(): Asked {
  const open = useOpenAsked();
  return useContext(ShownPage)?.asked ?? open;
}

/** Whether nothing lies over the page that asks. What stands round the pages is always open. */
export const usePageOpen = (): boolean => useContext(ShownPage)?.open ?? true;
