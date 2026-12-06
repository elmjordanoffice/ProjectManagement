import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { space } from '@almodeer/tokens';
import { formatDate, interpolate, pluralise } from '@almodeer/i18n';
import type { ChallengeResponse, PlanKind } from '@almodeer/domain';
import { useTRPC } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, DeputyStone, Divider, Icon, Sheet, Spinner, Status, Text, TextField, useToast } from '../ui';
import { CheckCircleIcon, ListChecksIcon } from '../ui/icons';
import { HandWrittenNote, LabelledText, Notice, RefChips } from './Bits';
import { isRunning, planErrorText, type Point, type Review } from './data';
import { sectionWords } from './Sections';

const RESPONSE_TONE = { open: 'amber', accepted: 'green', adjusted: 'ink', dismissed: 'grey' } as const;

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

/** One point of the second opinion and the manager's answer to it. */
function PointView({ kind, point, canAnswer, busy, onAnswer }: { kind: PlanKind; point: Point; canAnswer: boolean; busy: boolean; onAnswer: (response: ChallengeResponse) => void }) {
  const t = useTheme();
  const s = t.m.secondOpinion;
  const section = sectionWords(t.m, kind, point.section).title;
  const isCheck = point.origin === 'check';
  const title = isCheck && point.code ? t.m.planChecks[point.code] : (point.weakness ?? '');
  return (
    <View role="group" aria-label={title} style={{ gap: space[3], paddingVertical: space[4] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
        <Text variant="caption" tone="muted" style={{ flex: 1 }}>
          {interpolate(s.inSection, { section })}
        </Text>
        <Status tone={RESPONSE_TONE[point.response]} label={s.responses[point.response]} />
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
          {point.respondedBy && point.respondedAt ? (
            <Text variant="footnote" tone="muted">
              {interpolate(s.answered, { response: s.responses[point.response], name: point.respondedBy, date: formatDate(t.locale, point.respondedAt) })}
            </Text>
          ) : null}
          {point.reason ? <LabelledText label={s.reasonLabel} text={point.reason} tone="primary" /> : null}
        </View>
      ) : null}
      {canAnswer ? (
        point.response === 'open' ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            <Button label={s.accept} size="small" variant="primary" onPress={() => onAnswer('accepted')} disabled={busy} aria-label={`${s.accept}: ${title}`} />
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

/**
 * The second opinion on a draft: Almodeer's certain checks and Deputy's points, each answered by the
 * manager. Approval waits until every point has an answer.
 */
export function SecondOpinion({
  kind,
  versionId,
  review,
  points,
  canAsk,
  canAnswer,
  pageSaysHandWritten,
}: {
  kind: PlanKind;
  versionId: string;
  review: Review | null;
  points: Point[];
  canAsk: boolean;
  canAnswer: boolean;
  /** The page already says its text is hand-written test text, so the panel need not say it again. */
  pageSaysHandWritten: boolean;
}) {
  const t = useTheme();
  const s = t.m.secondOpinion;
  const trpc = useTRPC();
  const qc = useQueryClient();
  const toast = useToast();
  const phone = t.layout === 'phone';
  const [reasonFor, setReasonFor] = useState<{ point: Point; response: 'adjusted' | 'dismissed' } | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const refresh = () => void qc.invalidateQueries(trpc.plans.pathFilter());

  const ask = useMutation(
    trpc.plans.challenge.mutationOptions({
      onSuccess: refresh,
      onError: (e) => toast.error(planErrorText(t.m, e)),
    }),
  );
  const respond = useMutation(
    trpc.plans.respond.mutationOptions({
      onSuccess: () => {
        setReasonFor(null);
        refresh();
      },
      onError: (e) => {
        if (reasonFor) setReasonError(planErrorText(t.m, e));
        else toast.error(planErrorText(t.m, e));
        refresh();
      },
    }),
  );

  const running = isRunning(review?.status);
  const checks = points.filter((p) => p.origin === 'check');
  const deputy = points.filter((p) => p.origin === 'deputy');
  const open = points.filter((p) => p.response === 'open').length;
  const answer = (point: Point, response: ChallengeResponse) => {
    if (response === 'adjusted' || response === 'dismissed') {
      setReason(point.reason ?? '');
      setReasonError(null);
      setReasonFor({ point, response });
      return;
    }
    respond.mutate({ challengeId: point.id, rowVersion: point.rowVersion, response });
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
        {!review ? (
          <Text variant="footnote" tone="muted">
            {`${s.notRun} ${s.intro}`}
          </Text>
        ) : null}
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
                checks.map((p, i) => (
                  <View key={p.id}>
                    {i > 0 ? <Divider /> : null}
                    <PointView kind={kind} point={p} canAnswer={canAnswer} busy={respond.isPending} onAnswer={(r) => answer(p, r)} />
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
                      <PointView kind={kind} point={p} canAnswer={canAnswer} busy={respond.isPending} onAnswer={(r) => answer(p, r)} />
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
        title={reasonFor?.response === 'adjusted' ? s.adjustTitle : s.dismissTitle}
        description={reasonFor ? (reasonFor.point.origin === 'check' && reasonFor.point.code ? t.m.planChecks[reasonFor.point.code] : (reasonFor.point.weakness ?? undefined)) : undefined}
        width={520}
        footer={
          <>
            <Button label={t.m.common.cancel} onPress={() => setReasonFor(null)} block={phone} />
            <Button
              label={reasonFor?.response === 'adjusted' ? s.adjust : s.dismiss}
              variant="primary"
              loading={respond.isPending}
              block={phone}
              onPress={() => {
                if (!reasonFor) return;
                if (reason.trim() === '') {
                  setReasonError(s.reasonRequired);
                  return;
                }
                respond.mutate({ challengeId: reasonFor.point.id, rowVersion: reasonFor.point.rowVersion, response: reasonFor.response, reason: reason.trim() });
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
    </Card>
  );
}
