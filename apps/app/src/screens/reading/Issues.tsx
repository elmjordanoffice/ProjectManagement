import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { space } from '@almodeer/tokens';
import { formatDate, interpolate } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useTheme } from '../../theme/ThemeProvider';
import { Button, Card, DeputyStone, Sheet, Status, Tag, Text, TextField } from '../../ui';
import { ArrowCounterClockwiseIcon, CheckIcon } from '../../ui/icons';
import { PassageList } from './Passage';
import { ANSWER_TONE, LEVEL_TONE } from '../../ui/statusColours';

export type Finding = AppRouterOutputs['reading']['findings'][number];
export type Question = AppRouterOutputs['reading']['questions'][number];


function Said({ children }: { children: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'flex-start' }}>
      <View style={{ paddingTop: 7 }}>
        <DeputyStone size={10} />
      </View>
      <Text variant="body" autoDirection style={{ flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}

/** A gap, contradiction or unclear wording Deputy raised, with the passages involved. */
export function FindingCard({
  finding,
  onSettle,
  onReopen,
  onDecide,
  busy,
}: {
  finding: Finding;
  onSettle: (finding: Finding, status: 'resolved' | 'dismissed') => void;
  onReopen: (finding: Finding) => void;
  /** "Decide this issue", on an open contradiction or ambiguity (docs/living-plans.md section 10.4). */
  onDecide?: (finding: Finding) => void;
  busy: boolean;
}) {
  const t = useTheme();
  const phone = t.layout === 'phone';
  const open = finding.status === 'open';
  return (
    <Card deputy={open} padding={phone ? space[5] : space[6]}>
      <View style={{ gap: space[4] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[3] }}>
          <Tag label={t.m.findings.kinds[finding.kind]} />
          <Status tone={LEVEL_TONE[finding.severity]} label={t.m.findings.severity[finding.severity]} />
          {!open ? <Status tone={ANSWER_TONE[finding.status]} label={t.m.findings.statuses[finding.status]} /> : null}
        </View>
        <Text variant="title2" level={2} autoDirection>
          {finding.title}
        </Text>
        <Said>{finding.explanation}</Said>
        {finding.note ? (
          <View style={{ gap: 2 }}>
            <Text variant="footnote" tone="muted">
              {t.m.findings.noteLabel}
            </Text>
            <Text variant="body" autoDirection>
              {finding.note}
            </Text>
          </View>
        ) : null}
        {finding.citations.length > 0 ? (
          <View style={{ gap: space[3], paddingTop: space[4], borderTopWidth: 1, borderTopColor: t.c.cardEdge }}>
            <PassageList citations={finding.citations} />
          </View>
        ) : null}
        <View style={{ flexDirection: phone ? 'column' : 'row', gap: space[2] }}>
          {open ? (
            <>
              <Button label={t.m.findings.resolve} icon={CheckIcon} onPress={() => onSettle(finding, 'resolved')} disabled={busy} block={phone} />
              {onDecide && (finding.kind === 'contradiction' || finding.kind === 'ambiguity') ? (
                <Button label={t.m.money.decisions.decideIssue} variant="secondary" onPress={() => onDecide(finding)} disabled={busy} block={phone} />
              ) : null}
              <Button label={t.m.findings.dismiss} variant="quiet" onPress={() => onSettle(finding, 'dismissed')} disabled={busy} block={phone} />
            </>
          ) : (
            <Button label={t.m.findings.reopen} icon={ArrowCounterClockwiseIcon} onPress={() => onReopen(finding)} disabled={busy} block={phone} />
          )}
        </View>
      </View>
    </Card>
  );
}

/** Settling an issue: resolved or dismissed, with an optional note on how. */
export function SettleSheet({
  target,
  onClose,
  onSubmit,
  busy,
}: {
  target: { finding: Finding; status: 'resolved' | 'dismissed' } | null;
  onClose: () => void;
  onSubmit: (note: string) => void;
  busy: boolean;
}) {
  const t = useTheme();
  const phone = t.layout === 'phone';
  const [note, setNote] = useState('');
  useEffect(() => setNote(''), [target?.finding.id, target?.status]);
  const resolving = target?.status === 'resolved';
  return (
    <Sheet
      open={target !== null}
      onClose={onClose}
      title={resolving ? t.m.findings.resolveTitle : t.m.findings.dismissTitle}
      description={target?.finding.title}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={resolving ? t.m.findings.resolve : t.m.findings.dismiss} variant="primary" onPress={() => onSubmit(note)} loading={busy} block={phone} />
        </>
      }
    >
      <TextField label={t.m.findings.noteLabel} help={t.m.findings.noteHelp} value={note} onChangeText={setNote} multiline maxLength={2000} />
    </Sheet>
  );
}

/** A question only the PM can answer. The answer is saved as a source of its own. */
export function QuestionCard({
  question,
  onAnswer,
  onSetAside,
  onBringBack,
  busy,
}: {
  question: Question;
  onAnswer: (question: Question, answer: string) => void;
  onSetAside: (question: Question) => void;
  onBringBack: (question: Question) => void;
  busy: boolean;
}) {
  const t = useTheme();
  const phone = t.layout === 'phone';
  const [answer, setAnswer] = useState('');
  const open = question.status === 'open';
  return (
    <Card deputy={open} padding={phone ? space[5] : space[6]}>
      <View style={{ gap: space[4] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
          {/* An open question is waiting, a neutral state: grey, not amber (UX-46). */}
          <Status tone={ANSWER_TONE[question.status]} label={t.m.questions.statuses[question.status]} />
        </View>
        <Said>{question.text}</Said>
        <View style={{ gap: 2 }}>
          <Text variant="footnote" tone="muted">
            {t.m.questions.why}
          </Text>
          <Text variant="body" autoDirection>
            {question.why}
          </Text>
        </View>
        {question.citations.length > 0 ? (
          <View style={{ paddingTop: space[4], borderTopWidth: 1, borderTopColor: t.c.cardEdge }}>
            <PassageList citations={question.citations} />
          </View>
        ) : null}
        {question.status === 'answered' && question.answer ? (
          <View style={{ gap: 2, paddingTop: space[4], borderTopWidth: 1, borderTopColor: t.c.cardEdge }}>
            <Text variant="footnote" tone="muted">
              {question.answeredAt ? interpolate(t.m.questions.answeredOn, { date: formatDate(t.locale, question.answeredAt, 'long', 'local') }) : t.m.questions.answerLabel}
            </Text>
            <Text variant="body" autoDirection>
              {question.answer}
            </Text>
          </View>
        ) : null}
        {open ? (
          <View style={{ gap: space[3] }}>
            <TextField label={t.m.questions.answerLabel} help={t.m.questions.answerHelp} value={answer} onChangeText={setAnswer} multiline maxLength={5000} />
            <View style={{ flexDirection: phone ? 'column' : 'row', gap: space[2] }}>
              <Button label={t.m.questions.save} onPress={() => onAnswer(question, answer)} disabled={busy || answer.trim() === ''} block={phone} />
              <Button label={t.m.questions.setAside} variant="quiet" onPress={() => onSetAside(question)} disabled={busy} block={phone} />
            </View>
          </View>
        ) : null}
        {question.status === 'dismissed' ? (
          <View style={{ gap: space[2] }}>
            <Text variant="footnote" tone="muted">
              {t.m.questions.setAsideNote}
            </Text>
            <View style={{ flexDirection: 'row' }}>
              <Button label={t.m.questions.bringBack} icon={ArrowCounterClockwiseIcon} onPress={() => onBringBack(question)} disabled={busy} block={phone} />
            </View>
          </View>
        ) : null}
      </View>
    </Card>
  );
}
