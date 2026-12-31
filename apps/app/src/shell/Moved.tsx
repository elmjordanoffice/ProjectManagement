import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { usePathname } from '../lib/here';
import { Loading } from '../kit';
import { useSession } from '../state/session';
import { movedTo, type Query } from './moved';

/**
 * An old address, kept for one release: it opens the page's new home with the same parameters
 * (docs/spaces-and-registers.md section 3.5). `own` names the parameters that are part of the path
 * itself, such as a document's id, so they are not repeated in the query.
 */
export function Moved({ own = [] }: { own?: readonly string[] }) {
  const pathname = usePathname();
  const params = useLocalSearchParams();
  const { projectRole, projectsLoading } = useSession();
  // Where the old My tasks goes depends on the person's role, so the projects are read first.
  if (projectsLoading) return <Loading blocks={[{ kind: 'large' }, { kind: 'drawing', height: 240 }]} />;
  const query: Query = Object.fromEntries(Object.entries(params).filter(([key]) => !own.includes(key)));
  return <Redirect href={movedTo(pathname, query, projectRole) as Href} />;
}
