/**
 * The sponsor's home (docs/reports-and-sponsor.md section 11; docs/design-system.md section 14.4):
 * the sponsor never needs to ask "where are we?". Its blocks, in this order, on every width and for
 * screen readers alike: the status with its note; the milestones done and next; budget spent against
 * work done; the top three risks; what the project manager needs from the sponsor, each answered
 * with a one-line reason; and "Since you last looked", whose questions open block 5. It edits
 * nothing, draws no health ring and holds no one's check-in or confidence.
 *
 * Phone first: one column, the status, its note and the milestone track above the fold. Tablet: the
 * status and note across the top, then two columns. Desktop: the status and note across the top, the
 * milestone track at full width, budget and risks side by side, then what the project manager needs.
 * "Since you last looked" follows at full width on every one.
 *
 * The project manager and the co-manager see exactly this on Report → What the sponsor sees, from
 * the same functions, with the sponsor's buttons inert and labelled as the sponsor's view. Its sixth
 * block is the manager's own list, kept by their own visits, and says so.
 */
import { useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { View } from 'react-native';
import { IMPACT_WORDS, LIKELIHOOD_WORDS } from '@almodeer/domain';
import { askCaption, chancesLine, contractSource, formatDate, interpolate, milestonesTitle, needsHeading, needsLine, pluralise, releaseMilestoneLine, releaseNameOf, riskLines, sponsorStatusSentence } from '@almodeer/i18n';
import type { RiskRating } from '@almodeer/domain';
import { space } from '@almodeer/tokens';
import { clauseOf } from '../overview/answers';
import { mapRisks } from '../registers/compute';
import { useQuery } from '@tanstack/react-query';
import { useTRPC } from '../lib/trpc';
import { ratingWord } from '../registers/words';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { SinceList } from '../since/SinceList';
import type { SinceTargetView } from '../since/lines';
import { Button, Card, ErrorState, PageSkeleton, Skeleton, Status, Text } from '../ui';
import { MilestoneTrack, RiskMap } from '../visuals';
import { AnswerSheet } from './AnswerSheet';
import { BudgetCard, ForecastMethod } from './Cards';
import { useCommentThread } from './Comments';
import { useSponsorHome, type SponsorAsk, type SponsorHome } from './data';
import { StatusBlock } from './StatusBlock';
import { milestoneRows, topRisks } from './words';
import { SponsorDueRows, useSponsorDue, type SponsorDue } from '../benefits/DueCards';

/**
 * One block in its card, as tall as what it holds. `grow` stretches it to its neighbour's height where
 * two blocks sit side by side (budget and risks on a desktop); in a column a block never stretches or
 * shrinks, so a short block is not padded out and a long one is never cut.
 */
function Block({ heading, children, testID, id, grow = false }: { heading: string; children: ReactNode; testID?: string; id?: string; grow?: boolean }) {
  const t = useTheme();
  return (
    <Card padding={t.layout === 'phone' ? space[5] : space[6]} style={grow ? { flex: 1 } : undefined}>
      <View style={{ gap: space[3] }} testID={testID} nativeID={id}>
        <Text variant="headline" level={2}>
          {heading}
        </Text>
        {children}
      </View>
    </Card>
  );
}

/**
 * Block 2: the milestone track with milestones only, titled by the milestone that matters most, then
 * the last two done and the next two. A milestone a release delivers shows that release's progress
 * and likely date in place of its own lines (docs/delivery-and-agile.md section 17.3): "First release
 * accepted · Release 1, 60 of 96 points · likely 22 Apr · due 29 Apr".
 */
function Milestones({ home }: { home: SponsorHome }) {
  const t = useTheme();
  const m = t.m.sponsor.home.milestones;
  const title = milestonesTitle(t.locale, home.milestones);
  const { done, next } = milestoneRows(home.milestones);
  const date = (d: string) => formatDate(t.locale, d, 'long');
  const contract = home.status.forecast?.contract ?? null;
  const releases = home.status.forecast?.agile?.releases ?? [];
  const releaseOf = (x: { id: string; done: boolean; due: string | null }) => (x.done || !x.due ? undefined : releases.find((r) => r.milestoneId === x.id && r.likely !== null));
  return (
    <Block heading={t.m.sponsor.home.blocks.milestones} testID="sponsor-milestones">
      <Text variant="headline" weight="500" testID="sponsor-milestones-title">
        {title}
      </Text>
      {home.milestones.length > 0 ? (
        <>
          <MilestoneTrack
            // A milestone done is drawn on the day it was done; one done with no day recorded is left off the track, never drawn on a planned date.
            milestones={home.milestones
              .filter((x) => !x.done || x.doneOn)
              .map((x) => ({ id: x.id, name: x.name, date: x.done ? x.doneOn! : x.expected!, due: x.due, done: x.done, late: x.late, expectedAfter: x.expectedAfter, key: x.key }))}
            today={home.today}
            contractDate={contract?.date ?? null}
            contractClause={clauseOf(contract?.source)}
            title={title}
            dates="expected"
          />
          <View style={{ gap: space[2] }}>
            {done.length === 0 ? (
              <Text variant="footnote" tone="muted">
                {m.noneDone}
              </Text>
            ) : null}
            {[...done, ...next].map((x) => {
              const release = releaseOf(x);
              if (release)
                return (
                  <View key={x.id} style={{ gap: 2 }} testID="sponsor-milestone">
                    <Text variant="body" weight="500" tabular>
                      {releaseMilestoneLine(t.locale, { milestone: x.name, release: releaseNameOf(t.locale, release), unit: release.unit, done: release.done, scope: release.scope, likely: release.likely, due: x.due! })}
                    </Text>
                    {x.late ? <Status tone="red" label={m.lateWord} /> : x.expectedAfter ? <Status tone="amber" label={m.expectedAfterWord} /> : null}
                  </View>
                );
              return (
                <View key={x.id} style={{ gap: 2 }} testID="sponsor-milestone">
                  <Text variant="body" weight="500" autoDirection>
                    {x.name}
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space[3], rowGap: 2, alignItems: 'center' }}>
                    {x.done && x.doneOn ? (
                      <Text variant="footnote" tone="muted" tabular>
                        {interpolate(m.done, { date: date(x.doneOn) })}
                      </Text>
                    ) : null}
                    {!x.done && x.due ? (
                      <Text variant="footnote" tone="muted" tabular>
                        {interpolate(m.due, { date: x.source ? `${date(x.due)} (${contractSource(t.locale, x.source)})` : date(x.due) })}
                      </Text>
                    ) : null}
                    {!x.done && x.expected ? (
                      <Text variant="footnote" tone="muted" tabular>
                        {interpolate(m.expected, { date: date(x.expected) })}
                      </Text>
                    ) : null}
                    {x.late ? <Status tone="red" label={m.lateWord} /> : x.expectedAfter ? <Status tone="amber" label={m.expectedAfterWord} /> : null}
                  </View>
                </View>
              );
            })}
          </View>
        </>
      ) : null}
    </Block>
  );
}

/** Block 4: the three confirmed open risks that matter most, numbered on the risk map. */
function Risks({ projectId }: { projectId: string }) {
  const t = useTheme();
  const trpc = useTRPC();
  const r = t.m.sponsor.home.risks;
  const p = t.m.registerPages;
  const entries = useQuery(trpc.registers.entries.queryOptions({ projectId, view: 'risks' }));
  const grid: 3 | 5 = t.layout === 'phone' ? 3 : 5;
  if (entries.isPending) return <Skeleton height={120} />;
  const confirmed = (entries.data?.entries ?? []).filter((e) => e.kind === 'risk' && e.state === 'confirmed');
  const top = topRisks(confirmed);
  const { placed } = mapRisks(confirmed, grid);
  return (
    <>
      {confirmed.length === 0 ? (
        <Text variant="body" testID="sponsor-risks-none">
          {r.noneConfirmed}
        </Text>
      ) : top.length === 0 ? (
        <Text variant="body">{r.noneOpen}</Text>
      ) : (
        <>
          <RiskMap
            risks={placed}
            scale={5}
            top={top.map((e) => e.id)}
            title={pluralise(t.locale, r.mapTitle, confirmed.filter((e) => e.open).length)}
            words={{ likelihood: LIKELIHOOD_WORDS.map((x) => p.likelihood[x]), impact: IMPACT_WORDS.map((x) => p.impact[x]) }}
          />
          <View role="list" style={{ gap: space[3] }}>
            {top.map((e, i) => {
              const lines = riskLinesFor(t, e);
              return (
                <View key={e.id} role="listitem" style={{ flexDirection: 'row', gap: space[3] }}>
                  <Text variant="body" weight="600" tabular>
                    {`${i + 1}.`}
                  </Text>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="body" weight="500" autoDirection>
                      {e.title}
                    </Text>
                    <Text variant="footnote" tone="muted">
                      {`${lines.rating} ${lines.line}`}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </>
      )}
    </>
  );
}

/** One risk's rating, and its owner and review date, in the words of section 11.1. */
function riskLinesFor(t: ReturnType<typeof useTheme>, e: { fields: Record<string, unknown>; owner?: { name: string; onProject: boolean } | null; reviewOn: string | null }) {
  const w = { m: t.m, locale: t.locale };
  const likelihood = ratingWord(w, 'likelihood', (e.fields.likelihood ?? null) as RiskRating | null);
  const impact = ratingWord(w, 'impact', (e.fields.impact ?? null) as RiskRating | null);
  const hasResponse = typeof e.fields.response === 'string' && e.fields.response.trim() !== '';
  return riskLines(t.locale, { likelihood, impact, owner: e.owner?.onProject ? e.owner.name : null, reviewOn: e.reviewOn, hasResponse });
}

/** Where blocks 1, 3 and 5 start, for a line of "Since you last looked" to bring its block into view. */
const STATUS_ID = 'sponsor-status';
const BUDGET_ID = 'sponsor-budget';
const NEEDS_ID = 'what-the-project-manager-needs';

/** Block 5: what the project manager needs from the sponsor, earliest "decide by" date first. */
function Needs({ home, preview, anchor, due }: { home: SponsorHome; preview: boolean; anchor: RefObject<ComponentRef<typeof View> | null>; due: readonly SponsorDue[] }) {
  const t = useTheme();
  const a = t.m.sponsor.home.asks;
  const [open, setOpen] = useState<SponsorAsk | null>(null);
  return (
    <View ref={anchor} nativeID={NEEDS_ID}>
      <Block heading={needsHeading(t.locale, home.managerName)} testID="sponsor-needs">
        {home.asks.length === 0 && due.length === 0 ? (
          <Text variant="body">{a.nothing}</Text>
        ) : (
          <View role="list" style={{ gap: space[5] }}>
            {home.asks.map((ask, i) => {
              const caption = askCaption(t.locale, ask);
              return (
                <View key={ask.id} role="listitem" style={{ gap: space[2] }} testID="sponsor-ask">
                  <Text variant="caption" weight="500" tone="muted">
                    {caption.kind}
                    {caption.date ? ' · ' : ''}
                    {caption.date ? (
                      <Text variant="caption" weight="500" tone={ask.late ? 'danger' : 'muted'}>
                        {caption.date}
                      </Text>
                    ) : null}
                  </Text>
                  <Text variant="body" weight="500" autoDirection>
                    {ask.question}
                  </Text>
                  {ask.why ? (
                    <Text variant="footnote" tone="muted" autoDirection>
                      {ask.why}
                    </Text>
                  ) : null}
                  <View style={{ alignItems: 'flex-start' }}>
                    <Button
                      label={ask.asks === 'approve' ? a.buttons.approve : a.buttons.decide}
                      variant={i === 0 ? 'primary' : 'secondary'}
                      disabled={preview}
                      onPress={() => setOpen(ask)}
                    />
                  </View>
                </View>
              );
            })}
            {/* Phase 5b: the values due of the benefits the sponsor owns, which the project manager relies on them for (E123, E124). */}
            <SponsorDueRows due={due} preview={preview} first={home.asks.length === 0} />
          </View>
        )}
      </Block>
      {preview ? null : <AnswerSheet ask={open} managerName={home.managerName} onClose={() => setOpen(null)} />}
    </View>
  );
}

/** The blocks of one project's home, laid out for the width it has. */
export function SponsorHomeView({ projectId, preview }: { projectId: string; preview: boolean }) {
  const t = useTheme();
  const { projectRole } = useSession();
  const home = useSponsorHome(projectId);
  const due = useSponsorDue(projectId, preview, home.data?.sponsorName ?? null);
  const needs = useRef<ComponentRef<typeof View> | null>(null);
  const snapshot = home.data?.status.snapshotId ?? null;
  const thread = useCommentThread(snapshot ? { projectId, subjectType: 'status_snapshot', subjectId: snapshot, readers: { kind: 'status' } } : null, home.data?.status.timeZone);
  if (home.isPending) return <PageSkeleton rows={4} />;
  if (!home.data) return <ErrorState onRetry={() => void home.refetch()} detail={home.error?.message} />;
  const h = home.data;
  const phone = t.layout === 'phone';
  const desktop = t.layout === 'desktop';
  const waiting = h.asks.length + due.length;
  const jump = () => (needs.current as unknown as { scrollIntoView?: (o: object) => void } | null)?.scrollIntoView?.({ block: 'start', behavior: t.prefs.reduceMotion ? 'auto' : 'smooth' });
  const status = (
    <View nativeID={STATUS_ID}>
      <StatusBlock
        view={h.status}
        heading={t.m.sponsor.home.blocks.status}
        sentence={sponsorStatusSentence(t.locale, h.status.shown, h.status.forecast)}
        canWrite={preview && projectRole === 'manager'}
        underSentence={
          // The forecast's chances directly under the status sentence, the same line every reader of the forecast reads (docs/foresight.md section 5.2).
          h.status.forecast?.chances && chancesLine(t.locale, h.status.forecast.chances) ? (
            <Text variant="body" testID="sponsor-chances">
              {chancesLine(t.locale, h.status.forecast.chances)}
            </Text>
          ) : undefined
        }
        beneath={
          <>
            {/* Its basis one tap away, beside the status's own buttons. */}
            {h.status.forecast?.chances && chancesLine(t.locale, h.status.forecast.chances) ? <ForecastMethod forecast={h.status.forecast} /> : null}
            {waiting > 0 ? (
              <View style={{ alignItems: 'flex-start' }}>
                <Button label={needsLine(t.locale, h.managerName, waiting)} variant="quiet" size="small" onPress={jump} />
              </View>
            ) : null}
          </>
        }
        comments={thread}
      />
    </View>
  );
  const milestones = <Milestones home={h} />;
  const budget = (grow = false) => (
    <Block heading={t.m.sponsor.home.blocks.budget} testID="sponsor-budget" id={BUDGET_ID} grow={grow}>
      <BudgetCard budget={h.budget} reader="sponsor" bare />
    </Block>
  );
  const risks = (grow = false) => (
    <Block heading={t.m.sponsor.home.blocks.risks} testID="sponsor-risks" grow={grow}>
      <Risks projectId={projectId} />
    </Block>
  );
  const asks = <Needs home={h} preview={preview} anchor={needs} due={due} />;
  // The status and the budget open their blocks here, and a question still waiting opens where it is answered, in block 5; anything else opens in its usual place.
  const openHere = (target: SinceTargetView) => {
    if ('status' in target) return { seek: STATUS_ID };
    if ('budget' in target) return { seek: BUDGET_ID };
    if ('decision' in target && h.asks.some((a) => a.id === target.decision)) return { seek: NEEDS_ID };
    return null;
  };
  const since = <SinceList projectId={projectId} space="sponsor_home" previewOf={preview ? (h.sponsorName ?? undefined) : undefined} open={openHere} />;
  const gap = phone ? space[4] : space[5];
  return (
    <View style={{ gap }} testID="sponsor-home">
      {status}
      {phone ? (
        <>
          {milestones}
          {budget()}
          {risks()}
          {asks}
          {since}
        </>
      ) : desktop ? (
        <>
          {milestones}
          <View style={{ flexDirection: 'row', gap, alignItems: 'stretch' }}>
            {budget(true)}
            {risks(true)}
          </View>
          {asks}
          {since}
        </>
      ) : (
        <>
          <View style={{ flexDirection: 'row', gap, alignItems: 'flex-start' }}>
            <View style={{ flex: 1, gap }}>
              {milestones}
              {budget()}
            </View>
            <View style={{ flex: 1, gap }}>
              {risks()}
              {asks}
            </View>
          </View>
          {since}
        </>
      )}
    </View>
  );
}

