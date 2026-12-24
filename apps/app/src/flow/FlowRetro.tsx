/**
 * A retrospective of work in flow (docs/delivery-and-agile.md sections 10.3 and 14.1), offered every four weeks or whenever
 * the team lead starts one. It is the sprint's own page without a sprint to hold a task, so what held the team back or what
 * to try becomes a draft lesson.
 */
import { useLocalSearchParams } from 'expo-router';
import { flowRetrospectiveName } from '@almodeer/i18n';
import { useInFrame } from '../kit/frame/FrameTop';
import { useLook } from '../kit/look';
import { BackTo, Loading, NotLoaded, NotShared } from '../kit/parts';
import { Workbench } from '../kit/Workbench';
import { useTRPCClient } from '../lib/trpc';
import { usePlanLive } from '../plan/data';
import { useProjectId } from '../rituals/data';
import { Retrospective } from '../rituals/Retro';
import { useAgileNav } from '../shell/nav';
import { useSprintWords } from '../sprints/useWork';
import { useFlowRetrospective } from './data';

export default function FlowRetroScreen() {
  usePlanLive();
  const { locale, m, layout } = useLook();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const nav = useAgileNav();
  const params = useLocalSearchParams<{ number?: string }>();
  const number = Number(params.number ?? 0);
  const query = useFlowRetrospective(number);
  const view = query.data;
  const w = useSprintWords(view?.today ?? '');
  const name = flowRetrospectiveName(locale, number || 1);
  const back = { words: m.flow.page, href: '/run/flow' };
  useInFrame({ name, back, alone: true });
  const shared = !nav || !!nav.flow?.retrospective;
  if (shared && view)
    return (
      <Retrospective
        view={view}
        w={w}
        name={name}
        back={back}
        day={view.retrospective.heldOn}
        onDay={(heldOn) => client.retrospective.flowSave.mutate({ projectId, retrospectiveId: view.retrospective.id, heldOn, version: view.retrospective.version })}
      />
    );
  return (
    <Workbench name={name} back={layout === 'phone' ? undefined : <BackTo {...back} />} flow>
      {!shared ? (
        <NotShared back={{ words: m.nav.spaces.today, href: '/today' }} />
      ) : query.isError || !(number > 0) ? (
        <NotLoaded error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 4 }]} />
      )}
    </Workbench>
  );
}
