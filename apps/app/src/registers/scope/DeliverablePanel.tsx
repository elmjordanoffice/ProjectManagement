import type { ReactNode } from 'react';
import { View } from 'react-native';
import { QUALITY_STATUSES, type ItemFields } from '@almodeer/domain';
import { byHandWords, checkSaid, deliveredText, feeShare, formatNumber, handSaid, interpolate, isolateName, pluralise, scopePageWords, slipDay, slipDue, slipLateness } from '@almodeer/i18n';
import { Brought } from '../../drafts/Brought';
import { Stone } from '../../drawings';
import { Act, Acts, Answers, Facts, Field, Go, Heading, Lines, NotSaved, Panel, Quote, Row, Rows, Second, useLook, Words } from '../../kit';
import { DayField } from '../../kit/parts/DayField';
import { parseDay } from '../../lib/dates';
import { useSaving } from '../../lib/useSaving';
import { whyNot } from '../../money/why';
import { clauseSource, quotedAt } from '../clauseAt';
import { ClauseSources } from '../clauses';
import type { StepKey } from '../compute';
import type { Check } from '../data';
import { Refused } from '../Refused';
import { useWrittenOver } from '../Stands';
import type { ScopeActs, ScopeDeliverable, ScopeSeen } from './contract';
import { Opens } from './Opens';

export interface DeliverableDoes {
  onClose: () => void;
  onAdd: () => void;
  onCheck: (check: Check) => void;
  onLink: () => void;
  /** Somebody added it by hand: it can be changed, and taken off the list. */
  onChange: () => void;
  onAway: (fact: NonNullable<ScopeDeliverable['fact']>) => Promise<void>;
  /** Its delivery and its acceptance are recorded where its milestone is. */
  onWork: (id: string) => void;
  /** It was accepted with a check open, and that is fine. */
  onFine: () => void;
  /** What someone said of it no longer holds. */
  onAgain: (kind: 'criteria' | 'openChecks') => Promise<void>;
}

/** A deliverable opened from its name: what the contract says of it, its way to acceptance, its checks, and the milestone it hangs on. */
export function DeliverablePanel({ seen: { today, readOnly }, one, onClose, onAdd, onCheck, onLink, onChange, onAway, onWork, onFine, onAgain }: { seen: ScopeSeen; one: ScopeDeliverable } & DeliverableDoes) {
  const { locale } = useLook();
  const words = scopePageWords(locale);
  const w = words.one;
  const { at, fact, due, steps, work, excused, openFine, openWhenAccepted, fee } = one;
  const byHand = fact?.origin === 'manual' ? fact : null;
  const holds = byHand && (byHand.fields as ItemFields<'deliverable'>).description;
  const lacks = !steps.done.criteria && !excused;
  const Main = lacks ? Go : Second;
  return (
    <Panel
      open
      onClose={onClose}
      title={one.name}
      foot={
        readOnly ? undefined : (
          <Acts>
            <Main onPress={onAdd}>{lacks ? words.add.criteria : words.add.check}</Main>
            {work && !steps.done.accepted ? <Act onPress={() => onWork(work.id)}>{steps.done.delivered ? w.answer : w.deliver}</Act> : null}
          </Acts>
        )
      }
    >
      <ClauseSources>
        <View style={{ gap: 28 }}>
          {at ? (
            <View style={{ gap: 6 }}>
              <Heading size="name">{w.from}</Heading>
              <Quote of={quotedAt(at)} source={clauseSource(locale, at) ?? undefined} />
            </View>
          ) : null}
          {holds ? <Words>{holds}</Words> : null}
          <Way one={one} today={today} />
          {excused ? <Said kind="criteria" of={excused} today={today} readOnly={readOnly} onAgain={onAgain} /> : null}
          {openFine ? <Said kind="openChecks" of={openFine} today={today} readOnly={readOnly} onAgain={onAgain} /> : null}
          {openWhenAccepted && !openFine ? (
            <View style={{ gap: 8 }}>
              <Words weight="600">{pluralise(locale, words.state.openChecks, openWhenAccepted)}</Words>
              {readOnly ? null : (
                <Act small onPress={onFine}>
                  {words.excuse.openFine}
                </Act>
              )}
            </View>
          ) : null}
          {steps.checks.length ? (
            <View>
              <Heading size="name">{w.checks}</Heading>
              <Rows label={w.checks}>
                {steps.checks.map((check) => (
                  <Row key={check.id} name={check.check} plain note={<CheckSaid check={check} today={today} />} open={readOnly ? undefined : { onPress: () => onCheck(check) }} />
                ))}
              </Rows>
            </View>
          ) : null}
          <View style={{ gap: 6 }}>
            <Heading size="name">{words.link.title}</Heading>
            {work ? (
              <View style={{ gap: 2 }}>
                <Opens to={{ onPress: () => onWork(work.id) }} name={work.name} />
                <Lines
                  of={[
                    <Facts key="day" of={[work.linked ? null : words.board.suggested, work.on ? slipDue({ locale, today }, { on: work.on, or: work.or, off: work.off }) : null, work.late ? <Late key="late" days={work.late} /> : null]} />,
                    work.delivered ? deliveredText(locale, work.delivered) : null,
                    fee ? interpolate(w.fee, { percent: feeShare(locale, fee) }) : null,
                  ]}
                />
              </View>
            ) : (
              <Words tone="mute">{[due ? `${interpolate(w.due, { day: slipDay({ locale, today }, due) })}.` : null, w.notLinked].filter(Boolean).join(' ')}</Words>
            )}
            {readOnly ? null : (
              <Act small onPress={onLink}>
                {work?.linked ? words.ask.change : words.board.link}
              </Act>
            )}
          </View>
          {byHand ? <ByHand of={byHand} readOnly={readOnly} onChange={onChange} onAway={() => onAway(byHand)} /> : null}
        </View>
      </ClauseSources>
    </Panel>
  );
}

/** Whose word it is, and the ways to put it right. */
function ByHand({ of: { added }, readOnly, onChange, onAway }: { of: Pick<NonNullable<ScopeDeliverable['fact']>, 'added'>; readOnly: boolean; onChange: () => void; onAway: () => Promise<void> }) {
  const { locale } = useLook();
  const w = byHandWords(locale);
  const { busy, error, save } = useSaving();
  return (
    <View style={{ gap: 4 }}>
      {added ? (
        <Words as="note" tone="mute">
          {handSaid(locale, added)}
        </Words>
      ) : null}
      {readOnly ? null : (
        <Acts>
          <Act small onPress={onChange}>
            {w.change}
          </Act>
          <Act small waiting={busy} onPress={() => save(onAway)}>
            {w.away}
          </Act>
        </Acts>
      )}
      {error ? <Refused error={error} /> : null}
    </View>
  );
}

const Late = ({ days }: { days: number }) => (
  <Words weight="600" tone="lateInk" piece>
    {slipLateness(useLook().locale, days)}
  </Words>
);

/** The four steps, each with its stone and what is known of it. */
function Way({ one: { steps, needs, returned }, today }: { one: ScopeDeliverable; today: string }) {
  const { locale, m } = useLook();
  const words = scopePageWords(locale);
  const w = words.one;
  const { done, known, checks, passed, deliverable } = steps;
  const at = { locale, today };
  const failed = checks.filter(({ status }) => status === 'failed').length;
  const d = m.registerPages.deliverables;
  const how = deliverable.bySilence ? d.bySilence : deliverable.acceptedBy ? interpolate(d.acceptedBy, { name: isolateName(locale, deliverable.acceptedBy) }) : null;
  const says: Record<StepKey, ReactNode> = {
    criteria: done.criteria ? null : w.notYet,
    checks: checks.length ? (failed ? pluralise(locale, words.state.failed, failed) : pluralise(locale, words.state.checks, checks.length, { passed: formatNumber(locale, passed) })) : w.noChecks,
    delivered: deliverable.deliveredOn ? (returned ? words.state.returned : slipDay(at, deliverable.deliveredOn)) : null,
    accepted: deliverable.acceptedOn
      ? how
        ? interpolate(w.acceptedHow, { day: slipDay(at, deliverable.acceptedOn), how })
        : slipDay(at, deliverable.acceptedOn)
      : deliverable.deliveredOn && deliverable.reviewEnds
        ? interpolate(w.answerBy, { day: slipDay(at, deliverable.reviewEnds) })
        : null,
  };
  return (
    <View>
      <Heading size="name">{w.steps}</Heading>
      <Rows label={w.steps}>
        {needs.map((step) => (
          <Row
            key={step}
            plain
            mark={<Stone state={done[step] ? 'done' : (step === 'checks' && failed) || (step === 'delivered' && returned) ? 'risk' : 'open'} />}
            name={w.step[step]}
            note={says[step] ?? (known[step] ? (done[step] ? null : w.notYet) : w.notKnown)}
          />
        ))}
      </Rows>
    </View>
  );
}

function CheckSaid({ check, today }: { check: Check; today: string }) {
  const { locale, m } = useLook();
  const state = m.registerPages.deliverables.checkStatuses[check.status];
  return <Lines of={[checkSaid({ locale, today }, { state, on: check.checkedOn, by: check.checkedBy }), check.evidenceNote]} />;
}

/** The reason somebody gave, whose it is and its day, with the way to take it back. */
function Said({ kind, of: { reason, by, on }, today, readOnly, onAgain }: { kind: 'criteria' | 'openChecks'; of: NonNullable<ScopeDeliverable['excused']>; today: string; readOnly: boolean; onAgain: DeliverableDoes['onAgain'] }) {
  const { locale } = useLook();
  const words = scopePageWords(locale);
  const { busy, error, save } = useSaving();
  return (
    <View style={{ gap: 4 }}>
      <Words weight="600">{kind === 'criteria' ? words.state.excused : words.excuse.openFine}</Words>
      <Words tone="mute">{interpolate(words.excuse.said, { name: isolateName(locale, by), day: slipDay({ locale, today }, on), reason })}</Words>
      {readOnly ? null : (
        <Act small waiting={busy} onPress={() => save(() => onAgain(kind))}>
          {kind === 'criteria' ? words.excuse.back : words.excuse.openBack}
        </Act>
      )}
      {error ? <Refused error={error} /> : null}
    </View>
  );
}

/** One check recorded: how it went, the day, and what shows it. */
export function RecordPanel({ check, today, acts, onClose, onDone }: { check: Check; today: string; acts: Pick<ScopeActs, 'record'>; onClose: () => void; onDone: () => void }) {
  const { locale, m } = useLook();
  const w = scopePageWords(locale).one;
  const d = m.registerPages.deliverables;
  const now = { status: check.status, on: check.checkedOn ?? '', note: check.evidenceNote ?? '' };
  const form = useWrittenOver('checkResult', check.id, check.version, now, {
    status: { label: m.registerPages.columns.status, said: d.checkStatuses[now.status] },
    on: { label: w.on, said: now.on ? slipDay({ locale, today }, now.on) : null },
    note: { label: w.evidence, said: now.note || null },
  });
  const { status, on, note } = form.draft;
  const { busy, error, save } = useSaving();
  const checked = status !== 'not_checked';
  const day = on.trim() ? parseDay(on) : null;
  const wrong = checked && !!on.trim() && (!day || day > today);
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={check.check}
      foot={
        <>
          {error ? <NotSaved error={error} why={form.why ?? whyNot(m, error)} /> : null}
          <Go
            wide
            waiting={busy}
            notYet={wrong ? w.dayWrong : undefined}
            onPress={() =>
              save(async () => {
                await acts.record({ ...check, version: form.version }, { status, on: checked ? day : null, evidence: note.trim() || null }).catch((why: unknown) => {
                  form.failed(why);
                  throw why;
                });
                form.done();
                onDone();
              })
            }
          >
            {w.record}
          </Go>
        </>
      }
    >
      <View style={{ gap: 22 }}>
        <View style={{ gap: 4 }}>
          <Words tone="mute">{isolateName(locale, check.subject)}</Words>
          {check.checkedBy ? (
            <Words as="note" tone="mute">
              {interpolate(w.lastBy, { name: isolateName(locale, check.checkedBy) })}
            </Words>
          ) : null}
        </View>
        <Brought of={form} changed={form.clashes.length > 0} />
        <View>
          <Answers label={m.registerPages.columns.status} answers={QUALITY_STATUSES.map((id) => ({ id, words: d.checkStatuses[id] }))} chosen={status} onAnswer={(id) => form.set({ status: id })} />
          {form.under('status')}
        </View>
        {checked ? (
          <View>
            <DayField label={w.on} value={on} onChange={(typed) => form.set({ on: typed })} help={form.help('on')} />
            {form.under('on', true)}
          </View>
        ) : null}
        <View>
          <Field label={w.evidence} kind="lines" help={form.help('note') ?? w.recordHelp} value={note} onChange={(words) => form.set({ note: words.slice(0, 500) })} />
          {form.under('note', true)}
        </View>
      </View>
    </Panel>
  );
}
