import type { TileSize } from '@almodeer/tokens';
import { benefitCount, benefitName, benefitPageWords, benefitWhen, interpolate, isolateName, pluralise, slipDay, type SlipReader } from '@almodeer/i18n';
import { DayCards, Second, Tile, TileActs, useLook, Words, type DayCardsProps } from '../kit';
import type { NextUp } from './compose';
import type { BenefitsSeen } from './contract';
import { benefitHref, IMPORT_HREF } from './say';

/** As many days as stand beside each other. */
const CARDS = 3;

/** The days that come: values that wait for somebody else, the ones that can be recorded soon, and the targets that fall due. */
export function NextDays({ at, next, waits, size, tableHref, onRecord }: { at: SlipReader; next: readonly NextUp[]; /** Measuring starts at go-live, which hasn't come. */ waits: boolean; size: TileSize; tableHref: string; onRecord: (id: string, on: string) => void }) {
  const { locale } = useLook();
  const w = benefitPageWords(locale);
  const over = next.length - CARDS;
  return (
    <Tile size={size} name={w.tiles.dates} under={waits ? w.first : undefined} {...(over > 0 ? { open: { href: tableHref, words: pluralise(locale, w.next.more, over) } } : {})}>
      <DayCards none={waits ? '' : w.next.none} cards={next.slice(0, CARDS).map((one) => cardOf(at, one, onRecord))} />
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

/** How the values come in: the last file, and the way to bring another. While no day is known it says when the first comes, and has the whole row. */
export function ValuesIn({ seen: { today, manages, archivedOn, lastImport }, first }: { seen: BenefitsSeen; first?: string | undefined }) {
  const { locale, m } = useLook();
  const w = benefitPageWords(locale).values;
  const came = lastImport ? pluralise(locale, w.last, lastImport.kept, { date: slipDay({ locale, today }, lastImport.on), file: isolateName(locale, lastImport.fileName) }) : manages ? w.none : w.readers;
  return (
    <Tile size={first ? 'full' : 'beside'} name={w.title}>
      <Words tone="mute" style={{ marginTop: 6 }}>
        {first ? `${first} ${came}` : came}
      </Words>
      {archivedOn ? (
        <Words tone="mute" style={{ marginTop: 8 }}>
          {m.benefits.view.archived}
        </Words>
      ) : null}
      {manages ? (
        <TileActs>
          <Second href={IMPORT_HREF}>{w.import}</Second>
        </TileActs>
      ) : null}
    </Tile>
  );
}
