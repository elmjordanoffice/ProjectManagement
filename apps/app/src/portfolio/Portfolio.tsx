/**
 * Organisation → Projects as the PMO's portfolio (docs/closure-and-portfolio.md section 6.2): "Which of
 * our projects need attention?" The page's sentence answers it first; then the filters, the export and
 * the one visual, finish against the contract date, with every active project worst first. Its states:
 * one skeleton row per project while it loads, "The portfolio couldn't load." with "Try again" as its
 * one main action, "No project yet…" with "New project" under it for those who may create one, and a
 * row that waits for a project manager or is too early to forecast saying so in its own words.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { portfolioCounts, portfolioStatus } from '@almodeer/domain';
import { finishTitle, portfolioSentence, workedOutLine } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, EmptyState, ErrorState, Skeleton, Text, useBarActions } from '../ui';
import { DownloadSimpleIcon, StackIcon, XIcon } from '../ui/icons';
import { usePortfolio, type PortfolioFilters, type PortfolioList } from './data';
import { PortfolioExportSheet } from './ExportSheet';
import { Filters } from './Filters';
import { FinishRows } from './FinishRows';

/** The page's sentence, counting the projects shown, each by the status it shows: a finished project is never "on track" (E144). */
export function portfolioSentenceOf(locale: 'en' | 'ar', list: PortfolioList): string {
  const counts = portfolioCounts(list.rows);
  const shown = list.rows.map((r) => portfolioStatus(r));
  const all = (s: 'on_track' | 'finished') => shown.length > 0 && shown.every((x) => x === s);
  return portfolioSentence(locale, { ...counts, allOnTrack: all('on_track'), allFinished: all('finished') });
}

/** One skeleton row per project while the portfolio is worked out, in the visual's card. */
function Loading() {
  const t = useTheme();
  return (
    <Card padding={t.layout === 'phone' ? space[4] : space[5]}>
      <View style={{ gap: space[4] }} aria-busy>
        <Skeleton width="60%" height={20} />
        {[0, 1, 2].map((i) => (
          <View key={i} style={{ gap: space[2] }}>
            <Skeleton width="40%" height={14} />
            <Skeleton width="70%" height={12} />
            <Skeleton height={10} />
          </View>
        ))}
      </View>
    </Card>
  );
}

export function Portfolio({ filters, list, onNew }: { filters: PortfolioFilters; list: ReturnType<typeof usePortfolio>; onNew?: () => void }) {
  const t = useTheme();
  const router = useRouter();
  const p = t.m.portfolio;
  const [exporting, setExporting] = useState(false);
  const data = list.data;
  const phone = t.layout === 'phone';
  const inBar = useBarActions(phone && data && data.total > 0 ? [{ key: 'export', label: p.export.action, icon: DownloadSimpleIcon, onPress: () => setExporting(true) }] : null);
  if (list.isPending) return <Loading />;
  if (!data) return <ErrorState message={p.error} onRetry={() => void list.refetch()} detail={list.error?.message} />;
  // The way forward sits under the empty state's sentence, where the eye is.
  if (data.total === 0) return <EmptyState icon={StackIcon} title={p.empty.title} body={p.empty.body} action={onNew ? { label: t.m.projects.organisation.projectList.newProject, onPress: onNew } : undefined} />;
  const counts = portfolioCounts(data.rows);
  const open = (id: string) => router.push(`/organisation/projects/${id}` as Href);
  const worked = data.rows.flatMap((r) => (r.workedOut ? [{ ...r.workedOut, timeZone: r.timeZone }] : [])).sort((a, b) => a.at.localeCompare(b.at))[0];
  return (
    <View style={{ gap: space[4] }}>
      <View style={{ flexDirection: phone ? 'column' : 'row', alignItems: phone ? 'stretch' : 'flex-start', gap: space[3] }}>
        <View style={{ flex: phone ? undefined : 1 }}>
          <Filters filters={filters} options={data.options} shown={data.rows.length} total={data.total} />
        </View>
        {inBar ? null : <Button label={p.export.action} icon={DownloadSimpleIcon} size="small" onPress={() => setExporting(true)} />}
      </View>
      {data.rows.length === 0 ? (
        <Card padding={space[5]}>
          <View style={{ gap: space[3], alignItems: 'flex-start' }}>
            <Text variant="body">{p.filters.noneMatch}</Text>
            <Button label={p.filters.clear} icon={XIcon} onPress={() => router.setParams({ stage: undefined, status: undefined, client: undefined, approach: undefined })} />
          </View>
        </Card>
      ) : (
        <FinishRows rows={data.rows} today={data.today} title={finishTitle(t.locale, counts)} onOpen={open} />
      )}
      {worked ? (
        <Text variant="footnote" tone="muted" tabular testID="portfolio-worked-out">
          {workedOutLine(t.locale, worked.at, worked.timeZone, worked.on)}
        </Text>
      ) : null}
      <PortfolioExportSheet open={exporting} onClose={() => setExporting(false)} />
    </View>
  );
}
