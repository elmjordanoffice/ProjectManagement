/** The files the page is about, each as its own first page on one foot, and beside them what was read from them or what closing still asks. */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { clauseLabel, documentsPageWords, formatNumber, interpolate, pluralise, slipDay } from '@almodeer/i18n';
import { CountRow, Heading, Row, Rows, useLook, usePage, type Press } from '../kit';
import { Cover, coverHeight, Filed, NoCover } from '../kit/sheet';
import type { Held } from './held';
import type { Shelved } from './useShelf';

const WIDE = { desktop: [232, 168], tablet: [212, 150], phone: [132, 92] } as const;
const GAP = 32;
/** The least a readout needs beside the pages, and the most it takes. */
const READOUT = [288, 340] as const;

/** How wide a readout stands beside so many pages; null where it goes under them. */
export function useRoomBeside(pages: number): number | null {
  const { layout, scale } = useLook();
  const { wide, width } = usePage();
  const [first, rest] = WIDE[layout];
  const room = width - first - (pages - 1) * rest - pages * GAP;
  return wide && room >= READOUT[0] * Math.max(1, scale) ? Math.min(READOUT[1] * Math.max(1, scale), room) : null;
}

/** A place for a file that isn't here, with what asks for it. */
export interface Gap {
  key: string;
  /** What it would be. */
  words: string;
  /** What the page's first words don't say of it already. */
  note: string | null;
  said: string;
  onPress: (() => void) | null;
}

export function Pages({ of, files, gaps, end }: { of: Shelved; files: readonly Held[]; gaps: readonly Gap[]; end?: ReactNode }) {
  const { layout, locale, scale } = useLook();
  const { width } = usePage();
  const w = documentsPageWords(locale);
  const phone = layout === 'phone';
  const gap = phone ? 14 : GAP;
  const n = files.length + gaps.length;
  // One page is the larger. Where they don't fit beside each other they are all as wide as the line allows.
  const [first, rest] = WIDE[layout];
  const fits = Math.min(1, (width - (n - 1) * gap) / (first + (n - 1) * rest));
  // With larger letters a name needs the width that its page had, so they stand two on a line.
  const large = phone && scale >= 1.5;
  const wide = (i: number) => (large ? (width - gap) / 2 : Math.floor((i ? rest : first) * fits));
  const tall = coverHeight(large ? wide(0) : Math.max(...files.map((_, i) => wide(i)), files.length ? 0 : wide(0)));
  const pagesOf = (f: Held) => of.sources.find((s) => s.file === f)?.of.pageCount;
  const noteOf = (f: Held, at: number) => {
    // A month's whole name needs this much of a line under its page.
    const day = slipDay({ locale, today: of.today }, f.on, at < 126 * scale);
    const pages = pagesOf(f);
    const reading = of.readingOf(f);
    if (!f.shared) return [reading ?? w.reading.notShared];
    if (of.reading && reading) return [reading];
    return pages ? [`${pluralise(locale, w.page.pages, pages)}${locale === 'ar' ? '، ' : ', '}${day}`] : [interpolate(w.on[f.state as keyof typeof w.on] ?? '{date}', { date: day })];
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap, flexWrap: large ? 'wrap' : 'nowrap', marginTop: phone ? 22 : 32 }}>
      {files.map((f, i) => (
        <Filed key={f.id} width={wide(i)} tall={tall} cover={() => <Cover {...of.cover(f)} width={wide(i)} />} name={f.name} record={f.record} notes={noteOf(f, wide(i))} to={f.href ? { href: f.href } : null} />
      ))}
      {gaps.map((g, i) => {
        const w1 = wide(files.length + i);
        return <Filed key={g.key} width={w1} tall={tall} cover={(on) => <NoCover width={w1} strong={on} />} name={g.words} heard={g.note === w.page.missing ? null : w.page.missing} notes={g.note ? [g.note] : []} to={g.onPress ? { onPress: g.onPress } : null} />;
      })}
      {end}
    </View>
  );
}

/** Two or three counts, each the way to what it counts. */
export function Readout({ title, rows, lost, width }: { title: string; rows: readonly { count: number; words: string; open: Press }[]; /** That one of them didn't come. */ lost?: ReactNode; /** Beside the pages; without it, under them. */ width?: number }) {
  const { locale } = useLook();
  return (
    <View style={width ? { width, marginStart: 'auto', alignSelf: 'flex-end', paddingBottom: 52 } : { maxWidth: 560, marginTop: 28 }}>
      <Heading size="name">{title}</Heading>
      <View style={{ marginTop: 6 }}>
        <Rows label={title}>
          {rows.length === 1 ? (
            <Row name={<>{`${formatNumber(locale, rows[0]!.count)} ${rows[0]!.words}`}</>} open={rows[0]!.open} caret />
          ) : (
            rows.map((r) => <CountRow key={r.words} {...r} />)
          )}
        </Rows>
        {lost}
      </View>
    </View>
  );
}

/** What the contract names and nobody has added. */
export function useGaps(of: Shelved, onAdd: ((file: string) => void) | null): Gap[] {
  // Where a file is missing the page leads with it, so its place doesn't say it again.
  const told = of.asks.is === 'missing';
  const { locale } = useLook();
  const w = documentsPageWords(locale);
  return of.missing.map((f) => {
    const words = clauseLabel(locale, f.name);
    return { key: f.name, words, note: told ? null : w.page.missing, said: interpolate(w.go.add, { file: words }), onPress: onAdd ? () => onAdd(f.name) : null };
  });
}
