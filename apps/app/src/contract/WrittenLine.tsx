import { briefName, firstContractWords, interpolate, isolate, joinList, pluralise, slipDay } from '@almodeer/i18n';
import { DatesLine } from '../drawings';
import { SourceSpot, useLook } from '../kit';
import { inDocument, type SourceOf } from './InItsWords';
import { nameIn, type WrittenDay } from './written';

/** The days that a contract writes, on the line of time: each named by a few of the contract's own words, or else by its clause, which is a press away. */
export function WrittenLine({ days, today, sourceOf = inDocument }: { days: readonly WrittenDay[]; today: string; sourceOf?: SourceOf }) {
  const { locale } = useLook();
  const f = firstContractWords(locale);
  const at = { locale, today };
  const all = days.map(({ on, places }) => {
    const source = sourceOf(locale, places[0]!);
    const name = nameIn(places[0]!);
    const clause = source?.label ?? null;
    return { on, source, brief: briefName(name) || clause, name: name ? isolate(name) : clause };
  });
  const list = all.map(({ on, name }) => interpolate(f.lineOne, { date: slipDay(at, on), name: name ?? '' }).trim());
  return (
    <DatesLine
      today={today}
      days={all.map(({ on, brief }) => ({ on, name: brief }))}
      said={all.length ? pluralise(locale, f.line, all.length, { list: joinList(locale, list) }) : f.empty}
      onDay={(on, place) => {
        const source = all.find((day) => day.on === on)?.source;
        return source ? <SourceSpot key={on} source={source} said={[slipDay(at, on), source.label].join(locale === 'ar' ? '، ' : ', ')} style={place} /> : null;
      }}
    />
  );
}
