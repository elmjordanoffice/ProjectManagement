import { useContext, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { TaskPanelWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { AwaitedPanel, Go, Panel } from '../kit/parts';
import { Words } from '../kit/Words';
import type { Reading } from '../lib/looked';
import { useTRPC } from '../lib/trpc';
import { usePlanActions } from '../plan/actions';
import type { PlanSnapshot } from '../plan/data';
import type { PlanSaid } from '../plan/said';
import { ReadOnlyContext } from '../ui';
import { Block, WhyNot } from './parts';
import type { TaskPage } from './useTask';

type Told = NonNullable<AppRouterOutputs['plan']['deletedTask']>;
const DAY_MS = 24 * 60 * 60 * 1000;
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/**
 * What a link to a task that isn't in the plan leads to (docs/ui/pages/sheets-states.md, `gone`). For a day, whoever works in
 * the plan reads its name, who deleted it and when, and the one who did can bring it back. After that, and to anybody else, it
 * isn't in the plan, and the panel closes with that word.
 */
export function GonePanel({ taskId, snapshot, w, said, change, onClose }: { taskId: string; snapshot: PlanSnapshot; w: TaskPanelWords; said: PlanSaid | null; change: TaskPage['change']; onClose: () => void }) {
  const trpc = useTRPC();
  const actions = usePlanActions();
  const readOnly = useContext(ReadOnlyContext);
  const asked: Reading & { data?: Told | null | undefined } = useQuery(trpc.plan.deletedTask.queryOptions({ taskId }, { staleTime: 0, gcTime: 0 }));
  // It holds only for the day the task can come back in, also where the panel stays open.
  const told = asked.data?.projectId === snapshot.projectId && Date.now() - Date.parse(asked.data.deletedAt) < DAY_MS ? asked.data : null;
  if (!told)
    return (
      <AwaitedPanel
        looked={asked.data === undefined && (asked.isError || asked.isPaused) ? 'unread' : asked.data === undefined || asked.isFetching ? 'coming' : 'gone'}
        reading={asked}
        title={w.deleted.asking}
        gone={w.gone}
        blocks={[{ kind: 'title' }, { kind: 'button' }]}
        onClose={onClose}
      />
    );
  return (
    <Panel open onClose={onClose} title={w.deleted.title}>
      <Words weight="600">{w.record(told.name)}</Words>
      <Block gap={6}>
        <Words as="note" tone="mute">
          {w.deletedBy({ by: told.deletedBy, mine: told.trashId !== null, at: told.deletedAt, today: sameDay(new Date(told.deletedAt), new Date()) })}
        </Words>
      </Block>
      {told.trashId && snapshot.canEdit && !readOnly ? <BringBack words={w.deleted.back} run={() => change('task', () => actions.bringBack(told.trashId!, told.name))} /> : null}
      {said?.tone === 'error' ? <WhyNot words={said.words} /> : null}
    </Panel>
  );
}

function BringBack({ words, run }: { words: string; run: () => Promise<boolean> }) {
  const [busy, setBusy] = useState(false);
  return (
    <Block gap={18}>
      <Go waiting={busy} onPress={() => (setBusy(true), void run().finally(() => setBusy(false)))}>
        {words}
      </Go>
    </Block>
  );
}
