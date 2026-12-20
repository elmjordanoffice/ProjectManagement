/**
 * A project in the portfolio (docs/closure-and-portfolio.md section 6.3; decision E126), for the
 * organisation's owners, admins and portfolio leads: "How is this project doing, in counts?" Its
 * sentence answers first, with the status word and its finish against its contract date; then the
 * status's since and updated; commitments by their dates, drawn as the sponsor reads them, from dated
 * reasons only; the confirmed register entries as counts; the open decisions; the budget's three totals
 * as the sponsor reads them; the stage and its readiness; closure work and the closure packs sent, as
 * counts, in Closing or once a pack is sent; its benefits counted by state (Phase 5's join); and who to
 * ask, the project manager, the one person the portfolio names, with "Open the project". Nothing on it
 * names an entry, a commitment, a decision, a benefit, a pack's party or anyone else. A project with no
 * project manager reads "Figures wait for a project manager."
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { datedCommitments } from '@almodeer/domain';
import {
  closureLines,
  commitmentsSummary,
  commitmentsTitle,
  decisionsLine,
  formatNumber,
  interpolate,
  moneyText,
  portfolioBenefitsLine,
  projectSentence,
  projectStatusWord,
  registerLines,
  sinceLine,
  updatedLine,
  whoToAsk,
  workedOutLine,
} from '@almodeer/i18n';
import { projectIdentity, space } from '@almodeer/tokens';
import { ORG_PAGE_HREF, organisationPages } from '../organisation/pages';
import { useSession } from '../state/session';
import { statusTone } from '../status/words';
import { useTheme } from '../theme/ThemeProvider';
import { Bento, BentoItem, Button, Card, Dot, EmptyState, ErrorState, PageBack, PageHeader, PageSkeleton, Status, Tag, Text } from '../ui';
import { ArrowRightIcon, BuildingsIcon, StackIcon } from '../ui/icons';
import { PartsBar } from '../visuals/PartsBar';
import { usePortfolioProject, type PortfolioProject } from './data';

function Block({ title, children, testID }: { title: string; children: ReactNode; testID?: string }) {
  const t = useTheme();
  return (
    <Card padding={t.layout === 'phone' ? space[4] : space[5]}>
      <View style={{ gap: space[3] }} testID={testID}>
        <Text variant="headline" level={2}>
          {title}
        </Text>
        {children}
      </View>
    </Card>
  );
}

/** A label and its value on one line, the value in tabular figures. */
function Fact({ label, value, tone }: { label: string; value: string; tone?: 'muted' }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space[3], flexWrap: 'wrap' }}>
      <Text variant="body" tone="muted">
        {label}
      </Text>
      <Text variant="body" weight="600" tabular tone={tone}>
        {value}
      </Text>
    </View>
  );
}

function Commitments({ data }: { data: PortfolioProject }) {
  const t = useTheme();
  const w = t.m.portfolio.project.commitments;
  const counts = data.row.counts!;
  const d = datedCommitments(counts);
  const title = commitmentsTitle(t.locale, d);
  const n = (x: number) => formatNumber(t.locale, x);
  const parts = [
    { key: 'done' as const, count: d.done, role: 'ink' as const, label: interpolate(w.part, { word: w.done, count: n(d.done) }) },
    { key: 'onTime' as const, count: d.onTime, role: 'inkMuted' as const, label: interpolate(w.part, { word: w.onTime, count: n(d.onTime) }) },
    { key: 'behind' as const, count: d.behind, role: 'amber' as const, label: interpolate(w.part, { word: w.behind, count: n(d.behind) }) },
    { key: 'late' as const, count: d.late, role: 'red' as const, label: interpolate(w.part, { word: w.late, count: n(d.late) }) },
  ];
  return (
    <Block title={w.name} testID="portfolio-commitments">
      <Text variant="body" testID="commitments-title">
        {title}
      </Text>
      {d.open + d.done > 0 ? <PartsBar parts={parts} title={title} summary={commitmentsSummary(t.locale, d)} /> : null}
      <Text variant="footnote" tone="muted">
        {w.basis}
      </Text>
    </Block>
  );
}

function Registers({ data }: { data: PortfolioProject }) {
  const t = useTheme();
  const w = t.m.portfolio.project.registers;
  const lines = registerLines(t.locale, data.row.counts!);
  return (
    <Block title={w.title} testID="portfolio-registers">
      {lines ? (
        <View style={{ gap: space[2] }}>
          {lines.map((l) => (
            <Fact key={l.kind} label={l.label} value={l.text} />
          ))}
        </View>
      ) : (
        <Text variant="body" tone="muted">
          {w.none}
        </Text>
      )}
    </Block>
  );
}

function Budget({ data }: { data: PortfolioProject }) {
  const t = useTheme();
  const w = t.m.portfolio.project.budget;
  const b = data.budget;
  return (
    <Block title={w.title} testID="portfolio-budget">
      {b ? (
        <View style={{ gap: space[2] }}>
          <Fact label={w.spent} value={moneyText(t.locale, b.spentMinor, b)} />
          <Fact label={w.workDone} value={moneyText(t.locale, b.workDoneMinor, b)} />
          <Fact label={w.forecast} value={b.forecastMinor === null ? w.tooEarly : moneyText(t.locale, b.forecastMinor, b)} tone={b.forecastMinor === null ? 'muted' : undefined} />
          <Text variant="footnote" tone="muted">
            {w.basis}
          </Text>
        </View>
      ) : (
        <Text variant="body" tone="muted">
          {w.none}
        </Text>
      )}
    </Block>
  );
}

/** Closure work and the closure packs sent, as counts (Phase 5's join): no party, date or person. */
function Closure({ data }: { data: PortfolioProject }) {
  const t = useTheme();
  const w = t.m.portfolio.project.closure;
  const lines = closureLines(t.locale, data.row.counts!);
  return (
    <Block title={w.title} testID="portfolio-closure">
      <View style={{ gap: space[2] }}>
        {lines.work ? <Fact label={w.work} value={lines.work} /> : null}
        <Fact label={w.packs} value={lines.packs} tone={data.row.counts!.packsSent === 0 ? 'muted' : undefined} />
        <Text variant="footnote" tone="muted">
          {w.basis}
        </Text>
      </View>
    </Block>
  );
}

/** Its confirmed benefits counted by state, the Benefits page's sentence (section 6.6): no title, value or owner. */
function Benefits({ data }: { data: PortfolioProject }) {
  const t = useTheme();
  const w = t.m.portfolio.project.benefits;
  const none = data.row.benefits.length === 0;
  return (
    <Block title={w.title} testID="portfolio-benefits">
      <Text variant="body" tone={none ? 'muted' : undefined}>
        {portfolioBenefitsLine(t.locale, data.row.benefits)}
      </Text>
      {none ? null : (
        <Text variant="footnote" tone="muted">
          {w.basis}
        </Text>
      )}
    </Block>
  );
}

function Body({ data }: { data: PortfolioProject }) {
  const t = useTheme();
  const session = useSession();
  const p = t.m.portfolio.project;
  const row = data.row;
  const counts = row.counts;
  const canOpen = session.projects.some((x) => x.id === row.id);
  return (
    <View style={{ gap: space[5] }}>
      <View style={{ gap: space[2] }}>
        <Text variant={t.layout === 'phone' ? 'body' : 'headline'} weight="400" testID="portfolio-project-sentence">
          {row.needsManager ? t.m.portfolio.finish.waits : projectSentence(t.locale, row)}
        </Text>
        {row.status && row.since ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: space[3], rowGap: space[1] }} testID="portfolio-status">
            <Status tone={statusTone(row.status)} label={projectStatusWord(t.locale, row.status)} />
            <Text variant="caption" weight="500" tone="muted">
              {sinceLine(t.locale, row.since)}
            </Text>
            {row.updated ? (
              <Text variant="caption" weight="500" tone="muted" tabular>
                {updatedLine(t.locale, row.updated.at, row.timeZone, row.updated.on)}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
      {counts ? (
        <Bento minColumn={340} max={2}>
          <BentoItem span={2}>
            <Commitments data={data} />
          </BentoItem>
          <BentoItem>
            <Registers data={data} />
          </BentoItem>
          <BentoItem>
            <Block title={p.decisions.title} testID="portfolio-decisions">
              <Text variant="body">{decisionsLine(t.locale, counts.decisionsOpen, counts.decisionsPastDecideBy)}</Text>
            </Block>
          </BentoItem>
          <BentoItem>
            <Budget data={data} />
          </BentoItem>
          <BentoItem>
            <Block title={p.stage.title} testID="portfolio-stage">
              <Text variant="body">
                {counts.readyTotal > 0
                  ? interpolate(p.stage.line, { stage: t.m.stages[row.stage], ready: formatNumber(t.locale, counts.readyNow), total: formatNumber(t.locale, counts.readyTotal) })
                  : interpolate(p.stage.noItems, { stage: t.m.stages[row.stage] })}
              </Text>
            </Block>
          </BentoItem>
          {/* Closure, in Closing or once a pack is sent (section 6.3). */}
          {row.stage === 'closing' || counts.packsSent > 0 ? (
            <BentoItem>
              <Closure data={data} />
            </BentoItem>
          ) : null}
          <BentoItem>
            <Benefits data={data} />
          </BentoItem>
        </Bento>
      ) : (
        <Benefits data={data} />
      )}
      <Block title={p.ask.title} testID="portfolio-ask">
        <View style={{ flexDirection: t.layout === 'phone' ? 'column' : 'row', alignItems: t.layout === 'phone' ? 'stretch' : 'center', gap: space[3] }}>
          <Text variant="body" style={{ flex: t.layout === 'phone' ? undefined : 1 }}>
            {data.manager ? whoToAsk(t.locale, data.manager) : p.ask.noManager}
          </Text>
          {canOpen ? (
            <Button
              label={p.ask.open}
              icon={ArrowRightIcon}
              iconDirectional
              // Opens on the project's Today, in the role they hold there: a leader with none reads it as the organisation's leaders do.
              onPress={() => session.setProject(row.id)}
            />
          ) : null}
        </View>
      </Block>
      {row.workedOut ? (
        <Text variant="footnote" tone="muted" tabular testID="portfolio-worked-out">
          {workedOutLine(t.locale, row.workedOut.at, row.timeZone, row.workedOut.on)}
        </Text>
      ) : null}
    </View>
  );
}

/** The page: who may read it, its loading, error and not-found states, and its title with the project's identity. */
export function PortfolioProjectPage({ projectId }: { projectId: string }) {
  const t = useTheme();
  const router = useRouter();
  const session = useSession();
  const query = usePortfolioProject(projectId, organisationPages(session.orgRole).includes('projects'));
  const w = t.m.projects.organisation;
  if (!organisationPages(session.orgRole).includes('projects')) return <EmptyState icon={BuildingsIcon} title={w.title} body={w.adminsOnly} />;
  const back = <PageBack label={w.pages.projects} onPress={() => router.navigate(ORG_PAGE_HREF.projects as Href)} style={{ marginBottom: space[2] }} />;
  if (query.isPending) {
    return (
      <View>
        {back}
        <PageSkeleton rows={4} />
      </View>
    );
  }
  if (!query.data) {
    const missing = query.error?.data?.code === 'NOT_FOUND';
    return (
      <View>
        {back}
        {missing ? <EmptyState icon={StackIcon} title={t.m.portfolio.project.notFoundTitle} body={t.m.portfolio.project.notFound} /> : <ErrorState message={t.m.portfolio.project.error} onRetry={() => void query.refetch()} />}
      </View>
    );
  }
  const row = query.data.row;
  return (
    <View style={{ width: '100%' }}>
      {back}
      <PageHeader eyebrow={t.m.portfolio.title} title={row.name} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], marginTop: -space[2], marginBottom: space[4], flexWrap: 'wrap' }}>
        <Dot color={projectIdentity(row.identity)} size={10} />
        <Tag label={row.code} lang="en" />
        {row.client ? (
          <Text variant="footnote" tone="muted" autoDirection>
            {row.client}
          </Text>
        ) : null}
        {row.needsManager ? <Tag label={w.projectList.needsManager} outline /> : null}
      </View>
      <Body data={query.data} />
    </View>
  );
}
