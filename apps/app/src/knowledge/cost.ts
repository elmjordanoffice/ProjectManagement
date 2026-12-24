import { useSession } from '../state/session';

/** The project's currency, which a lesson's cost or saving is typed in. */
export function useProjectCurrency(): string {
  const { project } = useSession();
  return project?.currency ?? 'SAR';
}
