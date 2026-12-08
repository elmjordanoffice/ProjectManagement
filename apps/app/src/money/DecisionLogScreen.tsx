/**
 * Plan → Decisions and lessons → Decision log, and Run → Decisions (docs/spaces-and-registers.md
 * sections 3.3, 6.6 and 10; E18): one record, two views. Plan holds the whole log with its filters
 * (open, to look back on, decided), as the first view of Decisions and lessons beside Lessons; Run
 * holds the open decisions and those to look back on as its two views, with the same date line. The
 * managers record decisions here; a team member or the sponsor reads those that involve them. Anyone
 * who reads none is sent to the space's home.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import type { DecisionFilter } from '@almodeer/domain';
import { space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, ErrorState, PageHeader, PageSkeleton, Segmented } from '../ui';
import { DownloadSimpleIcon, PlusIcon } from '../ui/icons';
import { moneyErrorText, useDecisionLog } from './data';
import { DecisionsList, filtered } from './DecisionsList';
import { ExportSheet } from './ExportSheet';
import { RecordDecisionSheet } from './RecordDecisionSheet';
import { RegisterShell } from '../registers/Page';
import { viewHref, type RegisterView } from '../registers/views';

type PlanFilter = DecisionFilter | 'all';
const PLAN_FILTERS: readonly PlanFilter[] = ['all', 'open', 'lookback', 'decided'];
type RunView = 'open' | 'lookback';

export function DecisionLogScreen({ offered }: { offered: readonly RegisterView[] }) {
  const t = useTheme();
  const router = useRouter();
  const log = useDecisionLog();
  const params = useLocalSearchParams<{ filter?: string }>();
  const filter: PlanFilter = PLAN_FILTERS.includes(params.filter as PlanFilter) ? (params.filter as PlanFilter) : 'all';
  const w = t.m.money.decisions;
  const p = t.m.registerPages;
  const chrome = useChrome('plan');
  if (log.isPending) return <PageSkeleton rows={3} />;
  if (!log.data) return <ErrorState message={moneyErrorText(t, log.error)} onRetry={() => void log.refetch()} />;
  return (
    <RegisterShell
      title={p.pages.decisions}
      register={p.names.decisionLog}
      views={offered.map((v) => ({ value: v, label: p.views[v] }))}
      view="log"
      onView={(v) => router.push(viewHref('decisions', v, offered) as Href)}
      main={chrome.main(log.data.canManage)}
      action={chrome.action}
    >
      <Segmented<PlanFilter>
        label={w.filterLabel}
        value={filter}
        onChange={(v) => router.setParams({ filter: v === 'all' ? undefined : v })}
        segments={PLAN_FILTERS.map((f) => ({ value: f, label: f === 'all' ? w.all : w.filters[f] }))}
      />
      <DecisionsList log={log.data} shown={filtered(log.data, filter)} space="plan" emptyText={filter === 'all' ? w.none : w.noneInView[filter]} />
      {chrome.sheets}
    </RegisterShell>
  );
}

export function RunDecisionsScreen() {
  const t = useTheme();
  const router = useRouter();
  const log = useDecisionLog();
  const params = useLocalSearchParams<{ view?: string }>();
  const view: RunView = params.view === 'lookback' ? 'lookback' : 'open';
  const w = t.m.money.decisions;
  const chrome = useChrome('run');
  if (log.isPending) return <PageSkeleton rows={3} />;
  if (!log.data) return <ErrorState message={moneyErrorText(t, log.error)} onRetry={() => void log.refetch()} />;
  if (!log.data.canManage && log.data.decisions.length === 0) return <Redirect href={'/run' as Href} />;
  return (
    <View>
      <PageHeader compact title={w.runTitle} main={chrome.main(log.data.canManage)} action={chrome.action} />
      <View style={{ marginBottom: space[5] }}>
        <Segmented<RunView>
          label={w.runTitle}
          value={view}
          views
          onChange={(v) => router.setParams({ view: v === 'open' ? undefined : v })}
          segments={[
            { value: 'open', label: w.views.open },
            { value: 'lookback', label: w.views.lookback },
          ]}
        />
      </View>
      <DecisionsList log={log.data} shown={filtered(log.data, view)} space="run" emptyText={w.noneInView[view]} />
      {chrome.sheets}
    </View>
  );
}

/** The page's main action, recording a decision, for the managers; and its export. */
function useChrome(where: 'plan' | 'run') {
  const t = useTheme();
  const client = useTRPCClient();
  const { project } = useSession();
  const [recording, setRecording] = useState(false);
  const [exporting, setExporting] = useState(false);
  const w = t.m.money.decisions;
  return {
    main: (canManage: boolean) => (canManage ? { label: w.record, icon: PlusIcon, onPress: () => setRecording(true) } : undefined),
    action: <Button label={t.m.money.exports.download} icon={DownloadSimpleIcon} variant="quiet" onPress={() => setExporting(true)} />,
    sheets: (
      <>
        <RecordDecisionSheet open={recording} onClose={() => setRecording(false)} space={where} />
        <ExportSheet open={exporting} onClose={() => setExporting(false)} title={w.exportTitle} link={(format, language) => client.decisions.exportLink.mutate({ projectId: project!.id, format, language })} />
      </>
    ),
  };
}
