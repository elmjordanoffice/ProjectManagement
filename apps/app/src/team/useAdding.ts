import type { TeamPageWords, TeamStays } from '@almodeer/i18n';
import type { AppRouterInputs, AppRouterOutputs } from '@almodeer/server/router';
import { useLook } from '../kit';
import { UndoRefused } from '../lib/instant/turn';
import { errorCode } from '../lib/trpc';
import { useSaid } from '../plan/said';
import { useDid } from '../state/history';
import { useCrewActs } from './useTeam';

export type Adding = Omit<AppRouterInputs['team']['add'], 'projectId'>;
export type Added = AppRouterOutputs['team']['add'];

/**
 * Adds somebody to the project, and says so with the way to undo it. Undoing takes them away again, with the company that came
 * with them, for as long as neither has been given anything; after that it says why they stay.
 */
export function useAdding(projectId: string, w: TeamPageWords) {
  const { m } = useLook();
  const say = useSaid();
  const did = useDid();
  const { add, takeBack } = useCrewActs();
  return {
    adding: add,
    save: async (of: Adding): Promise<Added> => {
      let made = await add.mutateAsync({ projectId, ...of });
      const company = 'company' in of.from ? of.from.company : null;
      const back = () =>
        takeBack.mutateAsync({ personId: made.personId, companyId: made.companyId }).catch((error: unknown) => {
          const why = errorCode(error);
          throw why && why in w.adding.stays ? new UndoRefused(w.staysOf(why as TeamStays, of.name, company)) : error;
        });
      const again = async () => {
        made = await add.mutateAsync({ projectId, ...of });
      };
      const words = w.addedOf(of.name, company);
      say.success(words, { label: m.plan.undo, run: did(words, back, again) });
      return made;
    },
  };
}
