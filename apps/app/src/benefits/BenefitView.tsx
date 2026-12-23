/**
 * One benefit (docs/ui/pages/roles.md section 14): what is still to go to its target, month by month against it, where
 * each value came from, who answers for it, and how it is measured. Whoever answers for it and the managers record its
 * values and say in the end whether it was realised; its words and how it is measured are the managers' to change.
 */
import { useState } from 'react';
import { View } from 'react-native';
import type { BenefitVerdictKey } from '@almodeer/domain';
import { benefitAmount, benefitHeadline, benefitName, benefitPageWords, benefitWhen, interpolate, isolate, isolateName, notStartedLine, personName, pluralise, slipDay, type SlipReader } from '@almodeer/i18n';
import { Values } from '../drawings/benefit';
import { Act, Acts, Band, Brief, Go, LargeThing, Menu, Second, useInFrame, useLanding, useLook, Words } from '../kit';
import { useSaving } from '../lib/useSaving';
import { ClauseSources } from '../registers/clauses';
import { Two } from '../registers/Two';
import { useSaid } from '../registers/useSaid';
import { Came } from './Came';
import { closed, standingOf } from './compose';
import type { BenefitActs, BenefitSeen } from './contract';
import { FormPanel } from './FormPanel';
import { Measured, Written } from './Measured';
import { MeasurePanel } from './MeasurePanel';
import { NotDone } from './NotDone';
import { Owner } from './Owner';
import { RecordPanel, type Recording } from './RecordPanel';
import { kindsOffered } from './recording';
import { BENEFITS_HREF, nothingOf, valuesOf } from './say';
import { StandsAt } from './StandsAt';
import { Verdict, VERDICT } from './Verdict';
import { WhyPanel } from './WhyPanel';

export type BenefitOpen = { is: 'record'; of: Recording } | { is: 'judge'; verdict: BenefitVerdictKey } | { is: 'measure' | 'change' | 'aside' | 'excuse' };

export interface BenefitViewProps {
  seen: BenefitSeen;
  acts: BenefitActs;
  opens?: BenefitOpen | null;
  /** The benefit was set aside: there is no page of it any more. */
  onLeave: () => void;
}

export function BenefitView({ seen, acts, opens = null, onLeave }: BenefitViewProps) {
  const { locale, m, layout, scale } = useLook();
  const { today, manages, archivedOn, benefit, entry, gap, excused, verdictBy } = seen;
  const w = benefitPageWords(locale);
  const at: SlipReader = { locale, today };
  const name = interpolate(w.page.name, { label: benefit.label ?? '' }).trim();
  useInFrame({ name, back: { words: m.registerPages.views.benefits, href: BENEFITS_HREF } });
  const [open, setOpen] = useState<BenefitOpen | null>(opens);
  const { tell, said } = useSaid('benefit-said');
  const land = useLanding();
  const undoing = useSaving();
  const phone = layout === 'phone';
  // Its words and how it is measured are kept as they were on an archived project; its values and its verdict are not.
  const changes = manages && archivedOn === null;
  const close = () => setOpen(null);
  const done = (words: string, back?: () => Promise<unknown>) => (close(), tell(words, back));
  const values = valuesOf(at, benefit);
  const { verdict } = benefit;
  const stands =
    verdict?.on === today && verdictBy ? (
      <Words as="note" weight="500">
        {interpolate(w.page.markedToday, { name: isolateName(locale, personName(locale, verdictBy)) })}
      </Words>
    ) : (
      <StandsAt benefit={benefit} today={today} plain={!benefit.measureReady} />
    );
  // Large letters leave no room for it beside the page's name on a phone.
  const large = phone && scale >= 1.25;
  return (
    <ClauseSources>
      <Brief
        name={name}
        end={large ? undefined : stands}
        top={
          <>
            {large ? <View style={{ marginBottom: 6 }}>{stands}</View> : null}
            <LargeThing says={benefitHeadline(at, standingOf(benefit), benefit.measure)} />
            <View style={{ marginTop: phone ? 16 : 20, gap: 4, maxWidth: 760 }}>
              <Words weight="600" heading={2} record="whole">
                {benefitName(benefit.title)}
              </Words>
              {benefit.words.measure ? (
                <Words tone="mute" record="whole">
                  {benefitName(benefit.words.measure)}
                </Words>
              ) : null}
              <Under benefit={benefit} at={at} />
            </View>
            {values ? (
              <View style={{ marginTop: phone ? 26 : 36 }}>
                <Values {...values} />
              </View>
            ) : null}
            <Ways seen={seen} at={at} changes={changes} onOpen={setOpen} />
            {said ? <View style={{ marginTop: 16 }}>{said}</View> : null}
            {changes && gap?.variant === 'measure' ? (
              <View style={{ marginTop: 24, gap: 6 }}>
                <Words weight="600">{w.gaps.measure}</Words>
                <Acts>
                  <Act small onPress={() => setOpen({ is: 'change' })}>
                    {w.gaps.complete}
                  </Act>
                  <Act small onPress={() => setOpen({ is: 'excuse' })}>
                    {w.gaps.fine}
                  </Act>
                </Acts>
              </View>
            ) : null}
            {changes && excused?.variant === 'measure' ? (
              <View style={{ marginTop: 24 }}>
                <Excused excused={excused} onAsk={() => acts.ask(excused)} />
              </View>
            ) : null}
          </>
        }
      >
        <Band ground="quiet">
          <Two>
            <Came seen={seen} at={at} />
            <View style={{ gap: 32 }}>
              <Owner
                seen={seen}
                at={at}
                ways={
                  changes ? (
                    <Acts>
                      <Act small onPress={() => setOpen({ is: 'change' })}>
                        {w.owner.choose}
                      </Act>
                      {gap?.variant === 'owner' ? (
                        <Act small onPress={() => setOpen({ is: 'excuse' })}>
                          {w.gaps.fine}
                        </Act>
                      ) : null}
                    </Acts>
                  ) : null
                }
              >
                {changes && excused?.variant === 'owner' ? <Excused excused={excused} onAsk={() => acts.ask(excused)} /> : null}
              </Owner>
              <View style={{ gap: 10 }}>
                <Verdict seen={seen} at={at} main={verdictFirst(seen)} onJudge={(next) => setOpen({ is: 'judge', verdict: next })} onUndo={() => undoing.save(() => acts.judge(benefit, 'measuring', null))} />
                {undoing.error ? <NotDone error={undoing.error} /> : null}
              </View>
            </View>
          </Two>
        </Band>
        <Band>
          <Two>
            <Measured seen={seen} at={at} onChange={changes && benefit.measureReady ? () => setOpen({ is: 'measure' }) : undefined} />
            <Written seen={seen} at={at} />
          </Two>
        </Band>
      </Brief>
      {open?.is === 'record' ? <RecordPanel benefit={benefit} today={today} of={open.of} onSave={(input) => acts.record(benefit, input)} onClose={close} onDone={done} /> : null}
      {open?.is === 'measure' ? (
        <MeasurePanel
          seen={seen}
          onSave={async (change) => {
            if (Object.keys(change).length) await acts.setMeasure(benefit, change);
            done(w.measure.form.done);
          }}
          onClose={close}
        />
      ) : null}
      {open?.is === 'change' && entry ? (
        <FormPanel
          entry={entry}
          answerers={seen.answerers}
          onSave={async (input) => {
            await acts.change(entry, input);
            done(w.form.changed);
          }}
          onClose={close}
        />
      ) : null}
      {open?.is === 'aside' && entry ? (
        <WhyPanel
          title={w.aside.title}
          name={benefitName(benefit.title)}
          body={w.aside.body}
          label={w.aside.why}
          missing={w.aside.missing}
          action={w.aside.save}
          onSave={async (why) => {
            await acts.setAside(entry, why);
            onLeave();
          }}
          onClose={close}
        />
      ) : null}
      {open?.is === 'excuse' && gap ? (
        <WhyPanel title={w.gaps.fineTitle} name={benefitName(benefit.title)} body={gap.variant === 'owner' ? w.gaps.owner : w.gaps.measure} label={w.gaps.why} missing={w.gaps.whyMissing} action={w.gaps.keep} onSave={async (why) => done(w.gaps.done, await acts.excuse(gap, why!))} onClose={close} />
      ) : null}
      {open?.is === 'judge' ? (
        <WhyPanel
          title={w.verdict.record[open.verdict]}
          name={benefitName(benefit.title)}
          body={open.verdict === 'measuring' ? undefined : keepsOf(at, benefit)}
          {...(open.verdict === 'not_realised' || open.verdict === 'stopped' ? { label: w.verdict.why, missing: w.verdict.whyMissing } : { label: w.verdict.whyIfAny })}
          action={w.verdict.record[open.verdict]}
          onSave={async (why) => {
            await acts.judge(benefit, open.verdict, why);
            close();
            land(VERDICT);
          }}
          onClose={close}
        />
      ) : null}
    </ClauseSources>
  );
}

/** What a verdict keeps with it: the latest value and the target, as they stand on the day it is given. */
function keepsOf(at: SlipReader, { latest, measure, words }: BenefitSeen['benefit']): string {
  const { locale } = at;
  const w = benefitPageWords(locale).verdict;
  if (!latest) return w.keepsNone;
  const target = measure.targetValue === undefined ? words.target && isolateName(locale, benefitName(words.target)) : benefitAmount(locale, measure.targetValue, measure);
  const kept = { value: benefitAmount(locale, latest.value, measure), period: benefitWhen(at, measure.every, latest.for) };
  return target ? interpolate(w.keeps, { ...kept, target }) : interpolate(w.keepsNoTarget, kept);
}

/** Under the large thing, what neither it nor the drawing says: what the figures wait for. */
function Under({ benefit, at }: { benefit: BenefitSeen['benefit']; at: SlipReader }) {
  const { locale } = at;
  const w = benefitPageWords(locale).page;
  const { state, reading, startedOn, start, measureReady, baseline } = benefit;
  const says =
    state === 'too_early' && startedOn
      ? pluralise(locale, w.early, reading.key === 'too_early' ? reading.count : 0, { date: slipDay(at, startedOn) })
      : state === 'not_started' && measureReady && start && (start.kind === 'milestone' || ('undated' in start && start.undated))
        ? notStartedLine(locale, start)
        : state === 'no_value'
          ? nothingOf(at, benefit)
          : baseline === null && benefit.latest && !closed(benefit)
            ? w.noBefore
            : null;
  return says ? <Words style={{ marginTop: 8 }}>{says}</Words> : null;
}

/** Once the target is met and no value waits, what is left is to say so: the page's own next step. */
const verdictFirst = ({ offered, benefit }: BenefitSeen): BenefitVerdictKey | null => (offered.includes('realised') && !(benefit.canRecord && benefit.due.length) ? 'realised' : null);

/** What can be done with the benefit now: the value that waits, or what stands in the way of recording one. */
function Ways({ seen, at, changes, onOpen }: { seen: BenefitSeen; at: SlipReader; changes: boolean; onOpen: (open: BenefitOpen) => void }) {
  const { layout } = useLook();
  const { locale } = at;
  const { page: w, verdict } = benefitPageWords(locale);
  const { today, benefit } = seen;
  const { measure, measureReady, start, startedOn, canRecord, due } = benefit;
  const phone = layout === 'phone';
  const records = canRecord && measureReady && !closed(benefit);
  const kinds = records ? kindsOffered(benefit, today, false) : [];
  const corrects = records && kindsOffered(benefit, today, true).length > 0;
  const undated = !startedOn && !!start && 'undated' in start && !!start.undated;
  const first = verdictFirst(seen);
  const record = (words: string, of: Recording) => ({ words, onPress: () => onOpen({ is: 'record', of }) });
  const steps = [
    changes && !measureReady ? { words: w.setMeasure, onPress: () => onOpen({ is: 'measure' }) } : null,
    changes && measureReady && undated ? { words: w.setDay, onPress: () => onOpen({ is: 'measure' }) } : null,
    kinds.includes('value') ? record(due[0] ? interpolate(w.record, { period: benefitWhen(at, measure.every, due[0]) }) : w.recordOne, { correcting: false, kind: 'value', ...(due[0] ? { for: due[0] } : {}) }) : null,
    first ? { words: verdict[first], onPress: () => onOpen({ is: 'judge', verdict: first }) } : null,
    kinds.includes('starting') ? record(w.recordBefore, { correcting: false, kind: 'starting' }) : null,
  ].filter((step) => step !== null);
  if (!steps.length && !corrects && !changes) return null;
  return (
    <View style={{ marginTop: 20 }}>
      <Acts>
        {steps.map(({ words, onPress }, i) =>
          i === 0 ? (
            <Go key={words} wide={phone} onPress={onPress}>
              {words}
            </Go>
          ) : (
            <Second key={words} wide={phone} onPress={onPress}>
              {words}
            </Second>
          ),
        )}
        {corrects ? <Act onPress={() => onOpen({ is: 'record', of: { correcting: true } })}>{w.correct}</Act> : null}
        {changes ? (
          <Menu
            button={(button) => <Act {...button}>{w.more}</Act>}
            label={w.more}
            groups={[
              [
                { words: w.change, onPress: () => onOpen({ is: 'change' }) },
                { words: w.setAside, onPress: () => onOpen({ is: 'aside' }) },
              ],
            ]}
          />
        ) : null}
      </Acts>
    </View>
  );
}

/** Someone said that what it lacks is fine; the page can ask about it again. */
function Excused({ excused, onAsk }: { excused: NonNullable<BenefitSeen['excused']>; onAsk: () => Promise<void> }) {
  const { locale } = useLook();
  const w = benefitPageWords(locale).gaps;
  const { busy, error, save } = useSaving();
  return (
    <View style={{ gap: 6 }}>
      <Words as="note" tone="mute">
        {interpolate(w.kept, { name: isolateName(locale, excused.answer.by), reason: isolate(excused.answer.reason) })}
      </Words>
      <Acts>
        <Act small waiting={busy} onPress={() => save(onAsk)}>
          {w.ask}
        </Act>
      </Acts>
      {error ? <NotDone error={error} /> : null}
    </View>
  );
}
