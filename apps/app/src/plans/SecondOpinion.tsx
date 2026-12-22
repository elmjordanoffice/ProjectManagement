import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { radius, space } from '@almodeer/tokens';
import { formatDate, interpolate, pluralise, type Messages } from '@almodeer/i18n';
import { GAP_CELLS, isGapCheck, type ChallengeResponse, type PlanCheckCode, type PlanContent, type PlanKind } from '@almodeer/domain';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, DeputyStone, Divider, Icon, Press, Sheet, Spinner, Status, Text, TextField, useToast } from '../ui';
import { CheckCircleIcon, ListChecksIcon } from '../ui/icons';
import { HandWrittenNote, LabelledText, Notice, RefChips } from './Bits';
import { isRunning, planErrorText, type PlanPage, type Point, type Review } from './data';
import { entryId, sectionWords } from './Sections';
import { RESPONSE_TONE } from '../ui/statusColours';


type Acceptance = PlanPage['acceptance'][number];

/**
 * Brings the entry a point names into view, or its section when it names none, and outlines it for
 * a moment so the eye lands on it (UX-58). Focus moves there too, so a screen reader follows.
 */
function showInPlan(point: { section: string; entryId: string | null }, outline: string, reduceMotion: boolean) {
  if (typeof document === 'undefined') return;
  const target = (point.entryId ? document.getElementById(entryId(point.entryId)) : null) ?? document.getElementById(`section-${point.section}`);
  if (!target) return;
  target.style.scrollMarginTop = '96px';
  target.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
  target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
  target.style.outline = `2px solid ${outline}`;
  target.style.outlineOffset = '4px';
  window.setTimeout(() => {
    target.style.outline = '';
    target.style.outlineOffset = '';
  }, 2000);
}

/** "In Deliverables and acceptance", as a link to that place in the plan. */
function SectionLink({ kind, point }: { kind: PlanKind; point: { section: string; entryId: string | null } }) {
  const t = useTheme();
  const s = t.m.secondOpinion;
  const section = sectionWords(t.m, kind, point.section).title;
  return (
    <Press
      role="button"
      aria-label={interpolate(s.showIn, { section })}
      onPress={() => showInPlan(point, t.c.ink, t.prefs.reduceMotion)}
      ring="inner"
      style={{ flex: 1, minHeight: t.touch ? 44 : 28, justifyContent: 'center', borderRadius: radius.xs }}
    >
      <Text variant="caption" tone="link" style={{ textDecorationLine: 'underline' }}>
        {interpolate(s.inSection, { section })}
      </Text>
    </Press>
  );
}

/** A labelled paragraph of Deputy's point: the weak point, why it matters, what usually goes wrong, the fix. */
function Part({ label, text, strong }: { label: string; text: string | null; strong?: boolean }) {
  if (!text) return null;
  return (
    <View style={{ gap: 2 }}>
      <Text variant="caption" tone="muted" weight="600">
        {label}
      </Text>
      <Text variant={strong ? 'body' : 'footnote'} weight={strong ? '500' : undefined} autoDirection>
        {text}
      </Text>
    </View>
  );
}

/** A check that names a gap in the plan is answered by filling the gap, not by promising to (UX-58). */
const fixesGap = (point: Point) => point.origin === 'check' && isGapCheck(point.code);

/** The answer kept with a point: a gap accepted is one that was filled in; anything else accepted is a promise to fix it. */
function answerLabel(m: Messages, point: Point): string {
  const s = m.secondOpinion;
  return point.response === 'accepted' && fixesGap(point) ? s.filledIn : s.responses[point.response];
}

/** One point of the second opinion and the manager's answer to it. */
function PointView({
  kind,
  point,
  canAnswer,
  busy,
  onAnswer,
  onFix,
}: {
  kind: PlanKind;
  point: Point;
  canAnswer: boolean;
  busy: boolean;
  onAnswer: (response: ChallengeResponse) => void;
  onFix: () => void;
}) {
  const t = useTheme();
  const s = t.m.secondOpinion;
  const isCheck = point.origin === 'check';
  const title = isCheck && point.code ? t.m.planChecks[point.code] : (point.weakness ?? '');
  return (
    <View role="group" aria-label={title} style={{ gap: space[3], paddingVertical: space[4] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
        <SectionLink kind={kind} point={point} />
        <Status tone={RESPONSE_TONE[point.response]} label={answerLabel(t.m, point)} />
      </View>
      {isCheck ? (
        <View style={{ gap: space[2] }}>
          <Text variant="body" weight="600">
            {title}
          </Text>
          {point.subject ? (
            <Text variant="footnote" tone="muted" autoDirection>
              {point.subject}
            </Text>
          ) : null}
          {point.code ? <Part label={s.fix} text={t.m.planCheckFixes[point.code]} /> : null}
        </View>
      ) : (
        <View style={{ gap: space[3] }}>
          <Part label={s.weakness} text={point.weakness} strong />
          <Part label={s.whyItMatters} text={point.why} />
          <Part label={s.usually} text={point.usually} />
          <Part label={s.fix} text={point.fix} />
          <RefChips refs={point.refs} />
          {point.unverified.length > 0 ? <Notice tone="warning">{interpolate(s.unverified, { values: point.unverified.join(t.locale === 'ar' ? '، ' : ', ') })}</Notice> : null}
        </View>
      )}
      {point.response !== 'open' ? (
        <View style={{ gap: 2 }}>
          {point.respondedBy && point.respondedOn ? (
            <Text variant="footnote" tone="muted">
              {interpolate(s.answered, { response: answerLabel(t.m, point), name: point.respondedBy, date: formatDate(t.locale, point.respondedOn) })}
            </Text>
          ) : null}
          {point.reason ? <LabelledText label={s.reasonLabel} text={point.reason} tone="primary" /> : null}
        </View>
      ) : null}
      {canAnswer ? (
        point.response === 'open' ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            {fixesGap(point) ? (
              <Button label={s.fixNow} size="small" variant="primary" onPress={onFix} disabled={busy} aria-label={`${s.fixNow}: ${point.subject ?? title}`} />
            ) : (
              <Button label={s.accept} size="small" variant="primary" onPress={() => onAnswer('accepted')} disabled={busy} aria-label={`${s.accept}: ${title}`} />
            )}
            <Button label={s.adjust} size="small" onPress={() => onAnswer('adjusted')} disabled={busy} aria-label={`${s.adjust}: ${title}`} />
            <Button label={s.dismiss} size="small" variant="quiet" onPress={() => onAnswer('dismissed')} disabled={busy} aria-label={`${s.dismiss}: ${title}`} />
          </View>
        ) : (
          <View style={{ alignSelf: 'flex-start' }}>
            <Button label={s.reopen} size="small" variant="quiet" onPress={() => onAnswer('open')} disabled={busy} aria-label={`${s.reopen}: ${title}`} />
          </View>
        )
      ) : null}
    </View>
  );
}

/**
 * The same check on several entries of one section, answered once: "5 deliverables have no
 * acceptance criteria", with the entries it names, "Fix now" on each when the check names a gap,
 * one answer for all, and the points one by one for the exceptions.
 */
function CheckGroup({
  kind,
  code,
  points,
  canAnswer,
  busy,
  onAnswer,
  onAnswerAll,
  onFix,
}: {
  kind: PlanKind;
  code: PlanCheckCode;
  points: Point[];
  canAnswer: boolean;
  busy: boolean;
  onAnswer: (point: Point, response: ChallengeResponse) => void;
  onAnswerAll: (response: 'accepted' | 'adjusted' | 'dismissed') => void;
  onFix: (point: Point) => void;
}) {
  const t = useTheme();
  const s = t.m.secondOpinion;
  const [oneByOne, setOneByOne] = useState(false);
  const title = pluralise(t.locale, s.groups[code], points.length);
  const open = points.filter((p) => p.response === 'open');
  const gap = isGapCheck(code);
  const nameOf = (p: Point) => p.subject ?? sectionWords(t.m, kind, p.section).title;
  return (
    <View role="group" aria-label={title} style={{ gap: space[3], paddingVertical: space[4] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
        <SectionLink kind={kind} point={{ section: points[0]!.section, entryId: null }} />
        <Status tone={open.length > 0 ? RESPONSE_TONE.open : RESPONSE_TONE.accepted} label={open.length > 0 ? pluralise(t.locale, s.groupOpen, open.length) : s.allAnswered} />
      </View>
      <Text variant="body" weight="600">
        {title}
      </Text>
      <Part label={s.fix} text={t.m.planCheckFixes[code]} />
      <View role="list" aria-label={title}>
        {points.map((p) => (
          <View key={p.id} role="listitem" style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], paddingVertical: space[1], flexWrap: 'wrap' }}>
            <Press
              role="button"
              aria-label={interpolate(s.showIn, { section: nameOf(p) })}
              onPress={() => showInPlan(p, t.c.ink, t.prefs.reduceMotion)}
              ring="inner"
              style={{ flex: 1, minWidth: 140, minHeight: t.touch ? 44 : 32, justifyContent: 'center', borderRadius: radius.xs }}
            >
              <Text variant="footnote" autoDirection numberOfLines={2}>
                {nameOf(p)}
              </Text>
            </Press>
            {p.response !== 'open' ? <Status tone={RESPONSE_TONE[p.response]} label={answerLabel(t.m, p)} /> : null}
            {canAnswer && gap && p.response === 'open' ? (
              <Button label={s.fixNow} variant="secondary" onPress={() => onFix(p)} disabled={busy} aria-label={`${s.fixNow}: ${nameOf(p)}`} />
            ) : null}
          </View>
        ))}
      </View>
      {canAnswer && open.length > 0 ? (
        <View style={{ gap: space[2] }}>
          <Text variant="caption" tone="muted" weight="600">
            {s.answerAll}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            {/* A gap is closed by filling it, so a group of gaps cannot be accepted all at once. */}
            {gap ? null : <Button label={s.acceptAll} variant="primary" onPress={() => onAnswerAll('accepted')} disabled={busy} aria-label={`${s.acceptAll}: ${title}`} />}
            <Button label={s.adjustAll} onPress={() => onAnswerAll('adjusted')} disabled={busy} aria-label={`${s.adjustAll}: ${title}`} />
            <Button label={s.dismissAll} variant="quiet" onPress={() => onAnswerAll('dismissed')} disabled={busy} aria-label={`${s.dismissAll}: ${title}`} />
          </View>
        </View>
      ) : null}
      <View style={{ alignSelf: 'flex-start' }}>
        <Button label={oneByOne ? s.hideList : s.oneByOne} variant="quiet" aria-expanded={oneByOne} onPress={() => setOneByOne((v) => !v)} />
      </View>
      {oneByOne
        ? points.map((p) => (
            <View key={p.id}>
              <Divider />
              <PointView kind={kind} point={p} canAnswer={canAnswer} busy={busy} onAnswer={(r) => onAnswer(p, r)} onFix={() => onFix(p)} />
            </View>
          ))
        : null}
    </View>
  );
}

function Group({ title, icon, children }: { title: string; icon: 'checks' | 'deputy'; children: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ gap: space[1] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], marginTop: space[3] }}>
        {icon === 'deputy' ? <DeputyStone size={12} /> : <Icon icon={ListChecksIcon} size={16} color={t.c.inkMuted} />}
        <Text variant="headline" level={3}>
          {title}
        </Text>
      </View>
      {children}
    </View>
  );
}

/** The checks, with identical checks on one section gathered into one group, in the order they first appear. */
function gatherChecks(checks: readonly Point[]): ({ point: Point } | { code: PlanCheckCode; points: Point[] })[] {
  const byKey = new Map<string, Point[]>();
  for (const p of checks) {
    const key = p.code ? `${p.code}:${p.section}` : p.id;
    byKey.set(key, [...(byKey.get(key) ?? []), p]);
  }
  return [...byKey.values()].map((points) => (points.length > 1 && points[0]!.code ? { code: points[0]!.code, points } : { point: points[0]! }));
}

const norm = (text: string) => text.trim().toLocaleLowerCase();

/** The contract's acceptance criteria that fit this deliverable, then those for every deliverable. */
function criteriaFor(subject: string | null, acceptance: readonly Acceptance[]): Acceptance[] {
  const name = norm(subject ?? '');
  const fits = (a: Acceptance) => a.deliverable !== null && name !== '' && (norm(a.deliverable).includes(name) || name.includes(norm(a.deliverable)));
  return [...acceptance.filter(fits), ...acceptance.filter((a) => a.deliverable === null)];
}

/**
 * The second opinion on a draft: Almodeer's certain checks and Deputy's points, each answered by the
 * manager. Approval waits until every point has an answer. A check that names an empty cell is
 * answered by filling it in, with the contract's confirmed wording offered as a start; a check on
 * a whole section or on who is accountable opens that section's editor.
 */
export function SecondOpinion({
  kind,
  versionId,
  review,
  points,
  canAsk,
  canAnswer,
  pageSaysHandWritten,
  content,
  planRowVersion,
  acceptance,
  onEditSection,
}: {
  kind: PlanKind;
  versionId: string;
  review: Review | null;
  points: Point[];
  canAsk: boolean;
  canAnswer: boolean;
  /** The page already says its text is hand-written test text, so the panel need not say it again. */
  pageSaysHandWritten: boolean;
  content: PlanContent;
  /** The draft's version, which a fix is saved against. */
  planRowVersion: number;
  /** The contract's confirmed acceptance criteria, offered when a deliverable's acceptance is empty. */
  acceptance: readonly Acceptance[];
  /** Opens the editor of the section a point names, to fix it there. */
  onEditSection: (point: Point) => void;
}) {
  const t = useTheme();
  const s = t.m.secondOpinion;
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const toast = useToast();
  const phone = t.layout === 'phone';
  const [reasonFor, setReasonFor] = useState<{ points: Point[]; response: 'adjusted' | 'dismissed'; about: string } | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [fixing, setFixing] = useState<Point | null>(null);
  const [fixText, setFixText] = useState('');
  const [fixError, setFixError] = useState<string | null>(null);
  const refresh = () => {
    void qc.invalidateQueries(trpc.plans.pathFilter());
    void qc.invalidateQueries(trpc.readiness.pathFilter());
  };

  const ask = useMutation(
    trpc.plans.challenge.mutationOptions({
      // Pending until the plan is read again with its run, so "Reviewing the plan" shows from the tap on.
      onSuccess: () => Promise.all([qc.invalidateQueries(trpc.plans.pathFilter()), qc.invalidateQueries(trpc.readiness.pathFilter())]),
      onError: (e) => toast.error(planErrorText(t.m, e)),
    }),
  );
  const answered = {
    onSuccess: () => {
      setReasonFor(null);
      refresh();
    },
    onError: (e: unknown) => {
      if (reasonFor) setReasonError(planErrorText(t.m, e));
      else toast.error(planErrorText(t.m, e));
      refresh();
    },
  };
  const respond = useMutation(trpc.plans.respond.mutationOptions(answered));
  const respondAll = useMutation(trpc.plans.respondAll.mutationOptions(answered));
  // The cell is saved into the draft, then the point is accepted: the server accepts it only once the gap is filled.
  const fix = useMutation({
    mutationFn: async ({ point, text }: { point: Point; text: string }) => {
      const column = point.code ? GAP_CELLS[point.code] : undefined;
      const section = content.sections[point.section];
      if (!column || !point.entryId || section?.block !== 'table') throw new Error('invalid');
      const rows = section.rows.map((r) => (r.id === point.entryId ? { ...r, cells: { ...r.cells, [column]: text } } : r));
      await client.plans.editSection.mutate({ versionId, rowVersion: planRowVersion, section: point.section, value: { ...section, rows } });
      await client.plans.respond.mutate({ challengeId: point.id, rowVersion: point.rowVersion, response: 'accepted' });
    },
    onSuccess: () => {
      setFixing(null);
      toast.success(s.fixed);
      refresh();
    },
    onError: (e) => {
      setFixError(planErrorText(t.m, e));
      refresh();
    },
  });
  const busy = respond.isPending || respondAll.isPending || fix.isPending;

  const running = isRunning(review?.status) || ask.isPending;
  const checks = points.filter((p) => p.origin === 'check');
  const deputy = points.filter((p) => p.origin === 'deputy');
  const open = points.filter((p) => p.response === 'open').length;
  const titleOf = (point: Point) => (point.origin === 'check' && point.code ? t.m.planChecks[point.code] : (point.weakness ?? ''));
  const askReason = (pts: Point[], response: 'adjusted' | 'dismissed', about: string) => {
    setReason(pts.length === 1 ? (pts[0]!.reason ?? '') : '');
    setReasonError(null);
    setReasonFor({ points: pts, response, about });
  };
  const answer = (point: Point, response: ChallengeResponse) => {
    if (response === 'adjusted' || response === 'dismissed') {
      askReason([point], response, titleOf(point));
      return;
    }
    respond.mutate({ challengeId: point.id, rowVersion: point.rowVersion, response });
  };
  const answerAll = (group: Point[], title: string, response: 'accepted' | 'adjusted' | 'dismissed') => {
    const still = group.filter((p) => p.response === 'open');
    if (response === 'accepted') respondAll.mutate({ challengeIds: still.map((p) => p.id), response });
    else askReason(still, response, title);
  };
  const startFix = (point: Point) => {
    const column = point.code ? GAP_CELLS[point.code] : undefined;
    if (!column || !point.entryId) {
      onEditSection(point);
      return;
    }
    const section = content.sections[point.section];
    const row = section?.block === 'table' ? section.rows.find((r) => r.id === point.entryId) : undefined;
    setFixText(row?.cells[column] ?? '');
    setFixError(null);
    setFixing(point);
  };
  const askButton = canAsk ? (
    <Button
      label={review ? s.askAgain : s.ask}
      variant={review && !review.stale ? 'secondary' : 'primary'}
      size="small"
      onPress={() => ask.mutate({ versionId })}
      loading={ask.isPending}
      disabled={running}
    />
  ) : null;

  const fixColumn = fixing?.code ? GAP_CELLS[fixing.code] : undefined;
  const fixColumnName = fixing && fixColumn ? (sectionWords(t.m, kind, fixing.section).columns?.[fixColumn] ?? fixColumn) : '';
  const offered = fixing && kind === 'scope' && fixColumn === 'acceptance' ? criteriaFor(fixing.subject, acceptance) : [];
  const many = (reasonFor?.points.length ?? 0) > 1;

  return (
    <Card tone="deputy" padding={phone ? space[4] : space[5]}>
      <View nativeID="second-opinion" style={{ gap: space[3] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], flexWrap: 'wrap' }}>
          <View style={{ flex: 1, minWidth: 180, gap: 2 }}>
            <Text variant="title2" level={2}>
              {s.title}
            </Text>
            {review && !running ? (
              <Text variant="footnote" tone={open > 0 ? 'primary' : 'success'} weight="600">
                {open > 0 ? pluralise(t.locale, s.open, open) : s.allAnswered}
              </Text>
            ) : null}
          </View>
          {askButton}
        </View>
        {/* What the points are and what to do with each, always under the title (UX-24). */}
        <Text variant="footnote" tone="muted">
          {review ? s.intro : `${s.notRun} ${s.intro}`}
        </Text>
        {running ? (
          <Notice tone="deputy" busy>
            {s.running}
          </Notice>
        ) : null}
        {review?.stale ? <Notice tone="warning">{s.stale}</Notice> : null}
        {review?.status === 'failed' ? <Notice tone="warning">{s.failed}</Notice> : null}
        {review?.errorCode === 'not_configured' && review.status === 'succeeded' ? <Notice>{s.deputyOff}</Notice> : null}
        {review?.handWritten && deputy.length > 0 && !pageSaysHandWritten ? <HandWrittenNote /> : null}
        {review ? (
          <>
            <Group title={s.checks} icon="checks">
              {checks.length === 0 ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], paddingVertical: space[2] }}>
                  <Icon icon={CheckCircleIcon} size={16} color={t.c.green} weight="fill" />
                  <Text variant="footnote" tone="muted">
                    {s.none}
                  </Text>
                </View>
              ) : (
                gatherChecks(checks).map((item, i) => (
                  <View key={'point' in item ? item.point.id : `${item.code}-${item.points[0]!.section}`}>
                    {i > 0 ? <Divider /> : null}
                    {'point' in item ? (
                      <PointView kind={kind} point={item.point} canAnswer={canAnswer} busy={busy} onAnswer={(r) => answer(item.point, r)} onFix={() => startFix(item.point)} />
                    ) : (
                      <CheckGroup
                        kind={kind}
                        code={item.code}
                        points={item.points}
                        canAnswer={canAnswer}
                        busy={busy}
                        onAnswer={answer}
                        onAnswerAll={(r) => answerAll(item.points, pluralise(t.locale, s.groups[item.code], item.points.length), r)}
                        onFix={startFix}
                      />
                    )}
                  </View>
                ))
              )}
            </Group>
            {review.errorCode !== 'not_configured' ? (
              <Group title={s.deputy} icon="deputy">
                {running && deputy.length === 0 ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], paddingVertical: space[2] }}>
                    <Spinner />
                    <Text variant="footnote" tone="deputy">
                      {s.running}
                    </Text>
                  </View>
                ) : deputy.length === 0 && review.status === 'succeeded' ? (
                  <Text variant="footnote" tone="muted" style={{ paddingVertical: space[2] }}>
                    {s.none}
                  </Text>
                ) : (
                  deputy.map((p, i) => (
                    <View key={p.id}>
                      {i > 0 ? <Divider /> : null}
                      <PointView kind={kind} point={p} canAnswer={canAnswer} busy={busy} onAnswer={(r) => answer(p, r)} onFix={() => startFix(p)} />
                    </View>
                  ))
                )}
              </Group>
            ) : null}
          </>
        ) : null}
      </View>
      <Sheet
        open={reasonFor !== null}
        onClose={() => setReasonFor(null)}
        title={
          !reasonFor
            ? ''
            : many
              ? pluralise(t.locale, reasonFor.response === 'adjusted' ? s.adjustAllTitle : s.dismissAllTitle, reasonFor.points.length)
              : reasonFor.response === 'adjusted'
                ? s.adjustTitle
                : s.dismissTitle
        }
        description={reasonFor?.about || undefined}
        width={520}
        footer={
          <>
            <Button label={t.m.common.cancel} onPress={() => setReasonFor(null)} block={phone} />
            <Button
              label={reasonFor?.response === 'adjusted' ? (many ? s.adjustAll : s.adjust) : many ? s.dismissAll : s.dismiss}
              variant="primary"
              loading={respond.isPending || respondAll.isPending}
              block={phone}
              onPress={() => {
                if (!reasonFor) return;
                if (reason.trim() === '') {
                  setReasonError(s.reasonRequired);
                  return;
                }
                const [only] = reasonFor.points;
                if (!many && only) respond.mutate({ challengeId: only.id, rowVersion: only.rowVersion, response: reasonFor.response, reason: reason.trim() });
                else respondAll.mutate({ challengeIds: reasonFor.points.map((p) => p.id), response: reasonFor.response, reason: reason.trim() });
              }}
            />
          </>
        }
      >
        <TextField
          label={reasonFor?.response === 'adjusted' ? s.adjustLabel : s.dismissLabel}
          value={reason}
          onChangeText={(v) => {
            setReason(v);
            if (reasonError) setReasonError(null);
          }}
          multiline
          maxLength={1000}
          error={reasonError}
          autoFocus
        />
      </Sheet>
      <Sheet
        open={fixing !== null}
        onClose={() => setFixing(null)}
        title={interpolate(s.fixTitle, { column: fixColumnName })}
        description={fixing?.subject ?? undefined}
        width={560}
        footer={
          <>
            <Button label={t.m.common.cancel} onPress={() => setFixing(null)} block={phone} />
            <Button
              label={s.fixSave}
              variant="primary"
              loading={fix.isPending}
              block={phone}
              onPress={() => {
                if (!fixing) return;
                if (fixText.trim() === '') {
                  setFixError(t.m.plans.errors.stillMissing);
                  return;
                }
                fix.mutate({ point: fixing, text: fixText.trim() });
              }}
            />
          </>
        }
      >
        <TextField
          label={fixColumnName}
          value={fixText}
          onChangeText={(v) => {
            setFixText(v);
            if (fixError) setFixError(null);
          }}
          multiline
          maxLength={2000}
          error={fixError}
          autoFocus
        />
        {offered.length > 0 ? (
          <View style={{ gap: space[2] }}>
            <Text variant="footnote" weight="600" level={3}>
              {s.fixFromContract}
            </Text>
            <View role="list" aria-label={s.fixFromContract} style={{ gap: space[2] }}>
              {offered.map((a) => (
                <View key={a.id} role="listitem" style={{ gap: space[2], padding: space[3], borderRadius: radius.m, backgroundColor: t.c.surface }}>
                  <Text variant="footnote" autoDirection>
                    {a.text}
                  </Text>
                  <Text variant="caption" tone="muted" autoDirection>
                    {`${a.label} · ${a.deliverable ? interpolate(s.fixFor, { deliverable: a.deliverable }) : s.fixForAll}`}
                  </Text>
                  <View style={{ alignSelf: 'flex-start' }}>
                    <Button label={s.fixUse} variant="secondary" onPress={() => setFixText(a.text)} aria-label={`${s.fixUse}: ${a.text}`} />
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </Sheet>
    </Card>
  );
}
