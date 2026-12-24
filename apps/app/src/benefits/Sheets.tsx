import { benefitPageWords } from '@almodeer/i18n';
import { Loading, NotLoaded, Panel, useLook } from '../kit';
import { useToast } from '../ui';
import { useBenefit } from './data';
import { RecordPanel } from './RecordPanel';
import { useBenefitActs } from './usePages';

/** Recording a benefit's value from a page that knows it only by name, such as Today: the panel its own page opens. */
export function RecordSheet({ benefitId, period, onClose }: { benefitId: string; period?: string | null; onClose: () => void }) {
  const { locale } = useLook();
  const page = useBenefit(benefitId);
  const { record } = useBenefitActs();
  const toast = useToast();
  if (!page.data) {
    return (
      <Panel open fills onClose={onClose} title={benefitPageWords(locale).record.title}>
        {page.isError ? <NotLoaded error={page.error} onRetry={() => void page.refetch()} /> : <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 3 }]} />}
      </Panel>
    );
  }
  const { benefit, today } = page.data;
  return (
    <RecordPanel
      benefit={benefit}
      today={today}
      of={{ correcting: false, kind: 'value', ...(period ? { for: period } : {}) }}
      onSave={(input) => record(benefit, input)}
      onClose={onClose}
      onDone={(words) => {
        toast.success(words);
        onClose();
      }}
    />
  );
}
