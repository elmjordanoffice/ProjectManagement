import { View } from 'react-native';
import { interpolate, isolateName, scopePageWords, slipDay } from '@almodeer/i18n';
import { Brought } from '../../../drafts/Brought';
import { useForm } from '../../../drafts/useDraft';
import { Answers, Field, Go, Heading, Row, Rows, Unfolds, useLook, Words } from '../../../kit';
import { useSaving } from '../../../lib/useSaving';
import type { ChangePage } from '../../../money/data';
import { optionConsequence, optionLabel } from '../../../money/decisionWords';
import { Refused } from '../../Refused';
import type { RequestDecision } from './contract';
import { Said } from './Said';

const LONGEST = 2000;

/**
 * The answer, given here: one of the three with what follows from each, then why. On a phone the three stand by their names alone,
 * under a page whose large thing asks for the answer already, so they are seen together; what follows is under the one that is chosen.
 * The project manager gives it; the others read what it can be.
 */
export function AnswerIt({ page: { canDecide, decisions, currentDecisionId }, readOnly, onAnswer }: { page: ChangePage; readOnly: boolean; onAnswer: (optionId: string, reason: string) => Promise<void> }) {
  const { locale, layout } = useLook();
  const phone = layout === 'phone';
  const w = scopePageWords(locale).change;
  const form = useForm('requestReason', currentDecisionId, { option: null as string | null, reason: '' });
  const { reason } = form.written;
  const { busy, error, save } = useSaving();
  const decision = decisions.find(({ id }) => id === currentDecisionId);
  if (!decision || readOnly) return null;
  const option = decision.options.some(({ id }) => id === form.written.option) ? form.written.option : null;
  const options = decision.options.map((one) => ({ id: one.id, words: optionLabel(locale, one), does: optionConsequence(locale, one) ?? undefined }));
  if (!canDecide)
    return (
      <View style={{ gap: 8 }}>
        <Heading size="name">{w.can}</Heading>
        <Rows label={w.can}>
          {options.map(({ id, words, does }) => (
            <Row key={id} plain name={words} note={does} />
          ))}
        </Rows>
        <Words as="note" tone="mute">
          {w.pm}
        </Words>
      </View>
    );
  return (
    <View style={{ gap: 14 }}>
      {phone ? null : <Heading size="name">{w.answer}</Heading>}
      <Answers label={w.answer} answers={phone ? options.map((one) => (one.id === option ? one : { ...one, does: undefined })) : options} chosen={option} onAnswer={(id) => form.set({ option: id })} />
      <Unfolds open={!!option} style={{ gap: 14 }}>
        <Brought of={form} />
        <Field label={w.why} kind="lines" help={w.whyHelp} value={reason} onChange={(words) => form.set({ reason: words.slice(0, LONGEST) })} />
        {error ? <Refused error={error} /> : null}
        <Go wide={phone} waiting={busy} notYet={reason.trim() ? null : w.whyMissing} onPress={() => save(() => onAnswer(option!, reason.trim()).then(form.letGo))}>
          {w.save}
        </Go>
      </Unfolds>
    </View>
  );
}

/** The answer that was given, why, by whom and when. Where the client was asked, their answer opens it again. */
export function Answered({ page, readOnly, onAgain }: { page: ChangePage; readOnly: boolean; onAgain: () => Promise<void> }) {
  const { locale, layout } = useLook();
  const w = scopePageWords(locale).change;
  const { busy, error, save } = useSaving();
  const decision = page.decisions.find(({ id }) => id === page.currentDecisionId);
  if (!decision || decision.status !== 'decided') return null;
  return (
    <View style={{ gap: 8 }}>
      <Heading size="name">{w.answered}</Heading>
      <Given of={decision} today={page.today} />
      {decision.chosen === 'ask_client' && !readOnly ? (
        <View style={{ gap: 12, marginTop: 8 }}>
          <Words tone="mute">{w.clientSaid}</Words>
          <Go wide={layout === 'phone'} waiting={busy} onPress={() => save(onAgain)}>
            {w.again}
          </Go>
          {error ? <Refused error={error} /> : null}
        </View>
      ) : null}
    </View>
  );
}

/** What was answered before the client said more. */
export function Earlier({ page: { decisions, currentDecisionId, today } }: { page: ChangePage }) {
  const { locale } = useLook();
  const w = scopePageWords(locale).change;
  const before = decisions.filter(({ id, status }) => id !== currentDecisionId && status === 'decided');
  if (!before.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <Heading size="name">{w.earlier}</Heading>
      {before.map((one) => (
        <Given key={one.id} of={one} today={today} />
      ))}
    </View>
  );
}

function Given({ of: { options, chosen, reason, decidedOn, decidedBy }, today }: { of: RequestDecision; today: string }) {
  const { locale } = useLook();
  const w = scopePageWords(locale).change;
  const option = options.find(({ id }) => id === chosen);
  const day = decidedOn ? slipDay({ locale, today }, decidedOn) : null;
  return (
    <View style={{ gap: 4 }}>
      {option ? <Words weight="600">{optionLabel(locale, option)}</Words> : null}
      {reason ? <Said>{reason}</Said> : null}
      <Words as="note" tone="mute">
        {decidedBy && day ? interpolate(w.by, { name: isolateName(locale, decidedBy), day }) : day}
      </Words>
    </View>
  );
}
