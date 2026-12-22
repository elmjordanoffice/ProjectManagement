/**
 * Report's home (docs/reports-and-sponsor.md section 4): "What do I tell people, and what do they
 * see?" One sentence, one visual, at most three things, then its pages, each with its own line. Its
 * eyebrow names the current stage, "Report · Stage 1 of 4 · Starting up", and opens Stages, where the
 * lifecycle track lives.
 *
 * - The managers read what the sponsor sees and what waits in the reports, over the seven health
 *   rings; then the reports, late ones first and those waiting for approval, with the reports
 *   timeline; the finish forecast; and budget against work done.
 * - A team member reads the project's status over the finish forecast, then the reports shared with
 *   the team, newest first, and the readiness items still missing for the current stage.
 * - An observer reads the status with the likely finish in its sentence, over the reports timeline
 *   of the reports shared with observers, then those reports, newest first, and the same readiness
 *   items.
 * - The sponsor, once a report has been sent to them, reads the status over the timeline of the
 *   reports sent to them, then those reports, newest first, and the readiness items.
 * - A client's or vendor's representative never reads the live status: they read how many reports
 *   have been sent to their party, over the timeline of those reports, then the reports, newest first.
 * The organisation's leaders without a project role have no home here: their Report opens on Stages.
 */
import { View } from 'react-native';
import { Redirect, useRouter, type Href } from 'expo-router';
import { STAGES, type ReadinessItem, type Stage } from '@almodeer/domain';
import { formatNumber, interpolate, partyReportsSentence, pluralise, reportEyebrow, reportsLine, reportStatusSentence, ringsShowMore, sponsorStatusSentence } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useReadiness } from '../plans/data';
import { useProject } from '../screens/hooks';
import { useNav, PAGE_HREF, type PageItem } from '../shell/nav';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Card, ErrorState, Group, GroupRow, ICON_INSET, PageSkeleton, PressLink, RowIcon, Skeleton, Text } from '../ui';
import { BudgetCard, ForecastCard } from './Cards';
import { useHealth, useManages, useReportHomeFacts, useSponsorHome, useStatus } from './data';
import { RingsCard } from './Health';
import { StatusLine } from './StatusBlock';
import { useReportsList } from '../reports/data';
import { timelineMarks } from '../reports/figures';
import { ReportList, ReportsTimeline } from '../reports/ReportsScreen';

/** A stage's readiness: how many of its items are ready, of those that apply. */
function readyOf(items: readonly ReadinessItem[]): { ready: number; total: number } {
  const counted = items.filter((i) => i.status !== 'not_applicable');
  return { ready: counted.filter((i) => i.status === 'ready').length, total: counted.length };
}

/** The readiness items still missing for the current stage, in the stage's order. */
function Missing({ stage }: { stage: Stage }) {
  const t = useTheme();
  const readiness = useReadiness();
  const lists = readiness.data?.visible ? readiness.data.lists : null;
  if (!lists) return null;
  const missing = (lists.find((l) => l.stage === stage)?.items ?? []).filter((i) => i.status === 'missing');
  const r = t.m.sponsor.report;
  return (
    <Card>
      <View style={{ gap: space[2] }} testID="report-missing">
        <Text variant="headline" level={2}>
          {interpolate(r.stillMissing, { stage: t.m.stages[stage] })}
        </Text>
        {missing.length === 0 ? (
          <Text variant="body">{interpolate(r.nothingMissing, { stage: t.m.stages[stage] })}</Text>
        ) : (
          <View role="list" style={{ gap: space[1] }}>
            {missing.map((i) => (
              <View key={i.key} role="listitem">
                <PressLink href={PAGE_HREF.stages} style={{ paddingVertical: space[1] }}>
                  <Text variant="body" tone="link">
                    {(t.m.readiness as Record<string, string>)[i.key] ?? i.key}
                  </Text>
                </PressLink>
              </View>
            ))}
          </View>
        )}
      </View>
    </Card>
  );
}

/**
 * The reports on Report's home (section 4.2): the managers' late ones first, then those waiting for
 * approval, under the timeline of every report and schedule; everyone else's, the reports sent or
 * shared to them, newest first, under their timeline where `timeline` asks for it. Nothing for a
 * reader who has none yet. With no report and no schedule at all, the managers' card names the next
 * step, scheduling a report from the communication plan, rather than repeat that none is scheduled.
 */
function ReportsThing({ manages, timeline }: { manages: boolean; timeline: boolean }) {
  const t = useTheme();
  const w = t.m.reports;
  const drafts = useReportsList('drafts', manages);
  const sent = useReportsList('sent');
  if (sent.isPending || (manages && drafts.isPending)) return <Skeleton height={140} />;
  if (!sent.data || (manages && !drafts.data)) return null;
  const waiting = manages ? drafts.data!.reports : [];
  const marks = timelineMarks([...waiting, ...sent.data.reports], manages ? drafts.data!.rules : []);
  if (!manages && sent.data.reports.length === 0) return null;
  const counts = (manages ? drafts.data! : sent.data).counts;
  const n = (x: number) => formatNumber(t.locale, x);
  if (manages && marks.length === 0) {
    return (
      <Card>
        <View style={{ gap: space[2], alignItems: 'flex-start' }} testID="report-reports">
          <Text variant="headline" level={2}>
            {w.page.scheduleFirst}
          </Text>
          <PressLink href="/plan/stakeholders?view=communication" style={{ paddingVertical: space[1] }}>
            <Text variant="body" tone="link">
              {w.page.scheduleFirstLink}
            </Text>
          </PressLink>
        </View>
      </Card>
    );
  }
  const late = marks.filter((m) => m.late).length;
  const title = manages ? (late > 0 ? pluralise(t.locale, w.page.timelineTitle, late) : w.page.timelineNoneLate) : pluralise(t.locale, w.page.sentenceReader, sent.data.reports.length);
  // Waiting for approval are the drafts; an approved report waits only to be sent.
  const summary = interpolate(w.page.timelineSummary, { sent: n(counts.sent), waiting: n(waiting.filter((r) => r.status === 'draft').length), scheduled: n(counts.scheduled) });
  // At most three, so the card stays one of the three things; Report → Reports holds them all.
  const rows = (manages ? [...waiting].sort((a, b) => Number(b.late) - Number(a.late)) : sent.data.reports).slice(0, 3);
  return (
    <Card>
      <View style={{ gap: space[3] }} testID="report-reports">
        {timeline && marks.length > 0 ? (
          <ReportsTimeline marks={marks} today={sent.data.today} title={title} summary={summary} />
        ) : (
          <Text variant="headline" level={2}>
            {title}
          </Text>
        )}
        {rows.length > 0 ? <ReportList rows={rows} label={w.page.title} /> : null}
      </View>
    </Card>
  );
}

/** Each page's line on Report's home: Health counts the rings needing attention, What the sponsor sees gives the sponsor's sentence, Stages its readiness. */
function usePageLines(): Partial<Record<PageItem['key'], string>> {
  const t = useTheme();
  const { project } = useSession();
  const manages = useManages();
  const health = useHealth(manages);
  const home = useSponsorHome(manages ? (project?.id ?? null) : null);
  const readiness = useReadiness();
  const p = useProject();
  const lines: Partial<Record<PageItem['key'], string>> = {};
  if (health.data) lines.health = ringsShowMore(t.locale, health.data.rings.filter((r) => r.attention > 0).length);
  if (home.data) lines.sponsorView = sponsorStatusSentence(t.locale, home.data.status.shown, home.data.status.forecast);
  const stage = p.data?.phase as Stage | undefined;
  const lists = readiness.data?.visible ? readiness.data.lists : null;
  if (stage && lists) {
    const { ready, total } = readyOf(lists.find((l) => l.stage === stage)?.items ?? []);
    lines.stages = interpolate(t.m.stagesPage.reportSentence, { stage: t.m.stages[stage], ready: formatNumber(t.locale, ready), total: formatNumber(t.locale, total) });
  }
  return lines;
}

export function ReportHome() {
  const t = useTheme();
  const router = useRouter();
  const { spaces } = useNav();
  const { projectRole } = useSession();
  const manages = useManages();
  const project = useProject();
  const status = useStatus();
  const facts = useReportHomeFacts();
  const health = useHealth(manages);
  const lines = usePageLines();
  const item = spaces.find((s) => s.key === 'report');
  if (!item) return <Redirect href={'/today' as Href} />;
  if (!item.home) return <Redirect href={item.href as Href} />;
  // Clients and vendors never read the live status: their sentence is what has been sent to their party.
  const guest = projectRole === 'client_rep' || projectRole === 'vendor_rep';
  const said = guest ? facts : status;
  if (project.isPending || said.isPending) return <PageSkeleton rows={3} />;
  if (!project.data || !said.data) return <ErrorState onRetry={() => void said.refetch()} detail={said.error?.message} />;
  const s = guest ? null : status.data;
  const stage = project.data.phase as Stage;
  const stageIndex = STAGES.indexOf(stage);
  const phone = t.layout === 'phone';
  const label = item.label(t.m);
  const eyebrow = reportEyebrow(t.locale, stageIndex + 1, t.m.stages[stage]);
  const observer = projectRole === 'observer';
  const sentence = [
    // A finished project's sentence is its finish, for every reader.
    s ? reportStatusSentence(t.locale, { status: s.shown, since: s.since, sponsor: manages ? s.sponsorName : null, forecast: observer || s.shown === 'finished' ? s.forecast : null }) : null,
    manages && facts.data?.kind === 'managers' ? reportsLine(t.locale, facts.data) : null,
    facts.data?.kind === 'party' ? partyReportsSentence(t.locale, facts.data) : null,
  ]
    .filter(Boolean)
    .join(' ');
  const eyebrowLink = (
    <PressLink href={PAGE_HREF.stages} style={{ alignSelf: 'flex-start' }} aria-label={eyebrow}>
      <Text variant="caption" weight="600" tone="link" style={t.locale === 'en' && !phone ? { textTransform: 'uppercase', letterSpacing: 0.9 } : undefined} testID="report-eyebrow">
        {eyebrow}
      </Text>
    </PressLink>
  );
  return (
    <View>
      <View style={{ gap: space[2], marginBottom: phone ? space[4] : space[6] }}>
        {phone ? null : eyebrowLink}
        <Text variant={phone ? 'largeTitle' : 'display'} level={1} display={!phone}>
          {label}
        </Text>
        {phone ? eyebrowLink : null}
      </View>
      <View style={{ gap: space[4], marginBottom: space[6] }}>
        <View style={{ gap: space[2] }}>
          <Text variant="title2" level={2} testID="report-sentence">
            {sentence}
          </Text>
          {/* Beside the status, as on every screen that shows it: its stone, "Since", "Last changed", "Why" and how it is set. */}
          {s ? <StatusLine view={s} /> : null}
        </View>
        {manages ? (
          health.data ? (
            <RingsCard rings={health.data.rings} money={health.data.money} reasons={false} />
          ) : (
            <Skeleton height={140} />
          )
        ) : projectRole === 'team' && s?.forecast ? (
          <ForecastCard forecast={s.forecast} reader="other" testID="report-forecast" />
        ) : null}
        {/* The managers' first thing; a team member's after their forecast; everyone else's visual, the timeline of the reports sent to them. */}
        <ReportsThing manages={manages} timeline={projectRole !== 'team'} />
        {manages && s?.forecast ? <ForecastCard forecast={s.forecast} reader="manager" testID="report-forecast" onContract={() => router.push('/plan/schedule' as Href)} /> : null}
        {manages && health.data?.budget ? <BudgetCard budget={health.data.budget} reader="manager" testID="report-budget" onSpent={() => router.push('/plan/budget' as Href)} /> : null}
        {!manages && !guest ? <Missing stage={stage} /> : null}
      </View>
      <Group label={interpolate(t.m.nav.pagesIn, { space: label })} inset={ICON_INSET}>
        {item.pages.map((page) => (
          // Each page's line is read whole: the sponsor's sentence and a page's own description run to several lines.
          <GroupRow key={page.key} title={page.label(t.m)} subtitle={lines[page.key] ?? page.line?.(t.m, t.locale, { approves: projectRole === 'manager' })} subtitleLines={5} leading={<RowIcon icon={page.icon} />} href={page.href} />
        ))}
      </Group>
    </View>
  );
}
