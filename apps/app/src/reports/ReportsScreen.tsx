/**
 * Report → Reports «تقارير المشروع» (docs/reports-and-sponsor.md sections 3, 4.3, 12.9 and 12.10):
 * the sentence that states the answer, the reports timeline, then the views. The managers have
 * Drafts (every report not yet sent, late ones first in red), Scheduled (each schedule with its next
 * date, its dates gone by unsent, and any whose confirming manager has left) and Sent (the history,
 * with the other documents sent) and Custom (custom reports in words or chosen, and the saved ones,
 * section 12.11). Everyone else has the reports sent and shared with them, and Custom where they read
 * custom reports. "New report" is the managers' one main action, except on the Custom view, where
 * asking Deputy is.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { audienceName, formatDate, formatNumber, interpolate, pluralise, reportKindName } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, EmptyState, ErrorState, Group, GroupRow, ICON_INSET, Icon, ListRow, PageHeader, PageSkeleton, RowIcon, Segmented, Status, Text, useToast } from '../ui';
import { ArrowRightIcon, FileTextIcon, NotepadIcon, PlusIcon } from '../ui/icons';
import { DateLine } from '../visuals';
import { Notice } from '../plans/Bits';
import { useManages } from '../living/data';
import { CustomReports } from '../customReports/CustomReports';
import { useReadsCustomReports } from '../customReports/data';
import { reportsErrorText, useRefreshReports, useReportsList, type ReportListRow, type ReportRule, type ReportsView } from './data';
import { timelineMarks } from './figures';
import { NewReportSheet } from './NewReportSheet';

/** The views of Report → Reports: the report lists, and the custom reports. */
type Shown = ReportsView | 'custom';

const day = (locale: 'en' | 'ar', iso: string) => formatDate(locale, `${iso}T00:00:00Z`, 'long');

const STATUS_TONE = { draft: 'grey', approved: 'amber', sent: 'ink', cancelled: 'grey' } as const;

/** A report's line under its title: its kind, who it is for and its period. */
function rowLine(t: ReturnType<typeof useTheme>, r: ReportListRow): string {
  const w = t.m.reports;
  const period = r.period && 'from' in r.period ? (r.period.from === r.period.to ? day(t.locale, r.period.to) : interpolate(w.report.period, { from: day(t.locale, r.period.from), to: day(t.locale, r.period.to) })) : '';
  return interpolate(w.page.rowLine, { kind: reportKindName(t.locale, r.kind), audience: r.party ?? audienceName(t.locale, r.audience), period });
}

function ReportRow({ r }: { r: ReportListRow }) {
  const t = useTheme();
  const w = t.m.reports.page;
  const sentLine =
    r.status === 'sent' && r.sentOn
      ? interpolate(w.rowSent, { date: day(t.locale, r.sentOn), recipients: r.recipients.map((x) => x.name).join(t.locale === 'ar' ? '، ' : ', '), name: r.sentBy ?? '' })
      : null;
  const subtitle = [rowLine(t, r), sentLine, r.sharedByLink ? w.sharedByLink : null].filter(Boolean).join(' · ');
  const statusWord = w.statuses[r.status];
  const trailing = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap', justifyContent: 'flex-end' }}>
      {r.late ? <Status tone="red" label={w.late} /> : null}
      <Status tone={STATUS_TONE[r.status]} label={statusWord} />
      {/* A phone's row carries its own chevron. */}
      {t.layout === 'phone' ? null : <Icon icon={ArrowRightIcon} size={16} color={t.c.inkMuted} directional />}
    </View>
  );
  if (t.layout === 'phone') {
    return <GroupRow leading={<RowIcon icon={NotepadIcon} />} title={r.title} subtitle={subtitle} trailing={trailing} description={[r.late ? w.late : null, statusWord].filter(Boolean).join(', ')} href={`/report/reports/${r.id}`} />;
  }
  return (
    <View role="listitem">
      <ListRow leading={<Icon icon={NotepadIcon} size={20} color={t.c.inkMuted} />} title={r.title} subtitle={subtitle} trailing={trailing} href={`/report/reports/${r.id}`} />
    </View>
  );
}

export function ReportList({ rows, label }: { rows: readonly ReportListRow[]; label: string }) {
  const t = useTheme();
  if (t.layout === 'phone') {
    return (
      <Group label={label} inset={ICON_INSET}>
        {rows.map((r) => (
          <ReportRow key={r.id} r={r} />
        ))}
      </Group>
    );
  }
  return (
    <Card padding={space[2]}>
      <View role="list" aria-label={label}>
        {rows.map((r) => (
          <ReportRow key={r.id} r={r} />
        ))}
      </View>
    </Card>
  );
}

/** One schedule: its next date, its dates gone by with no report sent, and whether its confirming manager has left. */
function RuleCard({ rule }: { rule: ReportRule }) {
  const t = useTheme();
  const w = t.m.reports.page;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshReports();
  const confirm = useMutation({
    mutationFn: () => client.reports.confirmAgain.mutate({ id: rule.id, version: rule.version }),
    onSuccess: () => refresh(),
    onError: (e) => toast.error(reportsErrorText(t, e)),
  });
  const what = interpolate(w.ruleFor, { kind: reportKindName(t.locale, rule.kind), audience: rule.party ?? audienceName(t.locale, rule.kind === 'client_progress' ? 'client' : 'sponsor') });
  return (
    <View role="listitem" style={{ gap: space[2], paddingVertical: space[3], paddingHorizontal: space[4] }}>
      <Text variant="body" weight="500" autoDirection>
        {rule.label}
      </Text>
      <Text variant="footnote" tone="muted">
        {rule.next ? interpolate(w.scheduledRow, { label: what, date: day(t.locale, rule.next) }) : interpolate(w.scheduledNone, { label: what })}
      </Text>
      {rule.late.map((on) => (
        <View key={on} style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <Status tone="red" label={w.late} />
          <Text variant="footnote" tone="danger">
            {interpolate(w.lateRow, { label: rule.label, date: day(t.locale, on) })}
          </Text>
        </View>
      ))}
      {rule.skipped ? <Notice tone="warning" action={<Button label={w.confirmAgain} size="small" loading={confirm.isPending} onPress={() => confirm.mutate()} />}>{w.ruleSkipped}</Notice> : null}
    </View>
  );
}

/**
 * The reports timeline (docs/design-system.md section 14.4): sent reports as ink dots, those prepared
 * and waiting as rings, scheduled ones as muted rings, a report due and unsent red with "Late". A
 * report's dot opens it.
 */
export function ReportsTimeline({ marks, today, title, summary }: { marks: ReturnType<typeof timelineMarks>; today: string; title: string; summary: string }) {
  const t = useTheme();
  const router = useRouter();
  const w = t.m.reports;
  return (
    <View style={{ gap: space[3] }}>
      <Text variant="headline" level={2}>
        {title}
      </Text>
      <DateLine
        marks={marks.map((m) => ({ id: m.id, on: m.on, filled: m.filled, late: m.late, label: `${m.label} · ${day(t.locale, m.on)}${m.late ? ` · ${w.page.late}` : ''}` }))}
        today={today}
        title={title}
        summary={summary}
        onOpen={(id) => {
          if (!id.includes(':')) router.push(`/report/reports/${id}`);
        }}
      />
    </View>
  );
}

export function ReportsScreen() {
  const t = useTheme();
  const w = t.m.reports;
  const router = useRouter();
  const manages = useManages();
  const readsCustom = useReadsCustomReports();
  const params = useLocalSearchParams<{ view?: string; new?: string }>();
  // The managers have every view; everyone else the sent reports, and the custom reports where they read them.
  const offered: Shown[] = [...(manages ? (['drafts', 'scheduled'] as const) : []), 'sent', ...(readsCustom ? (['custom'] as const) : [])];
  const view: Shown = offered.find((v) => v === params.view) ?? offered[0]!;
  const [creating, setCreating] = useState(params.new === '1');
  const list = useReportsList(view === 'custom' ? 'sent' : view);
  // The timeline draws every report and schedule, whichever view is open.
  const drafts = useReportsList('drafts', manages);
  const sent = useReportsList('sent');
  if (list.isPending || sent.isPending) return <PageSkeleton rows={3} />;
  if (!list.data || !sent.data) return <ErrorState message={reportsErrorText(t, list.error ?? sent.error)} onRetry={() => void list.refetch()} />;
  const counts = list.data.counts;
  const n = (x: number) => formatNumber(t.locale, x);
  const sentence = manages ? interpolate(w.page.sentence, { sent: n(counts.sent), waiting: n(counts.waiting), scheduled: n(counts.scheduled) }) : pluralise(t.locale, w.page.sentenceReader, counts.sent);
  const marks = timelineMarks([...(drafts.data?.reports ?? []), ...sent.data.reports], drafts.data?.rules ?? []);
  const late = marks.filter((m) => m.late).length;
  const title = late > 0 ? pluralise(t.locale, w.page.timelineTitle, late) : w.page.timelineNoneLate;
  const summary = interpolate(w.page.timelineSummary, { sent: n(counts.sent), waiting: n(counts.waiting), scheduled: n(counts.scheduled) });
  const views = offered.map((v) => ({ value: v, label: w.page.views[v] }));
  const reports = list.data.reports;
  const rules = list.data.rules;
  return (
    <View>
      <PageHeader
        title={w.page.title}
        // On the Custom view, asking Deputy is the one main action, so "New report" waits beside the title as a plain button.
        main={manages && view !== 'custom' ? { label: w.page.newReport, icon: PlusIcon, onPress: () => setCreating(true) } : undefined}
        action={manages && view === 'custom' ? <Button label={w.page.newReport} icon={PlusIcon} onPress={() => setCreating(true)} /> : undefined}
      />
      <View style={{ gap: space[5] }}>
        <Text variant="title2" level={2} testID="reports-sentence">
          {sentence}
        </Text>
        {marks.length > 0 ? (
          <Card padding={t.layout === 'phone' ? space[5] : space[6]}>
            <ReportsTimeline marks={marks} today={list.data.today} title={title} summary={summary} />
          </Card>
        ) : null}
        {offered.length > 1 ? <Segmented label={w.page.viewsLabel} value={view} segments={views} onChange={(v) => router.setParams({ view: v === offered[0] ? undefined : v })} views /> : null}
        {view === 'custom' ? (
          <CustomReports />
        ) : view === 'scheduled' ? (
          rules.length === 0 ? (
            <EmptyState icon={NotepadIcon} title={w.page.emptyScheduledTitle} body={w.page.emptyScheduledBody} />
          ) : (
            <Card padding={space[2]}>
              <View role="list" aria-label={w.page.views.scheduled}>
                {rules.map((rule) => (
                  <RuleCard key={rule.id} rule={rule} />
                ))}
              </View>
            </Card>
          )
        ) : reports.length === 0 ? (
          view === 'drafts' ? (
            <EmptyState icon={NotepadIcon} title={w.page.emptyDraftsTitle} body={w.page.emptyDraftsBody} />
          ) : (
            <EmptyState icon={NotepadIcon} title={w.page.emptySentTitle} body={w.page.emptySentBody} />
          )
        ) : (
          <ReportList rows={[...reports].sort((a, b) => Number(b.late) - Number(a.late))} label={w.page.views[view]} />
        )}
        {view === 'sent' && list.data.others.length > 0 ? (
          <View style={{ gap: space[2] }}>
            <Text variant="title2" level={2}>
              {w.page.otherDocuments}
            </Text>
            <Card padding={space[2]}>
              <View role="list" aria-label={w.page.otherDocuments}>
                {list.data.others.map((o) => (
                  <View key={o.id} role="listitem">
                    <ListRow
                      leading={<Icon icon={FileTextIcon} size={20} color={t.c.inkMuted} />}
                      title={o.title}
                      subtitle={[o.party, interpolate(t.m.reports.report.sentOn, { date: day(t.locale, o.sentOn) })].filter(Boolean).join(' · ')}
                      href={o.changeRequestId ? `/plan/scope/changes/${o.changeRequestId}` : `/plan/documents/outgoing/${o.id}`}
                    />
                  </View>
                ))}
              </View>
            </Card>
          </View>
        ) : null}
      </View>
      {manages && creating ? <NewReportSheet onClose={() => setCreating(false)} onCreated={(id) => router.push(`/report/reports/${id}`)} /> : null}
    </View>
  );
}
