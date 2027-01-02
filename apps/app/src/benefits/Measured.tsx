import { View } from 'react-native';
import { measureBegun, SHARINGS, type MeasureField } from '@almodeer/domain';
import { benefitName, benefitOften, benefitPlain, benefitPageWords, benefitStarts, formatNumber, interpolate, isolateName, slipDay, type SlipReader } from '@almodeer/i18n';
import type { ReactNode } from 'react';
import { Lines, Row, Rows, Second, Tile, TileActs, Words } from '../kit';
import { useStacked } from '../kit/parts/Rows';
import { Clause } from '../registers/clauses';
import { lostOf } from '../ui/untilHere';
import { settingsOf } from './compose';
import type { BenefitSeen } from './contract';

/** How a benefit is measured, and who said so. */
export function Measured({ seen: { benefit, measureSet, archivedOn }, at, drawn, asked, onChange }: { seen: BenefitSeen; at: SlipReader; /** Its values are drawn, against their target. */ drawn: boolean; /** The page asks for it already. */ asked: boolean; onChange: (() => void) | undefined }) {
  const { locale } = at;
  const { measure: w, written } = benefitPageWords(locale);
  const stacked = useStacked();
  const { measure, start, startedOn } = benefit;
  const { usual, apart } = settingsOf(measureSet);
  const setAt = ({ on, by }: { on: string; by: string | null }, says = w.setOn) => [interpolate(says, { date: slipDay(at, on) }), by && isolateName(locale, by)].filter(Boolean).join(' · ');
  const again = (field: MeasureField) => apart.find((one) => one.field === field);
  // The target and the decimals are read on the drawing; they stand here too once someone set them again, and the target while nothing is drawn yet.
  const facts: { name: string; field: MeasureField; says: string | null | undefined }[] = [
    { name: w.counted, field: 'unit', says: measure.unit },
    { name: w.better, field: 'better', says: measure.better && w.ways[measure.better] },
    { name: w.from, field: 'valuesFrom', says: measure.valuesFrom },
    // How often is said with when it starts; before how often is set, when it starts stands alone.
    measure.every === undefined ? { name: w.form.starts, field: 'measureFrom', says: measure.measureFrom && start && benefitStarts(at, start) } : { name: w.every, field: again('measureFrom') ? 'measureFrom' : 'every', says: benefitOften(at, measure.every, start, startedOn) },
    { name: written.target, field: 'targetValue', says: (!drawn || again('targetValue')) && measure.targetValue !== undefined ? benefitPlain(locale, measure.targetValue, measure) : null },
    { name: w.form.decimals, field: 'decimals', says: again('decimals') && measure.decimals !== undefined ? formatNumber(locale, measure.decimals) : null },
  ];
  const told = facts.filter(({ says }) => says);
  if (asked && !told.length) return null;
  return (
    <Tile name={w.title}>
      <View style={{ marginTop: 4, gap: 14 }}>
        {told.length ? (
          <Rows label={w.title}>
            {told.map(({ name, field, says }) => {
              const by = again(field);
              return <Row key={field} plain name={<>{name}</>} note={by ? setAt(by) : undefined} end={<Words as="note" record="whole" align={stacked ? 'start' : 'end'}>{says}</Words>} />;
            })}
          </Rows>
        ) : null}
        {benefit.measureReady || asked ? null : <Words tone="mute">{measureBegun(measure) ? w.notOften : w.notSet}</Words>}
        {usual ? (
          <Words as="note" tone="mute">
            {setAt(usual, apart.length ? w.restSet : w.setOn)}
          </Words>
        ) : null}
        {archivedOn ? (
          <Words as="note" tone="mute">
            {w.frozen}
          </Words>
        ) : null}
      </View>
      {onChange ? (
        <TileActs>
          <Second onPress={onChange}>{told.length ? w.change : w.set}</Second>
        </TileActs>
      ) : null}
    </Tile>
  );
}

/** The benefit in the words somebody wrote or the contract holds, with the clause that says so. */
export function Written({ seen: { benefit, entry, entryLost, written, manages }, at, alone, children }: { seen: BenefitSeen; at: SlipReader; /** Nothing else on the page says what is measured. */ alone: boolean; /** What its words still lack. */ children: ReactNode }) {
  const { locale } = at;
  const { written: w, form } = benefitPageWords(locale);
  const { words, targetDate, sharing, refs } = benefit;
  const said = [
    { name: w.measure, words: alone ? words.measure : null },
    { name: w.target, words: words.target },
    { name: w.starting, words: words.startingValue },
    { name: w.by, words: targetDate && slipDay(at, targetDate) },
  ].filter((one) => one.words);
  const lost = entryLost ? lostOf(entryLost) : null;
  if (!said.length && !entry?.description && !manages && !lost) return null;
  return (
    <Tile name={w.title}>
      <View style={{ marginTop: 6, gap: 14 }}>
        {lost}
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
        {children}
      </View>
    </Tile>
  );
}
