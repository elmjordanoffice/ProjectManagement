/**
 * One benefit (docs/ui/pages/roles.md section 14) as a page of tiles: what waits for the reader first, then its values month
 * by month against its target, then who answers for it, the verdict, where each value came from and how it is measured.
 * Whoever answers for it and the managers record its values and say in the end whether it was realised; its words and how it
 * is measured are the managers' to change.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { measureBegun, type BenefitStateKey, type BenefitVerdictKey } from '@almodeer/domain';
import { benefitAmount, benefitHead, benefitName, benefitPageWords, benefitSoFar, benefitStateWord, benefitWhen, interpolate, isolate, isolateName, notStartedLine, personName, pluralise, slipDay, type SlipReader } from '@almodeer/i18n';
import { Values } from '../drawings/benefit';
import { Act, Acts, FootLinks, Go, GroupHeading, LeadFoot, LeadLine, PageHead, Panel, Second, Tile, TileActs, TilePage, useLanding, useLook, useInFrame, Words } from '../kit';
import { BackTo } from '../kit/parts/BackTo';
import { useSaving } from '../lib/useSaving';
import { ClauseSources } from '../registers/clauses';
import { useSaid } from '../registers/useSaid';
import { useShut } from '../state/goOn';
import { lostOf } from '../ui/untilHere';
import { Came } from './Came';
import { closed, standingOf, verdictsOf } from './compose';
import type { BenefitActs, BenefitSeen } from './contract';
import { FormPanel } from './FormPanel';
import { Measured, Written } from './Measured';
import { MeasurePanel } from './MeasurePanel';
import { measureWhole } from './measuring';
import { NotDone } from './NotDone';
import { Owner } from './Owner';
import { RecordPanel, type Recording } from './RecordPanel';
import { kindsOffered } from './recording';
import { BENEFITS_HREF, nothingOf, valuesOf } from './say';
import { StandsAt } from './StandsAt';
import { Told } from '../registers/Told';
import { Verdict, VERDICT } from './Verdict';
import { WhyPanel } from './WhyPanel';

export type BenefitOpen = { is: 'record'; of: Recording } | { is: 'judge'; verdict: BenefitVerdictKey } | { is: 'measure' | 'change' | 'aside' | 'excuse' };

export interface BenefitViewProps {
  seen: BenefitSeen;
  acts: BenefitActs;
  opens?: BenefitOpen | null;
}

export function BenefitView({ seen, acts, opens = null }: BenefitViewProps) {
  const { locale, m } = useLook();
  const { today, manages, archivedOn, benefit, entry, entryLost, gap, excused, verdictBy, history, liveBy } = seen;
  const w = benefitPageWords(locale);
  const at: SlipReader = { locale, today };
  const name = interpolate(w.page.name, { label: benefit.label ?? '' }).trim();
  const back = { words: m.registerPages.views.benefits, href: BENEFITS_HREF };
  useInFrame({ name, back });
  const [open, setOpen] = useState<BenefitOpen | null>(opens);
  const { tell, said } = useSaid('benefit-said', acts.did);
  const land = useLanding();
  const undoing = useSaving();
  // Its words and how it is measured are kept as they were on an archived project; its values and its verdict are not.
  const changes = manages && archivedOn === null;
  /** What is written in its record is changed there, so only once that is here. */
  const rewords = changes && !!entry;
  const close = useShut(open, setOpen);
  const done = (words: string, back?: () => Promise<unknown>) => tell(words, back, !close());
  const values = valuesOf(at, benefit);
  const { lead, others, corrects } = stepsOf(seen, at, changes);
  const markedBy = benefit.verdict?.on === today ? verdictBy : null;
  const told = TOLD.has(benefit.state);
  const under = underOf(at, benefit);
  /** Whether the page has more to say of how it stands than its head does. */
  const stands = !!markedBy || !told || !!under || !!values || others.length > 0;
  const standing = standingOf(benefit, liveBy);
  // Where the page asks for what is missing, its head says how the benefit stands without it.
  const headed = lead && (standing.is === 'undated' || standing.is === 'unset' || standing.is === 'often') ? benefitStateWord(locale, benefit.state) : benefitHead(at, standing, benefit.measure);
  const excuse = () => setOpen({ is: 'excuse' });
  const fine = (
    <Act small onPress={excuse}>
      {w.gaps.fine}
    </Act>
  );
  const owner = (
    <Owner
      seen={seen}
      at={at}
      size={lead ? 'beside' : 'half'}
      ways={
        rewords || (changes && gap?.variant === 'owner') ? (
          <Acts>
            {rewords ? (
              <Act small onPress={() => setOpen({ is: 'change' })}>
                {w.owner.choose}
              </Act>
            ) : null}
            {gap?.variant === 'owner' ? fine : null}
          </Acts>
        ) : null
      }
    >
      {changes && excused?.variant === 'owner' ? <Excused excused={excused} onAsk={() => acts.ask(excused)} /> : null}
    </Owner>
  );
  // Before it is measured there is nothing to judge.
  const judged = benefit.state !== 'not_started' || !!benefit.verdict || verdictsOf(history).length > 0;
  const verdictTile = judged ? (
    <Verdict seen={seen} at={at} main={verdictFirst(seen)} onJudge={(next) => setOpen({ is: 'judge', verdict: next })} onUndo={() => undoing.save(() => acts.judge(benefit, 'measuring', null))}>
      {undoing.error ? <NotDone error={undoing.error} /> : null}
    </Verdict>
  ) : null;
  return (
    <ClauseSources>
      <TilePage head={<PageHead back={<BackTo {...back} />} title={benefitName(benefit.title)} record stands={headed} line={name} />}>
        {lead ? (
          <>
            <Tile tone="lead" size="lead">
              <LeadLine words={lead.says} />
              {lead.under ? (
                <Words tone="mute" style={{ marginTop: 10 }}>
                  {lead.under}
                </Words>
              ) : null}
              <LeadFoot>
                <Go arrow onPress={() => setOpen(lead.opens)}>
                  {lead.words}
                </Go>
              </LeadFoot>
            </Tile>
            {owner}
          </>
        ) : null}
        {said ? <Told>{said}</Told> : null}
        {stands ? (
          <>
            {lead ? <GroupHeading>{w.tiles.itStands}</GroupHeading> : null}
            <Tile size="full" name={benefit.words.measure ? benefitName(benefit.words.measure) : lead ? undefined : w.tiles.itStands} record={!!benefit.words.measure}>
              {markedBy ? (
                <Words as="note" weight="500">
                  {interpolate(w.page.markedToday, { name: isolateName(locale, personName(locale, markedBy)) })}
                </Words>
              ) : told ? null : (
                <StandsAt benefit={benefit} today={today} />
              )}
              {under ? <Words style={{ marginTop: 8 }}>{under}</Words> : null}
              {values ? (
                <View style={{ marginTop: 20 }}>
                  <Values {...values} />
                </View>
              ) : null}
              {others.length ? (
                <TileActs>
                  {others.map((step) => (
                    <Second key={step.words} onPress={() => setOpen(step.opens)}>
                      {step.words}
                    </Second>
                  ))}
                </TileActs>
              ) : null}
            </Tile>
          </>
        ) : null}
        <GroupHeading>{w.tiles.details}</GroupHeading>
        {lead ? null : owner}
        {lead ? null : verdictTile}
        {history.some(({ type }) => type === 'value') ? <Came seen={seen} at={at} onCorrect={corrects ? () => setOpen({ is: 'record', of: { correcting: true } }) : undefined} /> : null}
        <Measured seen={seen} at={at} drawn={!!values} asked={lead?.opens.is === 'measure'} onChange={changes && benefit.measureReady ? () => setOpen({ is: 'measure' }) : undefined} />
        {lead ? verdictTile : null}
        <Written seen={seen} at={at} alone={!stands}>
          {changes && gap?.variant === 'measure' ? (
            <View style={{ gap: 6 }}>
              <Words weight="600">{w.gaps.measure}</Words>
              <Acts>
                {rewords ? (
                  <Act small onPress={() => setOpen({ is: 'change' })}>
                    {w.gaps.complete}
                  </Act>
                ) : null}
                {fine}
              </Acts>
            </View>
          ) : null}
          {changes && excused?.variant === 'measure' ? <Excused excused={excused} onAsk={() => acts.ask(excused)} /> : null}
        </Written>
        {rewords ? (
          <FootLinks
            ways={[
              { words: w.page.change, onPress: () => setOpen({ is: 'change' }) },
              { words: w.page.setAside, onPress: () => setOpen({ is: 'aside' }) },
            ]}
          />
        ) : null}
      </TilePage>
      {open?.is === 'record' ? <RecordPanel key={`${open.of.correcting} ${open.of.kind} ${open.of.for}`} benefit={benefit} today={today} of={open.of} onSave={(input) => acts.record(benefit, input)} onClose={close} onDone={done} /> : null}
      {open?.is === 'measure' ? (
        <MeasurePanel
          seen={seen}
          onSave={async (change, version) => {
            if (Object.keys(change).length) await acts.setMeasure({ id: benefit.id, version }, change);
            done(measureWhole(benefit.measure, change) ? w.measure.form.done : w.measure.form.donePart);
          }}
          onClose={close}
        />
      ) : null}
      {open?.is === 'change' && entry ? (
        <FormPanel
          entry={entry}
          answerers={seen.answerers}
          onSave={async (input, version) => {
            await acts.change(entry, input, version);
            done(w.form.changed);
          }}
          onClose={close}
        />
      ) : null}
      {open?.is === 'change' && !entry && entryLost ? (
        <Panel open onClose={close} title={w.form.change}>
          {lostOf(entryLost)}
        </Panel>
      ) : null}
      {open?.is === 'aside' && entry ? (
        <WhyPanel
          of={`${entry.id} aside`}
          title={w.aside.title}
          name={benefitName(benefit.title)}
          body={w.aside.body}
          label={w.aside.why}
          missing={w.aside.missing}
          action={w.aside.save}
          onSave={(why) => acts.setAside(entry, why)}
          onClose={close}
        />
      ) : null}
      {open?.is === 'excuse' && gap ? (
        <WhyPanel of={gap.key} title={w.gaps.fineTitle} name={benefitName(benefit.title)} body={gap.variant === 'owner' ? w.gaps.owner : w.gaps.measure} label={w.gaps.why} missing={w.gaps.whyMissing} action={w.gaps.keep} onSave={async (why) => done(w.gaps.done, await acts.excuse(gap, why!))} onClose={close} />
      ) : null}
      {open?.is === 'judge' ? (
        <WhyPanel
          key={open.verdict}
          of={`${benefit.id} ${open.verdict}`}
          title={w.verdict.record[open.verdict]}
          name={benefitName(benefit.title)}
          body={open.verdict === 'measuring' ? undefined : keepsOf(at, benefit)}
          {...(open.verdict === 'not_realised' || open.verdict === 'stopped' ? { label: w.verdict.why, missing: w.verdict.whyMissing } : { label: w.verdict.whyIfAny })}
          action={w.verdict.record[open.verdict]}
          onSave={async (why) => {
            await acts.judge(benefit, open.verdict, why);
            if (close()) land(VERDICT);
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

/** The states that the page's head says whole, with its day or what is still to come. The others stand in the page with what they mean. */
const TOLD: ReadonlySet<BenefitStateKey> = new Set(['too_early', 'no_value', 'not_started', 'realised', 'not_realised', 'stopped']);

/** What neither the head nor the drawing says: what the figures wait for. */
function underOf(at: SlipReader, benefit: BenefitSeen['benefit']): string | null {
  const { locale } = at;
  const w = benefitPageWords(locale).page;
  const { state, reading, startedOn, start, measureReady, baseline } = benefit;
  if (state === 'too_early' && startedOn) return pluralise(locale, w.early, reading.key === 'too_early' ? reading.count : 0, { date: slipDay(at, startedOn) });
  if (state === 'not_started' && measureReady && start && (start.kind === 'milestone' || ('undated' in start && start.undated))) return notStartedLine(locale, start);
  if (state === 'no_value') return nothingOf(at, benefit);
  if (reading.key === 'awaited' && state === 'awaited') return interpolate(w.awaited, { date: slipDay(at, reading.targetDate), last: benefitWhen(at, benefit.measure.every, reading.latest.for) });
  return baseline === null && benefit.latest && !closed(benefit) ? w.noBefore : null;
}

/** Once the target is met and no value waits, what is left is to say so: the page's own next step. */
const verdictFirst = ({ offered, benefit }: BenefitSeen): BenefitVerdictKey | null => (offered.includes('realised') && !(benefit.canRecord && benefit.due.length) ? 'realised' : null);

interface Step {
  words: string;
  opens: BenefitOpen;
}

interface Lead extends Step {
  says: string;
  under?: string | null;
}

/** What can be done with the benefit now. The one that waits for the reader leads the page: how it is measured, a value whose period is over, or the verdict. */
function stepsOf(seen: BenefitSeen, at: SlipReader, changes: boolean): { lead: Lead | null; others: Step[]; corrects: boolean } {
  const { locale } = at;
  const w = benefitPageWords(locale);
  const { today, benefit } = seen;
  const { measure, measureReady, start, startedOn, canRecord, due } = benefit;
  const records = canRecord && measureReady && !closed(benefit);
  const kinds = records ? kindsOffered(benefit, today, false) : [];
  const undated = !startedOn && !!start && 'undated' in start && !!start.undated;
  const first = verdictFirst(seen);
  const value = kinds.includes('value');
  const period = due[0] ? benefitWhen(at, measure.every, due[0]) : '';
  const leads: Lead[] = [
    // Once part of it is set, that is said, and what is asked for is what is missing.
    ...(changes && !measureReady
      ? [measureBegun(measure) ? { says: pluralise(locale, w.often, 1), under: benefitSoFar(locale, measure), words: w.page.setOften, opens: { is: 'measure' } as const } : { says: w.stands.unset, words: w.page.setMeasure, opens: { is: 'measure' } as const }]
      : []),
    ...(changes && measureReady && undated ? [{ says: w.nothing.undated, words: w.page.setDay, opens: { is: 'measure' } as const }] : []),
    ...(value && due[0] ? [{ says: due.length > 1 ? pluralise(locale, w.next.dueMore, due.length) : interpolate(w.next.due, { period }), words: interpolate(w.page.record, { period }), opens: { is: 'record', of: { correcting: false, kind: 'value', for: due[0] } } as const }] : []),
    ...(first ? [{ says: w.tiles.ready, words: w.verdict[first], opens: { is: 'judge', verdict: first } as const }] : []),
  ];
  return {
    lead: leads[0] ?? null,
    others: [
      ...leads.slice(1),
      ...(value && !due[0] ? [{ words: w.page.recordOne, opens: { is: 'record', of: { correcting: false, kind: 'value' } } as const }] : []),
      ...(kinds.includes('starting') ? [{ words: w.page.recordBefore, opens: { is: 'record', of: { correcting: false, kind: 'starting' } } as const }] : []),
    ],
    corrects: records && kindsOffered(benefit, today, true).length > 0,
  };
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
