import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { radius, space } from '@almodeer/tokens';
import { formatDate, formatNumber, interpolate, pluralise, type Locale } from '@almodeer/i18n';
import { emptySection, isGapCheck, isRegisterPlan, PLAN_KINDS, PLAN_REGISTER, planGaps, sectionsIn, type PlanKind, type SectionDef, type SectionValue } from '@almodeer/domain';
import { openFileLink } from '../lib/files';
import { asksForFile } from '../lib/query';
import { errorCode, useTRPC } from '../lib/trpc';
import { usePlanLive } from '../plan/data';
import { isolate } from '../plan/format';
import { registerHref } from '../registers/registerHref';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ConfirmDialog, Divider, EmptyState, ErrorState, PageBack, PageHeader, PageSkeleton, Press, scrollToPart, Segmented, Sheet, Status, Text, useToast } from '../ui';
import { ArrowDownIcon, DownloadSimpleIcon, LockSimpleIcon, ScrollIcon, SealCheckIcon } from '../ui/icons';
import { DeputyWordsContext, DraftSheet, HandWrittenNote, Notice, PlanStatus } from './Bits';
import { isRunning, planErrorText, runErrorText, usePlanPage, type PlanPage, type PlanVersion, type Point } from './data';
import { SecondOpinion } from './SecondOpinion';
import { SectionEditor } from './SectionEditor';
import { SectionView } from './Sections';
import { plansCounted } from './status';

type Format = 'docx' | 'pdf';

/** Downloads a version as a Word document or a PDF, with headings in English or Arabic. */
function ExportSheet({ open, plan, versionId, onClose }: { open: boolean; plan: string; versionId: string; onClose: () => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const toast = useToast();
  const phone = t.layout === 'phone';
  const [format, setFormat] = useState<Format>('docx');
  const [language, setLanguage] = useState<Locale>(t.locale);
  const exportFile = useMutation(
    trpc.plans.export.mutationOptions({
      meta: asksForFile,
      onSuccess: async ({ url }) => {
        // The link is signed; the file itself is made when it is fetched, and that can still fail.
        try {
          await openFileLink(url);
          onClose();
        } catch {
          toast.error(t.m.plans.exportFailed);
        }
      },
      onError: () => toast.error(t.m.plans.exportFailed),
    }),
  );
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={interpolate(t.m.plans.exportTitle, { plan })}
      width={480}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button
            label={exportFile.isPending ? t.m.plans.exportPreparing : t.m.plans.exportGo}
            icon={DownloadSimpleIcon}
            variant="primary"
            loading={exportFile.isPending}
            block={phone}
            onPress={() => exportFile.mutate({ versionId, format, language })}
          />
        </>
      }
    >
      <View style={{ gap: space[2] }}>
        <Text variant="footnote" weight="600">
          {t.m.plans.exportFormat}
        </Text>
        <Segmented
          label={t.m.plans.exportFormat}
          value={format}
          onChange={setFormat}
          segments={[
            { value: 'docx', label: t.m.plans.word },
            { value: 'pdf', label: t.m.plans.pdf },
          ]}
        />
      </View>
      <View style={{ gap: space[2] }}>
        <Text variant="footnote" weight="600">
          {t.m.plans.exportLanguage}
        </Text>
        <Segmented
          label={t.m.plans.exportLanguage}
          value={language}
          onChange={setLanguage}
          segments={[
            { value: 'en', label: t.m.plans.english },
            { value: 'ar', label: t.m.plans.arabic },
          ]}
        />
      </View>
    </Sheet>
  );
}

/** The versions of a plan, newest first. Choosing one shows it. */
function Versions({ page, shownId, onShow }: { page: PlanPage; shownId: string; onShow: (id: string) => void }) {
  const t = useTheme();
  if (page.versions.length < 2) return null;
  return (
    <View style={{ gap: space[2] }}>
      <Text variant="headline" level={3}>
        {t.m.plans.versions}
      </Text>
      <View role="list" style={{ gap: 2 }}>
        {page.versions.map((v) => {
          const shown = v.id === shownId;
          return (
            <View role="listitem" key={v.id}>
              <Press
                role="link"
                aria-current={shown ? 'page' : undefined}
                onPress={() => onShow(v.id)}
                style={({ hovered }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space[2],
                  minHeight: t.touch ? 44 : 36,
                  paddingHorizontal: space[3],
                  borderRadius: radius.s,
                  backgroundColor: shown ? t.c.selectedFill : hovered ? t.c.surface : 'transparent',
                })}
              >
                <Text variant="footnote" weight={shown ? '600' : '500'} tabular style={{ flex: 1 }}>
                  {interpolate(t.m.plans.version, { number: formatNumber(t.locale, v.number) })}
                </Text>
                {/* Grey text is too faint on the dark selected fill, so the shown version's line is in full ink. */}
                <Text variant="caption" tone={shown ? 'primary' : 'muted'}>
                  {`${t.m.plans.versionStatuses[v.status]} · ${formatDate(t.locale, v.approvedOn ?? v.createdOn)}`}
                </Text>
              </Press>
            </View>
          );
        })}
      </View>
    </View>
  );
}

type ApproveMode = 'normal' | 'unchallenged' | 'stale';
/**
 * The approval being confirmed, held as the version stood when the manager chose Approve. Live updates
 * can bring a co-manager's edit in while the dialog is open; confirming then fails as a conflict
 * instead of approving text the manager never saw.
 */
type Approving = { mode: ApproveMode; versionId: string; rowVersion: number };

const scrollToSecondOpinion = (reduceMotion: boolean) => scrollToPart('second-opinion', reduceMotion);

/**
 * The parts an address may open the plan at: its second opinion, a section ("section-objectives")
 * or one entry ("entry-r1"), as the command palette's plan sections and risks do (UX-17).
 */
const FOCUSABLE = /^(second-opinion|section-[\w-]+|entry-[\w-]+)$/;

/**
 * One plan: its sections as a document, the version's state and approval beside it, and for managers
 * the second opinion. A draft is edited section by section; an approved version is read, exported, or
 * copied into a new version.
 */
export default function PlanScreen() {
  const t = useTheme();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const toast = useToast();
  const router = useRouter();
  const { project, projectRole } = useSession();
  const params = useLocalSearchParams<{ kind: string; version?: string; focus?: string }>();
  const kind = (PLAN_KINDS as readonly string[]).includes(params.kind) ? (params.kind as PlanKind) : null;
  const page = usePlanPage(kind ?? 'charter', params.version || undefined, t.locale);
  // An edit, approval or answer by the other manager shows here at once, not only when it refuses the next change.
  usePlanLive();
  const [editing, setEditing] = useState<SectionDef | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  // The second-opinion point being fixed in the section editor, accepted once the section is saved (UX-58).
  const [fixingPoint, setFixingPoint] = useState<Point | null>(null);
  const [approving, setApproving] = useState<Approving | null>(null);
  const [redrafting, setRedrafting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const phone = t.layout === 'phone';
  const desktop = t.layout === 'desktop';

  const refresh = () => {
    void qc.invalidateQueries(trpc.plans.pathFilter());
    void qc.invalidateQueries(trpc.readiness.pathFilter());
  };
  /** A change refused because the draft moved on: show the latest instead. */
  const refusedAsStale = (e: unknown) => {
    const code = errorCode(e);
    return code === 'changedElsewhere' || code === 'noLongerValid' || code === 'drafting';
  };

  const accept = useMutation(
    trpc.plans.respond.mutationOptions({
      onSuccess: () => {
        toast.success(t.m.secondOpinion.fixed);
        refresh();
      },
      onError: (e) => {
        toast.error(planErrorText(t.m, e));
        refresh();
      },
    }),
  );
  const edit = useMutation(
    trpc.plans.editSection.mutationOptions({
      onSuccess: () => {
        setEditing(null);
        if (fixingPoint) {
          accept.mutate({ challengeId: fixingPoint.id, rowVersion: fixingPoint.rowVersion, response: 'accepted' });
          setFixingPoint(null);
        } else toast.success(t.m.plans.saved);
        refresh();
      },
      onError: (e) => {
        if (refusedAsStale(e)) {
          setEditing(null);
          toast.error(planErrorText(t.m, e));
          refresh();
        } else setEditError(planErrorText(t.m, e));
      },
    }),
  );
  const approve = useMutation(
    trpc.plans.approve.mutationOptions({
      onSuccess: () => {
        setApproving(null);
        toast.success(interpolate(t.m.plans.approved, { plan: page.data?.releasePlan ? t.m.agilePlan.plan.releasePlanInSentence : kind ? t.m.planKindsInSentence[kind] : '' }));
        refresh();
        void qc.invalidateQueries(trpc.plan.pathFilter());
        void qc.invalidateQueries(trpc.kickoff.pathFilter());
      },
      onError: (e) => {
        setApproving(null);
        toast.error(planErrorText(t.m, e));
        refresh();
      },
    }),
  );
  // A draft schedule takes its milestones' dates from the Project plan again, after the plan moved.
  const planDates = useMutation(
    trpc.plans.refreshMilestones.mutationOptions({
      onSuccess: () => {
        toast.success(t.m.plans.planDatesUsed);
        refresh();
      },
      onError: (e) => {
        toast.error(planErrorText(t.m, e));
        refresh();
      },
    }),
  );
  const newVersion = useMutation(
    trpc.plans.newVersion.mutationOptions({
      onSuccess: () => {
        router.setParams({ version: undefined });
        refresh();
      },
      onError: (e) => toast.error(planErrorText(t.m, e)),
    }),
  );
  const draft = useMutation(
    trpc.plans.draft.mutationOptions({
      onSuccess: (result) => {
        setRedrafting(false);
        router.setParams({ version: undefined });
        toast.success(result.deputy ? t.m.plans.draftStarted : t.m.plans.draftedNoDeputy);
        refresh();
      },
      onError: (e) => toast.error(planErrorText(t.m, e)),
    }),
  );

  // Arriving from "Answer them", a decision row or the command palette: bring the part asked for into view once it has drawn.
  const focusedOnce = useRef(false);
  const ready = Boolean(page.data?.version);
  useEffect(() => {
    const focus = params.focus;
    if (!focus || !FOCUSABLE.test(focus) || focusedOnce.current || !ready) return;
    focusedOnce.current = true;
    const frame = requestAnimationFrame(() => scrollToPart(focus, t.prefs.reduceMotion));
    return () => cancelAnimationFrame(frame);
  }, [params.focus, ready, t.prefs.reduceMotion]);

  const back = <PageBack label={t.m.plans.title} onPress={() => router.navigate('/plan/plans')} style={{ marginBottom: space[2] }} />;

  if (!kind) {
    return (
      <>
        {back}
        <EmptyState icon={ScrollIcon} title={t.m.common.notFound} body={pluralise(t.locale, t.m.plans.subtitleOther, plansCounted(projectRole) - 1)} />
      </>
    );
  }
  // The Schedule of a project in Sprints is its release plan (docs/delivery-and-agile.md section 17.8).
  const releasePlan = page.data?.releasePlan === true;
  const planName = releasePlan ? t.m.agilePlan.plan.releasePlan : t.m.planKinds[kind];
  const inSentence = releasePlan ? t.m.agilePlan.plan.releasePlanInSentence : t.m.planKindsInSentence[kind];
  if (page.isPending) return <PageSkeleton rows={4} />;
  if (!page.data) {
    if (errorCode(page.error) === 'notAllowed' || errorCode(page.error) === 'FORBIDDEN') {
      return (
        <>
          {back}
          <EmptyState icon={LockSimpleIcon} title={t.m.plans.notSharedTitle} body={t.m.plans.notSharedBody} />
        </>
      );
    }
    return <ErrorState onRetry={() => void page.refetch()} detail={page.error?.message} />;
  }
  const data = page.data;
  const header = <PageHeader title={planName} subtitle={t.m.planKindSummaries[kind]} />;
  const draftSheet = (
    <DraftSheet
      open={redrafting}
      title={data.version ? interpolate(t.m.plans.redraftTitle, { plan: inSentence }) : t.m.plans.draftOne}
      body={data.version ? t.m.plans.redraftBody : t.m.plans.draftAllWhy}
      confirmLabel={data.version ? t.m.plans.redraft : t.m.plans.draftOne}
      busy={draft.isPending}
      onClose={() => setRedrafting(false)}
      onConfirm={(language) => project && draft.mutate({ projectId: project.id, kinds: [kind], language })}
    />
  );

  // A plan drawn from a register is edited there, and a team member reads its entries there (section 13).
  const registerName = isRegisterPlan(kind) ? t.m.registerPlans.registers[kind] : null;
  const openRegister = isRegisterPlan(kind) ? () => router.push(registerHref(PLAN_REGISTER[kind]) as never) : null;
  if (!data.version && registerName && openRegister && !data.canManage) {
    return (
      <>
        {back}
        {header}
        <EmptyState icon={ScrollIcon} title={planName} body={t.m.registerPlans.yourEntries} action={{ label: t.m.registerPlans.openRegister, onPress: openRegister }} />
      </>
    );
  }

  if (!data.version) {
    return (
      <>
        {back}
        {header}
        {data.canManage ? (
          <EmptyState icon={ScrollIcon} title={t.m.plans.statuses.none} body={t.m.plans.draftAllWhy} action={{ label: t.m.plans.draftOne, onPress: () => setRedrafting(true) }} />
        ) : (
          <EmptyState icon={ScrollIcon} title={t.m.plans.hiddenTitle} body={t.m.plans.hiddenBody} />
        )}
        {draftSheet}
      </>
    );
  }

  const version: PlanVersion = data.version;
  const review = data.review;
  const drafting = isRunning(data.draftRun?.status);
  const reviewRunning = isRunning(review?.status);
  const isDraft = version.status === 'draft';
  const editable = data.canManage && isDraft && version.isCurrent && !drafting && !data.fromRegister;
  const openPoints = review ? data.points.filter((p) => p.response === 'open') : [];
  const defaultId = data.canManage
    ? (data.versions.find((v) => v.status === 'draft') ?? data.versions.find((v) => v.status === 'approved'))?.id
    : data.versions.find((v) => v.status === 'approved')?.id;
  const viewingOther = Boolean(params.version) && version.id !== defaultId;
  const status = isDraft ? (data.versions.some((v) => v.status === 'approved') ? 'changes' : 'draft') : 'approved';

  const blockedReason = drafting
    ? t.m.plans.errors.drafting
    : reviewRunning
      ? t.m.plans.errors.reviewRunning
      : openPoints.length > 0
        ? pluralise(t.locale, t.m.plans.approveBlocked, openPoints.length)
        : data.scheduleOutOfDate
          ? t.m.plans.errors.scheduleOutOfDate
          : null;
  const approveMode: ApproveMode = !review ? 'unchallenged' : review.stale ? 'stale' : 'normal';
  // What the manager said they would fix themselves. Approving does not wait for it, and cannot tell whether it was done.
  const toFix = review ? data.points.filter((p) => p.response === 'accepted' && !(p.origin === 'check' && isGapCheck(p.code))) : [];
  const approveBody = [
    interpolate(t.m.plans.approveBody, { number: formatNumber(t.locale, version.number), plan: inSentence }),
    kind === 'schedule' ? t.m.plans.approveScheduleBody : null,
    approving?.mode === 'unchallenged' ? t.m.plans.approveUnchallenged : approving?.mode === 'stale' ? t.m.secondOpinion.stale : null,
  ]
    .filter(Boolean)
    .join(' ');

  const statusCard = (
    <Card padding={phone ? space[4] : space[5]}>
      <View style={{ gap: space[4] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
          <View style={{ flex: 1 }}>
            {/* A replaced version was approved once; "Not drafted" would say it never existed. */}
            {version.status === 'superseded' ? <Status tone="grey" label={t.m.plans.versionStatuses.superseded} /> : <PlanStatus status={status} />}
          </View>
          <Text variant="footnote" tone="muted" tabular>
            {interpolate(t.m.plans.version, { number: formatNumber(t.locale, version.number) })}
          </Text>
        </View>
        <Text variant="footnote" tone="muted">
          {version.approvedOn
            ? interpolate(t.m.plans.approvedOn, { date: formatDate(t.locale, version.approvedOn), name: version.approvedBy ?? '' })
            : interpolate(t.m.plans.updatedOn, { date: formatDate(t.locale, version.updatedOn) })}
        </Text>
        {/* The approved version of a plan drawn from its register is the frozen copy, labelled as such. */}
        {version.composed && version.approvedOn ? (
          <Text variant="footnote" weight="500" testID="frozen-copy">
            {interpolate(t.m.registerPlans.frozen, { date: formatDate(t.locale, version.approvedOn) })}
          </Text>
        ) : null}
        {data.canManage && isDraft && version.isCurrent ? (
          data.canApprove ? (
            <View style={{ gap: space[2] }}>
              <Button
                label={t.m.plans.approve}
                icon={SealCheckIcon}
                variant={approveMode === 'normal' ? 'primary' : 'secondary'}
                block
                disabled={blockedReason !== null}
                onPress={() => setApproving({ mode: approveMode, versionId: version.id, rowVersion: version.rowVersion })}
              />
              {blockedReason ? (
                <Text variant="footnote" tone="muted">
                  {blockedReason}
                </Text>
              ) : approveMode === 'unchallenged' ? (
                <Text variant="footnote" tone="muted">
                  {t.m.plans.approveUnchallenged}
                </Text>
              ) : null}
            </View>
          ) : (
            <Text variant="footnote" tone="muted">
              {t.m.plans.approverOnly}
            </Text>
          )
        ) : null}
        {/* Below a desktop's width the second opinion comes after the whole document, so the way to it is offered here. */}
        {data.canManage && isDraft && version.isCurrent && !desktop && !drafting && !reviewRunning && (openPoints.length > 0 || approveMode !== 'normal') ? (
          <View style={{ alignSelf: 'flex-start' }}>
            <Button label={t.m.plans.toSecondOpinion} icon={ArrowDownIcon} size="small" variant="quiet" onPress={() => scrollToSecondOpinion(t.prefs.reduceMotion)} />
          </View>
        ) : null}
        {data.canManage && !data.fromRegister && version.status === 'approved' && data.documentId && !data.versions.some((v) => v.status === 'draft') ? (
          <View style={{ gap: space[2] }}>
            <Button label={t.m.plans.newVersion} variant="primary" block loading={newVersion.isPending} onPress={() => data.documentId && newVersion.mutate({ documentId: data.documentId })} />
            <Text variant="footnote" tone="muted">
              {t.m.plans.newVersionBody}
            </Text>
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          <Button label={t.m.plans.export} icon={DownloadSimpleIcon} size="small" onPress={() => setExporting(true)} />
          {data.canManage && version.isCurrent && !drafting && !data.fromRegister ? (
            <Button label={t.m.plans.redraft} size="small" variant="quiet" onPress={() => setRedrafting(true)} />
          ) : null}
        </View>
        <Versions page={data} shownId={version.id} onShow={(id) => router.setParams({ version: id === defaultId ? undefined : id })} />
      </View>
    </Card>
  );

  // A section of work in sprints shows only on a plan that holds it (docs/delivery-and-agile.md section 17.8).
  const sections = sectionsIn(kind, version.content);
  const deputyWords = version.handWritten ? 'handWritten' : version.composed ? 'confirmed' : 'suggested';
  const gaps = planGaps(kind, version.content);
  const planDocument = (
    <DeputyWordsContext.Provider value={deputyWords}>
      <Card padding={phone ? space[4] : desktop ? space[8] : space[6]}>
        <View style={{ gap: space[6] }}>
          {sections.map((def, i) => {
            const value: SectionValue = version.content.sections[def.key] ?? emptySection(def);
            return (
              <View key={def.key} style={{ gap: space[6] }}>
                {i > 0 ? <Divider /> : null}
                <SectionView
                  kind={kind}
                  def={def}
                  value={value}
                  composed={version.composed}
                  marks={data.marks.filter((m) => m.section === def.key)}
                  gaps={gaps.filter((g) => g.section === def.key)}
                  draft={isDraft}
                  openPoints={openPoints.filter((p) => p.section === def.key).length}
                  onEdit={
                    editable
                      ? () => {
                          setEditError(null);
                          setEditing(def);
                        }
                      : null
                  }
                />
              </View>
            );
          })}
        </View>
      </Card>
    </DeputyWordsContext.Provider>
  );

  const handWritten = version.handWritten;
  const secondOpinion =
    data.canManage && isDraft && version.isCurrent ? (
      <SecondOpinion
        kind={kind}
        versionId={version.id}
        review={review}
        points={data.points}
        canAsk={!drafting}
        canAnswer
        pageSaysHandWritten={handWritten}
        content={version.content}
        planRowVersion={version.rowVersion}
        acceptance={data.acceptance}
        onEditSection={(point) => {
          // A plan drawn from a register has its gaps filled in the register: "Fix now" opens it there.
          if (isRegisterPlan(kind)) {
            const place = PLAN_REGISTER[kind];
            router.push(registerHref(place, (place === 'risks' || place === 'stakeholders') && point.entryId ? point.entryId : undefined) as never);
            return;
          }
          const def = sections.find((d) => d.key === point.section);
          if (!def || !editable) return;
          setEditError(null);
          setFixingPoint(point);
          setEditing(def);
        }}
      />
    ) : null;

  const changes = data.changed ?? [];
  const notices = (
    <View style={{ gap: space[3] }}>
      {registerName && openRegister ? (
        <Notice action={<Button label={t.m.registerPlans.openRegister} size="small" onPress={openRegister} />}>
          {interpolate(t.m.registerPlans.fromRegister, { register: registerName })}
        </Notice>
      ) : null}
      {changes.length > 0 ? (
        <View testID="changed-since-approval">
          <Notice
            tone="warning"
            below={
              <View role="list" aria-label={t.m.registerPlans.changedTitle} style={{ gap: 2 }}>
                {changes.map((c) => (
                  <Text key={`${c.kind}-${c.id}`} role="listitem" variant="footnote" weight="500" autoDirection>
                    {interpolate(t.m.registerPlans[c.kind], { label: isolate(t.locale, c.label) })}
                  </Text>
                ))}
              </View>
            }
          >
            {`${t.m.registerPlans.changedTitle}. ${t.m.registerPlans.changedBody}`}
          </Notice>
        </View>
      ) : null}
      {viewingOther ? (
        <Notice action={<Button label={t.m.plans.backToCurrent} size="small" onPress={() => router.setParams({ version: undefined })} />}>
          {interpolate(t.m.plans.viewing, { number: formatNumber(t.locale, version.number) })}
        </Notice>
      ) : null}
      {drafting ? (
        <Notice tone="deputy" busy>
          {t.m.plans.draftingBody}
        </Notice>
      ) : null}
      {data.draftRun?.status === 'failed' ? <Notice tone="warning">{`${t.m.plans.draftFailed} ${runErrorText(t.m, data.draftRun.errorCode)}`}</Notice> : null}
      {handWritten ? <HandWrittenNote /> : null}
      {/* The milestones' dates come from the Project plan, which assumes late work catches up until it is moved (UX-77). */}
      {data.lateWork > 0 ? (
        <Notice
          tone="warning"
          action={data.canManage ? <Button label={t.m.plans.openProjectPlan} size="small" onPress={() => router.push('/plan/schedule')} /> : undefined}
        >
          {`${t.m.plans.lateWarning} ${pluralise(t.locale, t.m.plans.lateDetail, data.lateWork)}`}
        </Notice>
      ) : null}
      {editable && data.scheduleOutOfDate ? (
        <Notice
          tone="warning"
          action={
            <Button
              label={t.m.plans.usePlanDates}
              size="small"
              loading={planDates.isPending}
              onPress={() => planDates.mutate({ versionId: version.id, rowVersion: version.rowVersion })}
            />
          }
        >
          {t.m.plans.scheduleOutOfDate}
        </Notice>
      ) : null}
      {!data.canManage ? <Notice>{t.m.plans.readOnly}</Notice> : null}
    </View>
  );

  return (
    <View>
      {back}
      {header}
      <View style={{ marginBottom: space[5] }}>{notices}</View>
      {desktop ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[6] }}>
          <View style={{ flex: 1, minWidth: 0 }}>{planDocument}</View>
          <View style={{ width: 380, gap: space[5] }}>
            {statusCard}
            {secondOpinion}
          </View>
        </View>
      ) : (
        <View style={{ gap: space[5] }}>
          {statusCard}
          {planDocument}
          {secondOpinion}
        </View>
      )}
      <SectionEditor
        kind={kind}
        def={editing}
        value={editing ? (version.content.sections[editing.key] ?? emptySection(editing)) : null}
        people={data.people}
        busy={edit.isPending}
        error={editError}
        onClose={() => {
          setEditing(null);
          setFixingPoint(null);
        }}
        onSave={(value) => editing && edit.mutate({ versionId: version.id, rowVersion: version.rowVersion, section: editing.key, value })}
      />
      <ConfirmDialog
        open={approving !== null}
        title={interpolate(t.m.plans.approveTitle, { plan: inSentence })}
        body={approveBody}
        confirmLabel={approving?.mode === 'unchallenged' ? t.m.plans.approveAnyway : approving?.mode === 'stale' ? t.m.plans.approveAsIs : t.m.plans.approve}
        busy={approve.isPending}
        onCancel={() => setApproving(null)}
        onConfirm={() => approving && approve.mutate({ versionId: approving.versionId, rowVersion: approving.rowVersion, withoutReview: approving.mode !== 'normal' })}
      >
        {toFix.length > 0 ? (
          <View testID="approve-to-fix" style={{ gap: space[2] }}>
            <Text variant="footnote" weight="600">
              {pluralise(t.locale, t.m.secondOpinion.toFixListed, toFix.length)}
            </Text>
            <View role="list" style={{ gap: space[1] }}>
              {toFix.map((p) => (
                <Text key={p.id} role="listitem" variant="footnote" autoDirection>
                  {p.weakness ?? (p.code ? `${t.m.planChecks[p.code]}${p.subject ? ` ${p.subject}` : ''}` : '')}
                </Text>
              ))}
            </View>
          </View>
        ) : null}
      </ConfirmDialog>
      <ExportSheet open={exporting} plan={inSentence} versionId={version.id} onClose={() => setExporting(false)} />
      {draftSheet}
    </View>
  );
}
