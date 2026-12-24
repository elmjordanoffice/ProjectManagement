import { useRouter, type Href } from 'expo-router';
import { entryLabel } from '@almodeer/domain';
import { interpolate, riskPageWords } from '@almodeer/i18n';
import { Loading, NotLoaded, Panel, useLook, useTell } from '../../kit';
import { EntryPanel } from './EntryPanel';
import { useEntryChanges, useLog } from './useLog';

/** Writes a risk down from wherever the person is, and opens it where it stands. */
export function AddRisk({ onClose }: { onClose: () => void }) {
  const { locale } = useLook();
  const router = useRouter();
  const tell = useTell();
  const { page, failed } = useLog(true);
  const changes = useEntryChanges();
  const w = riskPageWords(locale, page?.log.today ?? '');
  if (!page)
    return (
      <Panel open onClose={onClose} title={w.panel.title.risk}>
        {failed ? <NotLoaded error={failed.error} onRetry={failed.retry} /> : <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 3 }]} />}
      </Panel>
    );
  return (
    <EntryPanel
      asked={{ kind: 'risk' }}
      page={page}
      w={w}
      changes={changes}
      onClose={onClose}
      onAdded={(row) => {
        tell(interpolate(w.panel.added[row.kind], { label: entryLabel(row.kind, row.number) ?? '' }));
        router.push(`/plan/risks?entry=${row.id}` as Href);
      }}
    />
  );
}
