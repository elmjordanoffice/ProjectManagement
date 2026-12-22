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
import { useState, type ReactNode } from 'react';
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
  registerLines,
  updatedLine,
  whoToAsk,
  workedOutLine,
} from '@almodeer/i18n';
import { projectIdentity, space } from '@almodeer/tokens';
import { ORG_PAGE_HREF, organisationPages } from '../organisation/pages';
import { useSession } from '../state/session';
import { rowFinish } from '../status/words';
import { useTheme } from '../theme/ThemeProvider';
import { Bento, BentoItem, Button, Card, Dot, EmptyState, ErrorState, PageBack, PageHeader, Skeleton, Tag, Text } from '../ui';
import { ArrowRightIcon, BuildingsIcon, StackIcon } from '../ui/icons';
import { PartsBar } from '../visuals/PartsBar';
import { usePortfolioProject, type PortfolioProject } from './data';

function Block({ title, children, testID, titleTestID }: { title: string; children: ReactNode; testID?: string; titleTestID?: string }) {
  const t = useTheme();
  return (
    <Card padding={t.layout === 'phone' ? space[4] : space[5]}>
      <View style={{ gap: space[3] }} testID={testID}>
        <Text variant="headline" level={2} testID={titleTestID}>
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
    { key: 'atRisk' as const, count: d.atRisk, role: 'amber' as const, label: interpolate(w.part, { word: w.atRisk, count: n(d.atRisk) }) },
    { key: 'late' as const, count: d.late, role: 'red' as const, label: interpolate(w.part, { word: w.late, count: n(d.late) }) },
  ];
  // Titled with its answer, as every visual is (Phase 5's screen review); the visual's name is its accessible name.
  return (
    <Block title={title} titleTestID="commitments-title" testID="portfolio-commitments">
      {/* With no commitment yet, its title says so, with nothing to draw or count. */}
      {d.open + d.done > 0 ? (
        <>
          <PartsBar parts={parts} title={`${w.name}. ${title}`} summary={commitmentsSummary(t.locale, d)} />
          <Text variant="footnote" tone="muted">
            {w.basis}
          </Text>
        </>
      ) : null}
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

/**
 * The page's body (Phase 5's screen review): the sentence with "Last changed" alone under it, the visual of
 * commitments by their dates, and three blocks, the rest under "Show more". In Closing the three are
 * closure, benefits and the register entries; otherwise the register entries, decisions and benefits.
 */
function Body({ data }: { data: PortfolioProject }) {
  const t = useTheme();
  const session = useSession();
  const [more, setMore] = useState(false);
  const p = t.m.portfolio.project;
  const row = data.row;
  const counts = row.counts;
  const { shown, doneDays } = rowFinish(row);
  const canOpen = session.projects.some((x) => x.id === row.id);
  const decisions = counts ? (
    <Block title={p.decisions.title} testID="portfolio-decisions">
      <Text variant="body">{decisionsLine(t.locale, counts.decisionsOpen, counts.decisionsPastDecideBy)}</Text>
    </Block>
  ) : null;
  const stage = counts ? (
    <Block title={p.stage.title} testID="portfolio-stage">
      <Text variant="body">
        {counts.readyTotal > 0
          ? interpolate(p.stage.line, { stage: t.m.stages[row.stage], ready: formatNumber(t.locale, counts.readyNow), total: formatNumber(t.locale, counts.readyTotal) })
          : interpolate(p.stage.noItems, { stage: t.m.stages[row.stage] })}
      </Text>
    </Block>
  ) : null;
  const ask = (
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
  );
  // Closure shows in Closing, or once a pack is sent (section 6.3).
  const closing = !!counts && (row.stage === 'closing' || counts.packsSent > 0);
  const blocks: { key: string; node: ReactNode }[] = counts
    ? row.stage === 'closing'
      ? [
          { key: 'closure', node: <Closure data={data} /> },
          { key: 'benefits', node: <Benefits data={data} /> },
          { key: 'registers', node: <Registers data={data} /> },
          { key: 'decisions', node: decisions },
          { key: 'budget', node: <Budget data={data} /> },
          { key: 'stage', node: stage },
          { key: 'ask', node: ask },
        ]
      : [
          { key: 'registers', node: <Registers data={data} /> },
          { key: 'decisions', node: decisions },
          { key: 'benefits', node: <Benefits data={data} /> },
          ...(closing ? [{ key: 'closure', node: <Closure data={data} /> }] : []),
          { key: 'budget', node: <Budget data={data} /> },
          { key: 'stage', node: stage },
          { key: 'ask', node: ask },
        ]
    : [
        { key: 'benefits', node: <Benefits data={data} /> },
        { key: 'ask', node: ask },
      ];
  const FIRST = 3;
  const visible = more ? blocks : blocks.slice(0, FIRST);
  return (
    <View style={{ gap: space[5] }}>
      <View style={{ gap: space[2] }}>
        <Text variant={t.layout === 'phone' ? 'body' : 'headline'} weight="400" testID="portfolio-project-sentence">
          {row.needsManager ? t.m.portfolio.finish.waits : projectSentence(t.locale, { ...row, status: shown, doneDays })}
        </Text>
        {/* The sentence says the status and since when; under it, only when it was worked out. */}
        {row.updated ? (
          <Text variant="caption" weight="500" tone="muted" tabular testID="portfolio-status">
            {updatedLine(t.locale, row.updated.at, row.timeZone, row.updated.on)}
          </Text>
        ) : null}
      </View>
      {row.figuresFailed ? (
        <Text variant="body" tone="muted" testID="portfolio-project-failed">
          {t.m.portfolio.finish.failed}
        </Text>
      ) : null}
      {counts ? <Commitments data={data} /> : null}
      <Bento minColumn={340} max={2}>
        {visible.map((b) => (
          <BentoItem key={b.key}>{b.node}</BentoItem>
        ))}
      </Bento>
      {blocks.length > FIRST ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Button label={more ? p.less : p.more} variant="quiet" aria-expanded={more} onPress={() => setMore(!more)} testID="portfolio-more" />
        </View>
      ) : null}
      {row.workedOut ? (
        <Text variant="footnote" tone="muted" tabular testID="portfolio-worked-out">
          {workedOutLine(t.locale, row.workedOut.at, row.timeZone, row.workedOut.on)}
        </Text>
      ) : null}
    </View>
  );
}

/** While the page loads: its sentence, the commitments' card with its bar, and three blocks, as the page is laid out. */
function Loading() {
  const t = useTheme();
  const pad = t.layout === 'phone' ? space[4] : space[5];
  const card = (key: number) => (
    <BentoItem key={key}>
      <Card padding={pad}>
        <View style={{ gap: space[3] }}>
          <Skeleton width="45%" height={18} />
          <Skeleton width="85%" height={14} />
          <Skeleton width="60%" height={14} />
        </View>
      </Card>
    </BentoItem>
  );
  return (
    <View aria-busy aria-label={t.m.common.loading} role="progressbar" style={{ gap: space[5] }}>
      <View style={{ gap: space[2] }}>
        <Skeleton width="90%" height={22} />
        <Skeleton width="55%" height={22} />
        <Skeleton width={180} height={12} />
      </View>
      <Card padding={pad}>
        <View style={{ gap: space[3] }}>
          <Skeleton width="65%" height={18} />
          <Skeleton height={14} round={7} />
          <Skeleton width="80%" height={12} />
        </View>
      </Card>
      <Bento minColumn={340} max={2}>
        {[0, 1, 2].map(card)}
      </Bento>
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
  if (!organisationPages(session.orgRole).includes('projects')) return <EmptyState icon={BuildingsIcon} title={w.title} body={t.m.portfolio.leadersOnly} />;
  const back = <PageBack label={w.pages.projects} onPress={() => router.navigate(ORG_PAGE_HREF.projects as Href)} style={{ marginBottom: space[2] }} />;
  if (query.isPending) {
    return (
      <View>
        {back}
        <Skeleton width={240} height={34} round={8} />
        <View style={{ height: space[5] }} />
        <Loading />
      </View>
    );
  }
  if (!query.data) {
    const missing = query.error?.data?.code === 'NOT_FOUND';
    return (
      <View>
        {back}
        {missing ? <EmptyState icon={StackIcon} title={t.m.portfolio.project.notFoundTitle} body={t.m.portfolio.project.notFound} /> : <ErrorState message={t.m.portfolio.project.error} onRetry={() => void query.refetch()} detail={query.error?.message} />}
      </View>
    );
  }
  const row = query.data.row;
  return (
    <View style={{ width: '100%' }}>
      {back}
      <PageHeader eyebrow={w.pages.projects} title={row.name} />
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
