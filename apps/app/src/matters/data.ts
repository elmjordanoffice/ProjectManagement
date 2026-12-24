/**
 * What needs the person, read from the one place that counts it (docs/ui/house-style.md section 8): `matters.list` on the server,
 * composed under the person's own role on each project. The pages show these, and the frame shows how many there are, so the two
 * can't differ. A page never counts, joins or leaves out a matter itself; it asks for the projects its head names.
 */
import { useQueries } from '@tanstack/react-query';
import { useTRPC } from '../lib/trpc';

/** The matters of each project named, a query each, which the batching link sends together. An archived project has none to ask for. */
export function useMatters(projectIds: readonly string[], enabled = true) {
  const trpc = useTRPC();
  const queries = useQueries({ queries: projectIds.map((projectId) => trpc.matters.list.queryOptions({ projectId }, { enabled })) });
  return projectIds.map((projectId, i) => ({ projectId, read: queries[i]! }));
}
