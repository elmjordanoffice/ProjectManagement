import { benefitCount, benefitName, benefitPageWords, benefitWhen, interpolate, isolateName, pluralise, type SlipReader } from '@almodeer/i18n';
import { DayCards, Tile, useLook, type DayCardsProps } from '../kit';
import type { NextUp } from './compose';
import { benefitHref } from './say';

/** As many days as stand beside each other. */
const CARDS = 3;

/** The days that come: values that wait for somebody else, the ones that can be recorded soon, and the targets that fall due. */
export function NextDays({ at, next, name, tableHref, onRecord }: { at: SlipReader; next: readonly NextUp[]; name: string; tableHref: string; onRecord: (id: string, on: string) => void }) {
  const { locale } = useLook();
  const w = benefitPageWords(locale);
  const over = next.length - CARDS;
  return (
    <Tile size="full" name={name} {...(over > 0 ? { open: { href: tableHref, words: pluralise(locale, w.next.more, over) } } : {})}>
      <DayCards none="" cards={next.slice(0, CARDS).map((one) => cardOf(at, one, onRecord))} />
    </Tile>
  );
}

function cardOf(at: SlipReader, one: NextUp, onRecord: (id: string, on: string) => void): DayCardsProps['cards'][number] {
  const { locale } = at;
  const w = benefitPageWords(locale).next;
  if (one.is === 'soon') {
    const only = one.benefits.length === 1 ? one.benefits[0]! : null;
    return {
      id: `soon:${one.every}:${one.on}`,
      on: one.on,
      tone: 'time',
      name: pluralise(locale, w.soon, one.benefits.length, { period: benefitWhen(at, one.every, one.for) }),
      note: only ? benefitName(only.title) : benefitCount(locale, one.benefits.length),
      ...(only ? { open: { href: benefitHref(only.id) } } : {}),
    };
  }
  const { benefit } = one;
  const note = isolateName(locale, benefitName(benefit.title));
  const card = { id: `${one.is}:${one.on}:${benefit.id}`, on: one.on, note };
  if (one.is !== 'due') return { ...card, tone: 'time', name: one.is === 'target' ? w.target : w.starts, open: { href: benefitHref(benefit.id) } };
  const period = benefitWhen(at, benefit.measure.every, one.for);
  return {
    ...card,
    tone: 'risk',
    name: one.count > 1 ? pluralise(locale, w.dueMore, one.count) : interpolate(w.due, { period }),
    open: benefit.canRecord ? { onPress: () => onRecord(benefit.id, one.for) } : { href: benefitHref(benefit.id) },
  };
}
