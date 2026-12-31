import { useRouter, type Href } from 'expo-router';
import { Loading, NotLoaded, Panel } from '../kit';
import { useDecisionLog } from '../money/data';
import { useDecisionWords } from './parts';
import { QuestionPanel } from './QuestionPanel';

/** Writes a question to decide from wherever the person is, and opens its page. */
export function AddDecision({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const log = useDecisionLog();
  const w = useDecisionWords(log.data?.today ?? '');
  if (!log.data)
    return (
      <Panel open onClose={onClose} title={w.panel.title}>
        {log.isError ? <NotLoaded error={log.error} onRetry={() => void log.refetch()} /> : <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 3 }]} />}
      </Panel>
    );
  return <QuestionPanel today={log.data.today} onClose={onClose} onAdded={(id) => router.push(`/run/decisions/${id}` as Href)} />;
}
