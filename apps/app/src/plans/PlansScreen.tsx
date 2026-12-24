import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { radius, space } from '@almodeer/tokens';
import { formatDate, formatNumber, interpolate, pluralise, type Locale } from '@almodeer/i18n';
import { completeSections, isRegisterPlan, PLAN_KINDS, PLAN_REGISTER, type PlanKind, type RegisterPlanKind } from '@almodeer/domain';
import { useTRPC } from '../lib/trpc';
import { usePlanLive } from '../plan/data';
import { registerHref } from '../registers/registerHref';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Bento, BentoItem, EmptyState, ErrorState, Eyebrow, Icon, PageHeader, PageSkeleton, Reveal, Spinner, Text, Tile, useToast, type MainAction } from '../ui';
import { ArrowRightIcon, ArrowUpRightIcon, EnvelopeSimpleIcon, ListChecksIcon, LockSimpleIcon, PresentationIcon, ScrollIcon } from '../ui/icons';
import { DraftSheet, Notice, PlanStatus } from './Bits';
import { isRunning, planErrorText, runErrorText, usePlanList, type PlanItem } from './data';
import { byNextAction, planAction, planActionText, waitsOnYou } from './nextAction';
import { plansCounted, startedText } from './status';

/**
 * How much of a draft is written, as a thin bar in ink. Green is kept for approved plans, so a draft
 * with every section written never looks finished (UX-50). A section with something missing in it is not
 * counted as written. Decorative: the words beside it say the same.
 */
function Filled({ filled, total }: { filled: number; total: number }) {
  const t = useTheme();
  return (
    <View style={{ gap: space[2] }}>
      <View aria-hidden testID="plan-written" style={{ height: 4, borderRadius: 2, backgroundColor: t.c.fill, overflow: 'hidden' }}>
        <View style={{ width: `${total === 0 ? 0 : (filled / total) * 100}%`, height: 4, borderRadius: 2, backgroundColor: t.c.ink }} />
      </View>
      <Text variant="footnote" tone="muted" tabular>
        {pluralise(t.locale, t.m.plans.filled, total, { filled: formatNumber(t.locale, filled), total: formatNumber(t.locale, total) })}
      </Text>
    </View>
  );
}

/** One plan of the set: its state, how far it is written, and at its foot the one thing it needs next (UX-50). */
function PlanTile({ plan, manages, canApprove }: { plan: PlanItem; manages: boolean; canApprove: boolean }) {
  const t = useTheme();
  const current = plan.current;
  const failed = plan.draftRun?.status === 'failed';
  const action = planAction(plan, { canManage: manages, canApprove });
  const running = action.key === 'drafting' || action.key === 'reviewing';
  // When it was approved is said below, with who approved it.
  const says = action.key !== 'approved' && action.key !== 'none';
  return (
    <Tile href={`/plan/plans/${plan.kind}`} padding={space[5]} style={{ flex: 1 }}>
      <View style={{ flex: 1, gap: space[3] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
          <View style={{ flex: 1 }}>
            <PlanStatus status={plan.status} />
          </View>
          {current ? (
            <Text variant="caption" tone="muted" tabular>
              {interpolate(t.m.plans.version, { number: formatNumber(t.locale, current.number) })}
            </Text>
          ) : null}
          <Icon icon={ArrowUpRightIcon} size={16} color={t.c.inkMuted} directional />
        </View>
        <View style={{ gap: space[1] }}>
          <Text variant="title2" level={2}>
            {plan.releasePlan ? t.m.agilePlan.plan.releasePlan : t.m.planKinds[plan.kind]}
          </Text>
          <Text variant="footnote" tone="muted">
            {t.m.planKindSummaries[plan.kind]}
          </Text>
          {/* The Schedule is drawn from the Project plan, so its card says where its dates come from (UX-32). */}
          {plan.kind === 'schedule' ? (
            <Text variant="footnote" weight="500">
              {t.m.plans.scheduleFrom}
            </Text>
          ) : null}
          {/* The four plans drawn from the registers say how many confirmed entries their draft is composed from (section 13). */}
          {isRegisterPlan(plan.kind) && current ? (
            <Text variant="footnote" weight="500">
              {current.summary.rows > 0 ? pluralise(t.locale, t.m.registerPlans.composedFrom, current.summary.rows) : t.m.registerPlans.composedFromNone}
            </Text>
          ) : null}
        </View>
        <View style={{ flex: 1 }} />
        {manages && failed && plan.draftRun ? (
          <Text variant="footnote" tone="danger">
            {runErrorText(t.m, plan.draftRun.errorCode)}
          </Text>
        ) : null}
        {plan.status === 'approved' && plan.approved ? (
          <Text variant="footnote" tone="muted">
            {interpolate(t.m.plans.approvedOn, { date: formatDate(t.locale, plan.approved.approvedOn), name: plan.approved.approvedBy ?? '' })}
          </Text>
        ) : current && !isRegisterPlan(plan.kind) ? (
          // A plan composed from its register has no sections to write, so it shows no bar of them.
          <Filled filled={completeSections(current.summary.filled, plan.gaps)} total={current.summary.sections} />
        ) : null}
        {/* What is missing inside a section that has words, as the plan's second opinion counts it. */}
        {plan.gaps.map((g) => (
          <Text key={`${g.section}:${g.code}`} variant="footnote" weight="500" testID={`plan-gap-${plan.kind}`}>
            {pluralise(t.locale, t.m.secondOpinion.groups[g.code], g.count)}
          </Text>
        ))}
        {says ? (
          <View testID={`plan-next-${plan.kind}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], paddingTop: space[1] }}>
            {running ? <Spinner /> : waitsOnYou(action) ? <Icon icon={ArrowRightIcon} size={14} color={t.c.ink} directional /> : null}
            <Text variant="footnote" weight={waitsOnYou(action) ? '600' : '500'} tone={running ? 'deputy' : waitsOnYou(action) ? 'primary' : 'muted'} style={{ flex: 1 }}>
              {planActionText(t.m, t.locale, action)}
            </Text>
          </View>
        ) : null}
      </View>
    </Tile>
  );
}

/**
 * For a team member, the risk register and the communication plan are their registers, where they see
 * the entries they own or are named in: they read no version of either plan (decision E37).
 */
function RegisterLinkTile({ kind }: { kind: RegisterPlanKind }) {
  const t = useTheme();
  return (
    <Tile href={registerHref(PLAN_REGISTER[kind])} padding={space[5]} style={{ flex: 1 }}>
      <View style={{ flex: 1, gap: space[3] }}>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
          <Icon icon={ArrowUpRightIcon} size={16} color={t.c.inkMuted} directional />
        </View>
        <View style={{ gap: space[1] }}>
          <Text variant="title2" level={2}>
            {t.m.planKinds[kind]}
          </Text>
          <Text variant="footnote" tone="muted">
            {t.m.registerPlans.yourEntries}
          </Text>
        </View>
      </View>
    </Tile>
  );
}

/** The two kickoff drafts, for the manager: open once the charter is approved. Once the work has started, it says so. */
function KickoffTile({ charterApproved, started }: { charterApproved: boolean; started: { on: string | null } | null }) {
  const t = useTheme();
  return (
    <Tile href="/plan/plans/kickoff" padding={space[5]} style={{ flex: 1 }} tone="deputy">
      <View style={{ gap: space[3], flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <Icon icon={PresentationIcon} size={20} color={t.c.ink} />
          <Icon icon={EnvelopeSimpleIcon} size={20} color={t.c.ink} />
          <View style={{ flex: 1 }} />
          <Icon icon={ArrowUpRightIcon} size={16} color={t.c.inkMuted} directional />
        </View>
        <Text variant="title2" level={2}>
          {t.m.kickoff.title}
        </Text>
        <Text variant="footnote" tone="muted">
          {started ? startedText(t.m, t.locale, started) : t.m.kickoff.intro}
        </Text>
        <View style={{ flex: 1 }} />
        {charterApproved ? null : (
          <Text variant="footnote" weight="500">
            {started ? t.m.kickoff.needsCharterStarted : t.m.kickoff.needsCharter}
          </Text>
        )}
      </View>
    </Tile>
  );
}

/**
 * Charter and plans: the documents the project is run by. Managers draft them from the confirmed
 * facts and follow each to approval; the team and the sponsor read the approved versions.
 */
export default function PlansScreen() {
  const t = useTheme();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const toast = useToast();
  const router = useRouter();
  const { project, projectRole } = useSession();
  const list = usePlanList();
  // Someone else drafting or approving changes what this page shows.
  usePlanLive();
  const [drafting, setDrafting] = useState<PlanKind[] | null>(null);
  const phone = t.layout === 'phone';

  const draft = useMutation(
    trpc.plans.draft.mutationOptions({
      onSuccess: (result) => {
        setDrafting(null);
        toast.success(result.deputy ? t.m.plans.draftStarted : t.m.plans.draftedNoDeputy);
        void qc.invalidateQueries(trpc.plans.pathFilter());
      },
      onError: (e) => toast.error(planErrorText(t.m, e)),
    }),
  );

  if (list.isPending) return <PageSkeleton rows={3} />;
  if (!list.data) return <ErrorState onRetry={() => void list.refetch()} detail={list.error?.message} />;
  const data = list.data;
  if (!data.visible) {
    return (
      <>
        <PageHeader title={t.m.plans.title} />
        <EmptyState icon={LockSimpleIcon} title={t.m.plans.notSharedTitle} body={t.m.plans.notSharedBody} />
      </>
    );
  }

  const approved = data.plans.filter((p) => p.approved).length;
  const counted = plansCounted(projectRole);
  const missing = data.plans.filter((p) => !p.current).map((p) => p.kind);
  const anyDrafted = missing.length < PLAN_KINDS.length;
  // The page's sentence over the tiles: how many plans are approved, and how many changed since (section 12).
  const changed = data.plans.filter((p) => p.status === 'changes').length;
  const approvedPart = approved === 0 ? pluralise(t.locale, t.m.plans.noneApproved, counted) : pluralise(t.locale, t.m.plans.approvedOf, counted, { approved: formatNumber(t.locale, approved) });
  const sentence = changed > 0 ? interpolate(t.m.plans.approvedSentenceChanged, { approved: approvedPart, changed: pluralise(t.locale, t.m.plans.changedSince, changed) }) : interpolate(t.m.plans.approvedSentence, { approved: approvedPart });
  const header = (main?: MainAction) => (
    <PageHeader
      title={t.m.plans.title}
      // The charter is counted apart from the other plans, so the count is of the plans after it.
      subtitle={pluralise(t.locale, data.canApprove ? t.m.plans.subtitle : t.m.plans.subtitleOther, counted - 1)}
      main={main}
    />
  );
  // The sentence shows in every state of the page, the empty ones too, as the count under the title did.
  const sentenceView = (
    <Text variant="title2" level={2} testID="plans-sentence">
      {sentence}
    </Text>
  );

  if (data.canManage && data.factCount === 0 && !anyDrafted) {
    return (
      <>
        {header()}
        <View style={{ marginBottom: space[5] }}>{sentenceView}</View>
        <EmptyState
          icon={ListChecksIcon}
          title={t.m.plans.noFactsTitle}
          // Only Deputy's reading brings facts to confirm, so without it there is nothing to send anyone to.
          body={data.ai.available ? t.m.plans.noFactsBody : t.m.plans.noFactsDeputyOff}
          action={data.ai.available ? { label: t.m.plans.reviewFacts, onPress: () => router.push('/plan/documents/review') } : undefined}
        />
      </>
    );
  }
  if (!data.canManage && approved === 0) {
    return (
      <>
        {header()}
        <View style={{ marginBottom: space[5] }}>{sentenceView}</View>
        <EmptyState icon={ScrollIcon} title={t.m.plans.hiddenTitle} body={t.m.plans.hiddenBody} />
      </>
    );
  }

  const draftAction =
    data.canManage && missing.length > 0 ? { label: anyDrafted ? t.m.plans.draftMissing : t.m.plans.draftAll, onPress: () => setDrafting(missing) } : undefined;
  const busy = data.plans.some((p) => isRunning(p.draftRun?.status));
  const charter = data.plans.find((p) => p.kind === 'charter');
  // Team members and the sponsor see approved plans only. The plans that wait on the manager come first.
  const roles = { canManage: data.canManage, canApprove: data.canApprove };
  const shown = byNextAction(data.canManage ? data.plans : data.plans.filter((p) => p.approved), roles);

  return (
    <View>
      {header(draftAction)}
      <View style={{ gap: space[3], marginBottom: space[5] }}>
        {sentenceView}
        {data.canManage && !data.ai.available ? <Notice>{t.m.plans.deputyOff}</Notice> : null}
        {busy ? (
          <Notice tone="deputy" busy>
            {t.m.plans.draftingBody}
          </Notice>
        ) : null}
        {!data.canManage ? <Notice>{t.m.plans.readOnly}</Notice> : null}
      </View>
      <Reveal order={0}>
        <Bento minColumn={phone ? 260 : 300} max={3}>
          {shown.map((plan) => (
            <BentoItem key={plan.kind} style={{ minHeight: phone ? undefined : 240 }}>
              <PlanTile plan={plan} manages={data.canManage} canApprove={data.canApprove} />
            </BentoItem>
          ))}
          {projectRole === 'team'
            ? (['risks', 'communication'] as const).map((kind) => (
                <BentoItem key={kind} style={{ minHeight: phone ? undefined : 240 }}>
                  <RegisterLinkTile kind={kind} />
                </BentoItem>
              ))
            : null}
          {data.canManage ? (
            <BentoItem style={{ minHeight: phone ? undefined : 240 }}>
              <KickoffTile charterApproved={Boolean(charter?.approved)} started={data.started} />
            </BentoItem>
          ) : null}
        </Bento>
      </Reveal>
      {data.canManage ? (
        <View style={{ marginTop: space[6], padding: space[4], borderRadius: radius.m, gap: space[2] }}>
          <Eyebrow>{t.m.secondOpinion.title}</Eyebrow>
          <Text variant="footnote" tone="muted" style={{ maxWidth: 720 }}>
            {t.m.secondOpinion.intro}
          </Text>
        </View>
      ) : null}
      <DraftSheet
        open={drafting !== null}
        title={anyDrafted ? t.m.plans.draftMissing : t.m.plans.draftAll}
        body={t.m.plans.draftAllWhy}
        confirmLabel={anyDrafted ? t.m.plans.draftMissing : t.m.plans.draftAll}
        busy={draft.isPending}
        onClose={() => setDrafting(null)}
        onConfirm={(language: Locale) => drafting && project && draft.mutate({ projectId: project.id, kinds: drafting, language })}
      />
    </View>
  );
}
