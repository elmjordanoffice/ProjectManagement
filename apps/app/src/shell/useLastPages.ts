import { useEffect } from 'react';
import { usePathname } from 'expo-router';
import { kept, keptKey } from '../lib/kept';
import { useSession } from '../state/session';
import { lastOf, listFrom, visited } from './lastPages';
import { useNav, type PageItem } from './nav';
import { sectionFor } from './navOrder';

/** Kept on this device under the person, and forgotten when they sign out. Nothing of what a page holds is kept. */
const useKey = () => {
  const { me, project } = useSession();
  return keptKey(me.user.id, project?.id ?? 'none', 'pages.last');
};

/** Notes each page of the navigation that is opened, with whatever is inside it. */
export function useNoteVisits(): void {
  const key = useKey();
  const page = sectionFor(usePathname());
  useEffect(() => {
    if (page) kept.set(key, visited(listFrom(kept.get(key)), page).join(' '));
  }, [key, page]);
}

/** The last pages they had open, of those they are offered now. */
export function useLastPages(): PageItem[] {
  const key = useKey();
  const { pages } = useNav();
  return lastOf(listFrom(kept.get(key)), pages);
}
