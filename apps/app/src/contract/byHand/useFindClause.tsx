import { useDocuments } from '../../screens/hooks';
import { Passages } from '../FromClause';
import type { FindClause } from './useClause';

/** The way to a clause in the project's papers: none once it is known that no paper here has words to find it in. */
export function useFindClause(): FindClause {
  const { data } = useDocuments();
  return data && !data.some(({ access, status }) => access === 'content' && status === 'parsed') ? null : Passages;
}
