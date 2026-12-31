import { firstContractWords, interpolate, isolate, joinList, pluralise, slipDay } from '@almodeer/i18n';
import { DatesLine } from '../drawings';
import { SourceSpot, useLook } from '../kit';
import { inDocument, type SourceOf } from './InItsWords';
import { nameIn, type WrittenDay } from './written';

/** The days that a contract writes, on the line of time: each named by the contract's own words where they are few enough, or else by its clause, which is a press away. */
export function WrittenLine({ days, today, sourceOf = inDocument }: { days: readonly WrittenDay[]; today: string; sourceOf?: SourceOf }) {
  const { locale } = useLook();
  const f = firstContractWords(locale);
  const at = { locale, today };
  const all = days.map(({ on, places }) => {
    const source = sourceOf(locale, places[0]!);
    const name = nameIn(places[0]!);
    return { on, source, name: name ? isolate(name) : (source?.label ?? null) };
  });
  const list = all.map(({ on, name }) => interpolate(f.lineOne, { date: slipDay(at, on), name: name ?? '' }).trim());
  return (
    <DatesLine
      today={today}
      days={all.map(({ on, name }) => ({ on, name }))}
      said={all.length ? pluralise(locale, f.line, all.length, { list: joinList(locale, list) }) : f.empty}
      onDay={(on, place) => {
        const source = all.find((day) => day.on === on)?.source;
        return source ? <SourceSpot key={on} source={source} said={[slipDay(at, on), source.label].join(locale === 'ar' ? '، ' : ', ')} style={place} /> : null;
      }}
    />
  );
}
