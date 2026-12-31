import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { growthOf, styleOf, type StyleName } from '@almodeer/tokens';
import { useLettersCame } from '../../kit/lettersCame';
import { useLook } from '../../kit/look';
import { Measured, type Size } from '../../ui/Measured';

/** Measures a drawing's words as they will be set, before it is laid out. */
export interface Pen<P> {
  /** On one line. */
  width: (piece: P) => number;
  /** In a column of `room`. */
  height: (piece: P, room: number) => number;
}

/** A drawing's room: its width, the reader's text size, and how tall that makes a line of each style. */
export interface PenRoom {
  width: number;
  scale: number;
  lines: { small: number; note: number; name: number; title: number };
}

interface Asked<P> {
  key: string;
  piece: P;
  /** The column's width; null on one line. */
  room: number | null;
}

export interface Laid<P, T> {
  /** For the `Measured` the drawing takes its width from. */
  onSize: (size: Size) => void;
  laid: T | null;
  /** The pen as `laid` was drawn with it, for what is worked out from it afterwards. */
  pen: Pen<P>;
  /** The words being measured. */
  unseen: ReactNode;
}

/** Longer than any line of words, and shorter than what a browser stops counting at. */
const ENDLESS = 4000;
/** What a word is taken for until it has been measured. */
const FIRST = { width: 90, height: 20 };

/**
 * Lays a drawing out from the real size of its words. Whatever `lay` asks of the pen is set unseen, measured, and the
 * drawing laid out again with it, until nothing is left to ask. What it returned the last time everything was measured
 * stays until then, so a drawing is never seen on guessed sizes. In a browser all of it is done before the page is painted,
 * so a drawing never comes after the page and pushes down what is under it. `of` is everything the words are written from. For that
 * moment the facts are newer than the drawing, and can be fewer: what is drawn with `laid` has to come from the facts it was
 * laid out from, so `lay` returns them with it.
 */
export function useLaid<P, T>(lay: (room: PenRoom, pen: Pen<P>) => T, write: (piece: P) => ReactNode, of: string): Laid<P, T> {
  const { locale, layout, scale } = useLook();
  const came = useLettersCame();
  const [width, setWidth] = useState(0);
  const from = `${of}|${locale}|${layout}|${scale}|${came}`;
  const [sizes, setSizes] = useState<{ from: string; of: Readonly<Record<string, Size>> }>({ from, of: {} });
  // Sizes belong to the words and the letters they were measured in, and one that comes late, from the letters before, is let go.
  if (sizes.from !== from) setSizes({ from, of: {} });
  const known = sizes.from === from ? sizes.of : null;
  const measure = useCallback(
    (key: string, size: Size) =>
      setSizes((was) => {
        const now = was.of[key];
        if (was.from !== from || (now && now.width === size.width && now.height === size.height)) return was;
        return { from, of: { ...was.of, [key]: { width: size.width, height: size.height } } };
      }),
    [from],
  );
  const room = useMemo<PenRoom>(() => {
    const line = (name: StyleName) => styleOf(name, locale, layout).line * growthOf(name, scale);
    return { width, scale, lines: { small: line('small'), note: line('note'), name: line('name'), title: line('title') } };
  }, [width, scale, locale, layout]);
  const now = useMemo(() => {
    const asked = new Map<string, Asked<P>>();
    const size = (piece: P, column: number | null) => {
      const key = `${column ?? 'line'}|${JSON.stringify(piece)}`;
      const found = known?.[key];
      if (!found) asked.set(key, { key, piece, room: column });
      return found ?? FIRST;
    };
    const pen: Pen<P> = { width: (piece) => size(piece, null).width, height: (piece, column) => size(piece, Math.max(1, Math.floor(column))).height };
    const laid = room.width > 0 ? lay(room, pen) : null;
    return { laid, pen, asked: [...asked.values()] };
  }, [room, known, lay]);
  const [kept, setKept] = useState(now);
  if (now.asked.length === 0 && kept !== now) setKept(now);
  return {
    onSize: useCallback((size: Size) => setWidth(Math.floor(size.width)), []),
    laid: kept.asked.length === 0 ? kept.laid : null,
    pen: kept.pen,
    unseen: now.asked.length ? (
      // A word that is as wide in the new letters as in the old would not be measured again, so all of them are set afresh.
      <View key={from} aria-hidden pointerEvents="none" style={{ position: 'absolute', top: 0, start: 0, width: 0, height: 0, overflow: 'hidden', opacity: 0 }}>
        {now.asked.map((one) => (
          <View key={one.key} style={{ position: 'absolute', top: 0, start: 0, width: one.room ?? ENDLESS, alignItems: 'flex-start' }}>
            <Measured onSize={(size) => measure(one.key, size)} style={{ maxWidth: one.room ?? ENDLESS }}>
              {write(one.piece)}
            </Measured>
          </View>
        ))}
      </View>
    ) : null,
  };
}
