import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { interpolate, joinList, scopePageWords, slipDay } from '@almodeer/i18n';
import { Act, Acts, Answers, Field, Go, Heading, Menu, Panel, useCopy, useLook, Words } from '../../../kit';
import { DayField } from '../../../kit/parts/DayField';
import { parseDay } from '../../../lib/dates';
import { useSaving } from '../../../lib/useSaving';
import { ExportPanel } from '../../ExportPanel';
import { Refused } from '../../Refused';
import { Ticks } from '../Ticks';
import type { ChangeActs, ChangeSeen, Ending, RequestDocument, SharedWith } from './contract';

/** What opens beside the change request, one at a time. */
export type PaperOpen = 'write' | 'sent' | 'ended' | 'file' | 'cancel' | 'signed' | null;

/** What takes the client's signed paper in, which needs the project's files. */
export type Attach = (onClose: () => void) => ReactNode;

type Tell = (words: string) => void;

/** How far the change request has come, and the one thing to do next with it. */
export function PaperStands({ seen: { page, readOnly, signed }, acts, onOpen, tell }: { seen: ChangeSeen; acts: ChangeActs; onOpen: (open: PaperOpen) => void; tell: Tell }) {
  const { locale, m, layout } = useLook();
  const words = scopePageWords(locale);
  const w = words.change;
  const o = m.outgoing;
  const { busy, error, save } = useSaving();
  const { copy, byHand } = useCopy();
  const { document, today, isPm } = page;
  const wide = layout === 'phone';
  const day = (on: string | null) => (on ? slipDay({ locale, today }, on) : '');
  const press = (act: () => Promise<void>, done: string) => () => save(async () => (await act(), tell(done)));

  if (!document)
    return (
      <Stands says={w.paperCancelled}>
        {readOnly ? null : (
          <Go wide={wide} waiting={busy} onPress={press(acts.compose, w.composed)}>
            {w.compose}
          </Go>
        )}
        {error ? <Refused error={error} /> : null}
      </Stands>
    );

  const { status, gaps, outcome, sentOn, outcomeOn, actions } = document;
  const whole = !gaps.length;
  const says = outcome
    ? interpolate(w.paperEnded[outcome as Ending], { day: day(outcomeOn) })
    : status === 'sent'
      ? interpolate(w.paperSent, { day: day(sentOn) })
      : status === 'approved'
        ? isPm
          ? w.paperApproved
          : w.paperApprovedPm
        : whole
          ? isPm
            ? w.paperReady
            : w.paperReadyPm
          : interpolate(w.paperGaps, { list: joinList(locale, gaps.map((gap) => m.money.changes.gapWords[gap])) });
  const main = readOnly ? null : actions.edit && !whole ? (
    <Go wide={wide} onPress={() => onOpen('write')}>
      {w.write}
    </Go>
  ) : actions.approve ? (
    <Go wide={wide} waiting={busy} onPress={press(acts.approve, o.approved)}>
      {o.approve}
    </Go>
  ) : actions.markSent ? (
    <Go wide={wide} onPress={() => onOpen('sent')}>
      {o.markSent}
    </Go>
  ) : actions.outcome ? (
    <Go wide={wide} onPress={() => onOpen('ended')}>
      {m.money.changes.recordOutcome}
    </Go>
  ) : null;
  const less = readOnly
    ? []
    : [...(actions.reopen ? [{ words: o.reopen, onPress: press(acts.reopen, o.reopened) }] : []), ...(actions.cancel ? [{ words: o.cancel, onPress: () => onOpen('cancel') }] : [])];
  return (
    <Stands says={says}>
      <Acts>
        {main}
        {!readOnly && actions.edit && whole ? <Act onPress={() => onOpen('write')}>{w.changeIt}</Act> : null}
        {actions.export ? <Act onPress={() => onOpen('file')}>{w.file}</Act> : null}
        {actions.export ? <Act onPress={() => save(async () => void (await copy(acts.text(), w.copied)))}>{o.copy}</Act> : null}
        {signed.fileId ? (
          <Act href={`/plan/documents/${signed.fileId}`}>{m.archive.signedCopy.open}</Act>
        ) : signed.canAttach && !readOnly ? (
          <Act onPress={() => onOpen('signed')}>{m.archive.signedCopy.action}</Act>
        ) : null}
        {less.length ? <Menu label={words.more} button={(way) => <Act {...way}>{words.more}</Act>} groups={[less]} /> : null}
      </Acts>
      {byHand}
      {error ? <Refused error={error} /> : null}
    </Stands>
  );
}

function Stands({ says, children }: { says: string; children: ReactNode }) {
  const { locale } = useLook();
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 6 }}>
        <Heading size="name">{scopePageWords(locale).change.paper}</Heading>
        <Words>{says}</Words>
      </View>
      {children}
    </View>
  );
}

export function usePaperPanels({ seen, acts, open, onOpen, tell, attach }: { seen: ChangeSeen; acts: ChangeActs; open: PaperOpen; onOpen: (open: PaperOpen) => void; tell: Tell; attach: Attach | undefined }): ReactNode {
  const { locale, m } = useLook();
  const w = scopePageWords(locale).change;
  const { document, today } = seen.page;
  if (!document || !open) return null;
  const onClose = () => onOpen(null);
  const done = (words: string) => {
    onClose();
    tell(words);
  };
  switch (open) {
    case 'write':
      return <WritePanel of={document} onSave={async (input) => (await acts.write(input), done(w.written))} onClose={onClose} />;
    case 'sent':
      return <SentPanel from={document.approvedOn} today={today} onSave={async (input) => (await acts.sent(input), done(m.outgoing.sentSaved))} onClose={onClose} />;
    case 'ended':
      return <EndedPanel from={document.sentOn} today={today} onSave={async (input) => (await acts.ended(input), done(w.saved))} onClose={onClose} />;
    case 'cancel':
      return <CancelPanel onCancel={async () => (await acts.cancel(), done(w.cancelled))} onClose={onClose} />;
    case 'file':
      return <ExportPanel open onClose={onClose} title={w.file} formats={['docx', 'pdf']} link={acts.file} />;
    case 'signed':
      return attach?.(onClose);
  }
}

const LONGEST = { change: 4000, effect: 2000 };

/** What a change request must say before it goes: the change, and what it does to the scope, the dates and the fee. */
function WritePanel({ of, onSave, onClose }: { of: RequestDocument; onSave: ChangeActs['write']; onClose: () => void }) {
  const { locale, m } = useLook();
  const w = scopePageWords(locale).change;
  const c = m.money.changes;
  const [change, setChange] = useState(of.change);
  const [effects, setEffects] = useState(of.effects);
  const { busy, error, save } = useSaving();
  const effect = (key: keyof typeof effects) => ({ value: effects[key], onChange: (words: string) => setEffects({ ...effects, [key]: words.slice(0, LONGEST.effect) }) });
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.paper}
      foot={
        <>
          {error ? <Refused error={error} /> : null}
          <Go wide waiting={busy} onPress={() => save(() => onSave({ change: change.trim(), effects: { scope: effects.scope.trim(), dates: effects.dates.trim(), fee: effects.fee.trim() } }))}>
            {w.keep}
          </Go>
        </>
      }
    >
      <View style={{ gap: 22 }}>
        <Field label={c.changeField} kind="lines" help={c.changeHelp} value={change} onChange={(words) => setChange(words.slice(0, LONGEST.change))} />
        <Field label={c.scopeField} kind="lines" {...effect('scope')} />
        <Field label={c.datesField} kind="lines" {...effect('dates')} />
        <Field label={c.feeField} help={c.feeHelp} {...effect('fee')} />
      </View>
    </Panel>
  );
}

const SHARED: readonly SharedWith[] = ['team', 'sponsor', 'observer'];
const within = (typed: string, from: string | null, to: string) => {
  const day = parseDay(typed);
  return day && day <= to && (!from || day >= from) ? day : null;
};

/** The day somebody sent it from their own email, and who else may read it. Nothing is sent from here. */
function SentPanel({ from, today, onSave, onClose }: { from: string | null; today: string; onSave: ChangeActs['sent']; onClose: () => void }) {
  const { locale, m } = useLook();
  const w = scopePageWords(locale).change;
  const o = m.outgoing;
  const [on, setOn] = useState(today);
  const [share, setShare] = useState<string[]>([]);
  const { busy, error, save } = useSaving();
  const day = within(on, from, today);
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.sentTitle}
      foot={
        <>
          {error ? <Refused error={error} /> : null}
          <Go wide waiting={busy} notYet={day ? null : w.sentWrong} onPress={() => save(() => onSave({ on: day!, share: SHARED.filter((role) => share.includes(role)) }))}>
            {o.markSent}
          </Go>
        </>
      }
    >
      <View style={{ gap: 22 }}>
        <Words tone="mute">{o.nothingSent}</Words>
        <DayField label={o.sentField} value={on} onChange={setOn} />
        <View style={{ gap: 6 }}>
          <Ticks label={w.share} of={SHARED.map((id) => ({ id, words: o.shareRoles[id] }))} chosen={share} onChange={setShare} />
          <Words as="note" tone="mute">
            {w.shareHelp}
          </Words>
        </View>
      </View>
    </Panel>
  );
}

const ENDINGS: readonly Ending[] = ['signed', 'declined', 'withdrawn'];

/** What the client answered, and its day. It is recorded once. */
function EndedPanel({ from, today, onSave, onClose }: { from: string | null; today: string; onSave: ChangeActs['ended']; onClose: () => void }) {
  const { locale, m } = useLook();
  const w = scopePageWords(locale).change;
  const [outcome, setOutcome] = useState<Ending | null>(null);
  const [on, setOn] = useState(today);
  const { busy, error, save } = useSaving();
  const day = within(on, from, today);
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.outcomeTitle}
      foot={
        <>
          {error ? <Refused error={error} /> : null}
          <Go wide waiting={busy} notYet={outcome ? (day ? null : w.answeredWrong) : w.outcomeMissing} onPress={() => save(() => onSave({ outcome: outcome!, on: day! }))}>
            {m.money.changes.recordOutcome}
          </Go>
        </>
      }
    >
      <View style={{ gap: 22 }}>
        <Answers label={w.outcomeTitle} answers={ENDINGS.map((id) => ({ id, words: m.money.changes.outcomes[id] }))} chosen={outcome} onAnswer={setOutcome} />
        <DayField label={w.answeredOn} value={on} onChange={setOn} />
        <Words as="note" tone="mute">
          {w.once}
        </Words>
      </View>
    </Panel>
  );
}

function CancelPanel({ onCancel, onClose }: { onCancel: () => Promise<void>; onClose: () => void }) {
  const { locale, m } = useLook();
  const w = scopePageWords(locale).change;
  const { busy, error, save } = useSaving();
  return (
    <Panel
      open
      onClose={onClose}
      title={w.cancelTitle}
      foot={
        <>
          {error ? <Refused error={error} /> : null}
          <Go wide waiting={busy} onPress={() => save(onCancel)}>
            {m.outgoing.cancel}
          </Go>
        </>
      }
    >
      <Words tone="mute">{w.cancelBody}</Words>
    </Panel>
  );
}
