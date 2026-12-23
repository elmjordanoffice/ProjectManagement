import { View } from 'react-native';
import { SHARINGS } from '@almodeer/domain';
import { benefitName, benefitOften, benefitPageWords, interpolate, isolateName, slipDay, type SlipReader } from '@almodeer/i18n';
import { Act, Heading, Lines, Row, Rows, Words } from '../kit';
import { useStacked } from '../kit/parts/Rows';
import { Clause } from '../registers/clauses';
import type { BenefitSeen } from './contract';

type SetBy = BenefitSeen['measureSet'][number];

/** How a benefit is measured, and who said so. */
export function Measured({ seen: { benefit, measureSet, archivedOn }, at, onChange }: { seen: BenefitSeen; at: SlipReader; onChange: (() => void) | undefined }) {
  const { locale } = at;
  const w = benefitPageWords(locale).measure;
  const stacked = useStacked();
  const { measure, start, startedOn } = benefit;
  const setAt = ({ on, by }: SetBy) => [interpolate(w.setOn, { date: slipDay(at, on) }), by && isolateName(locale, by)].filter(Boolean).join(' · ');
  // Set at one time by one person, as it mostly is, it is said once under them all.
  const [first] = measureSet;
  const together = first && measureSet.every(({ on, by }) => on === first.on && by === first.by);
  const facts: { name: string; field: SetBy['field']; says: string | null | undefined }[] = [
    { name: w.counted, field: 'unit', says: measure.unit },
    { name: w.better, field: 'better', says: measure.better && w.ways[measure.better] },
    { name: w.from, field: 'valuesFrom', says: measure.valuesFrom },
    { name: w.every, field: 'every', says: benefitOften(at, measure.every, start, startedOn) },
  ];
  const told = facts.filter(({ says }) => says);
  return (
    <View>
      <Heading
        end={
          onChange ? (
            <Act small onPress={onChange}>
              {told.length ? w.change : w.set}
            </Act>
          ) : undefined
        }
      >
        {w.title}
      </Heading>
      <View style={{ marginTop: 10, gap: 14 }}>
        {told.length ? (
          <Rows label={w.title}>
            {told.map(({ name, field, says }) => {
              const by = together ? undefined : measureSet.find((one) => one.field === field);
              return <Row key={field} plain name={<>{name}</>} note={by ? setAt(by) : undefined} end={<Words as="note" record="whole" align={stacked ? 'start' : 'end'}>{says}</Words>} />;
            })}
          </Rows>
        ) : null}
        {benefit.measureReady ? null : <Words tone="mute">{w.notSet}</Words>}
        {together ? (
          <Words as="note" tone="mute">
            {setAt(first)}
          </Words>
        ) : null}
        {archivedOn ? (
          <Words as="note" tone="mute">
            {w.frozen}
          </Words>
        ) : null}
      </View>
    </View>
  );
}

/** The benefit in the words somebody wrote or the contract holds, with the clause that says so. */
export function Written({ seen: { benefit, entry, written, manages }, at }: { seen: BenefitSeen; at: SlipReader }) {
  const { locale } = at;
  const { written: w, form } = benefitPageWords(locale);
  const { words, targetDate, sharing, refs } = benefit;
  const said = [
    { name: w.target, words: words.target },
    { name: w.starting, words: words.startingValue },
    { name: w.by, words: targetDate && slipDay(at, targetDate) },
  ].filter((one) => one.words);
  if (!said.length && !entry?.description && !manages) return null;
  return (
    <View>
      <Heading>{w.title}</Heading>
      <View style={{ marginTop: 14, gap: 14 }}>
        {entry?.description ? <Words record="whole">{entry.description}</Words> : null}
        {said.map((one) => (
          <View key={one.name}>
            <Words as="note" tone="mute">
              {one.name}
            </Words>
            <Words record="whole">{benefitName(one.words!)}</Words>
          </View>
        ))}
        {written.length ? (
          <Words as="note">
            {written.map((clause, i) => (
              <Clause key={`${clause.passageId}:${i}`} at={clause} first={i === 0} />
            ))}
          </Words>
        ) : null}
        {refs.length ? <Lines of={refs.map((name) => isolateName(locale, name))} /> : null}
        {manages ? (
          <Words as="note" tone="mute">
            {`${form.sharing}: ${sharing === SHARINGS[0] ? form.inside : form.outside}`}
          </Words>
        ) : null}
      </View>
    </View>
  );
}
