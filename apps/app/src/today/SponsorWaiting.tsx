/**
 * Above the sponsor's short list, "Waiting for your decision" «بانتظار قرارك» (docs/one-today.md section
 * 5.6; decision E134): the questions addressed to them across their projects, each captioned as block 5
 * of a project's home captions it, and the values due of the benefits they own, archived projects
 * included, each led by its project's dot and code, the earliest date first. A question's button opens
 * its answer sheet here, and a value's its value sheet; a row of the list below still opens that
 * project's home. Nothing here is anyone's check-in.
 */
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';
import { acrossOrder, type SponsorQuestion } from '@almodeer/domain';
import { askCaption, benefitDueCaption } from '@almodeer/i18n';
import { projectIdentity, space } from '@almodeer/tokens';
import { RecordSheet } from '../benefits/Sheets';
import { useTRPC } from '../lib/trpc';
import { InProject } from '../state/session';
import { AnswerSheet } from '../status/AnswerSheet';
import type { SponsorProject } from '../status/data';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../ui';
import { ActionStack, type ActionCard } from '../visuals';

type Waiting =
  | { kind: 'ask'; key: string; projectId: string; date: string | null; ask: SponsorQuestion }
  | { kind: 'due'; key: string; projectId: string; date: string; benefitId: string; title: string; period: string; since: string };

/** The sponsor's questions and values due across their projects, the earliest date first, then by the list's order. */
export function sponsorWaiting(projects: readonly SponsorProject[]): Waiting[] {
  const items: Waiting[] = projects.flatMap((p) => [
    ...p.asks.map((ask) => ({ kind: 'ask' as const, key: `${p.id}:ask:${ask.id}`, projectId: p.id, date: ask.decideBy, ask })),
    ...p.due.map((d) => ({ kind: 'due' as const, key: `${p.id}:due:${d.benefitId}`, projectId: p.id, date: d.since, benefitId: d.benefitId, title: d.title, period: d.period, since: d.since })),
  ]);
  return acrossOrder(
    items,
    projects.map((p) => ({ projectId: p.id, status: p.status, contract: p.contract, name: p.name })),
  );
}

export function SponsorWaiting({ projects }: { projects: readonly SponsorProject[] }) {
  const t = useTheme();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const a = t.m.sponsor.home.asks;
  const [answering, setAnswering] = useState<{ projectId: string; ask: SponsorQuestion } | null>(null);
  const [recording, setRecording] = useState<{ projectId: string; benefitId: string; period: string } | null>(null);
  const waiting = sponsorWaiting(projects);
  if (waiting.length === 0) return null;
  const byId = new Map(projects.map((p) => [p.id, p]));
  const cards: ActionCard[] = waiting.map((w) => {
    const p = byId.get(w.projectId)!;
    const project = { code: p.code, name: p.name, color: projectIdentity(p.identity) };
    if (w.kind === 'ask') {
      const caption = askCaption(t.locale, w.ask);
      const answer = () => setAnswering({ projectId: w.projectId, ask: w.ask });
      return {
        key: w.key,
        project,
        eyebrow: caption.date ? `${caption.kind} · ${caption.date}` : caption.kind,
        eyebrowLate: w.ask.late,
        title: w.ask.question,
        userTitle: true,
        detail: w.ask.why ?? undefined,
        action: { label: w.ask.asks === 'approve' ? a.buttons.approve : a.buttons.decide, onPress: answer },
        onOpen: answer,
        opens: 'button',
        testID: 'sponsor-waiting-ask',
      };
    }
    const record = () => setRecording({ projectId: w.projectId, benefitId: w.benefitId, period: w.period });
    return {
      key: w.key,
      project,
      eyebrow: benefitDueCaption(t.locale, w.since),
      title: w.title,
      userTitle: true,
      action: { label: t.m.benefits.due.record, onPress: record },
      onOpen: record,
      opens: 'button',
      testID: 'sponsor-waiting-due',
    };
  });
  return (
    <View style={{ gap: space[3] }} testID="sponsor-waiting">
      <View style={{ minHeight: 36, justifyContent: 'center' }}>
        <Text variant="title2" level={2}>
          {t.m.today.decisionsTitle}
        </Text>
      </View>
      <ActionStack cards={cards} label={t.m.today.decisionsTitle} />
      <AnswerSheet ask={answering?.ask ?? null} managerName={null} projectId={answering?.projectId} onClose={() => setAnswering(null)} />
      {recording ? (
        <InProject projectId={recording.projectId}>
          <RecordSheet
            benefitId={recording.benefitId}
            period={recording.period}
            onClose={() => {
              setRecording(null);
              void qc.invalidateQueries({ queryKey: trpc.sponsor.projects.queryKey() });
            }}
          />
        </InProject>
      ) : null}
    </View>
  );
}
