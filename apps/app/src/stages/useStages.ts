import { useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import type { ReadinessItem } from '@almodeer/domain';
import { madeWords } from '@almodeer/i18n';
import { useClosureCard, useClosureRefresh } from '../closure/data';
import { useLook } from '../kit';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { usePlanLive } from '../plan/data';
import { useReadiness } from '../plans/data';
import { managesRegisters } from '../registers/views';
import { useProject } from '../screens/hooks';
import { useGoOn } from '../state/goOn';
import { useDid } from '../state/history';
import { useSession } from '../state/session';
import type { Checks, StagesActs, StagesSeen } from './contract';

/** Whoever the project gives its path alone, known before anything is read (`app.sees_readiness`), so nothing is offered that later goes. */
const PATH_ALONE = ['client_rep', 'vendor_rep'];

/** Where the project is, and what is ready at each stage for whoever may read it. A change anyone makes to what it is judged on shows at once. */
export function useStages(): { seen: StagesSeen | null; acts: StagesActs; failed: unknown; retry: () => void } {
  const [trpc, client, cache, router] = [useTRPC(), useTRPCClient(), useQueryClient(), useRouter()];
  const { me, project: at, orgRole, projectRole } = useSession();
  const [project, readiness] = [useProject(), useReadiness()];
  const manages = managesRegisters(projectRole);
  const card = useClosureCard(manages);
  const refreshPacks = useClosureRefresh();
  const did = useDid();
  const { locale } = useLook();
  const atPress = useGoOn();
  usePlanLive();
  const projectId = at?.id ?? '';
  const refresh = () => cache.invalidateQueries(trpc.readiness.pathFilter());
  const move = async (stage: StagesSeen['stage'], rowVersion: number) => {
    try {
      return await client.readiness.moveStage.mutate({ projectId, stage, rowVersion });
    } catch (error) {
      if (errorCode(error) === 'changedElsewhere') await cache.invalidateQueries();
      throw error;
    }
  };
  const acts: StagesActs = {
    did,
    mark: async (key, status, note) => {
      await client.readiness.mark.mutate({ projectId, key, status, note });
      await refresh();
    },
    clear: async (key) => {
      await client.readiness.clear.mutate({ projectId, key });
      await refresh();
    },
    move: async (to) => {
      const from = project.data!.phase;
      const { rowVersion } = await move(to, readiness.data?.visible ? readiness.data.rowVersion : 0);
      // The stage is said all over the app, from the sidebar to Today.
      await cache.invalidateQueries();
      return async () => {
        await move(from, rowVersion);
        await cache.invalidateQueries();
      };
    },
    prepare: async (partyId) => {
      const goOn = atPress();
      const { id } = await client.closurePack.prepare.mutate({ projectId, partyId });
      await refreshPacks();
      goOn(() => router.push(`/report/stages/closure/${id}` as Href), madeWords(locale).pack);
    },
    retry: () => {
      for (const read of [readiness, card]) if (read.isError) void read.refetch();
    },
  };
  const alone = orgRole === 'guest' || PATH_ALONE.includes(projectRole ?? '') || readiness.data?.visible === false;
  const packs = !manages ? null : card.data ? (card.data.visible ? card.data : null) : card.isError ? 'unread' : null;
  if (!project.data || (!alone && readiness.isPending) || (manages && card.isPending)) return { seen: null, acts, failed: project.error, retry: () => void project.refetch() };
  const checks: StagesSeen['checks'] = alone ? null : readiness.data?.visible ? ({ ...readiness.data, lists: readiness.data.lists as { stage: Checks['lists'][number]['stage']; items: ReadinessItem[] }[] }) : 'unread';
  return { seen: { today: project.data.today, stage: project.data.phase, archivedOn: at?.archivedOn ?? null, me: me.user.name, checks, packs }, acts, failed: null, retry: () => {} };
}
