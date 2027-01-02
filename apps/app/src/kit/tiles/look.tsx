import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { rolesOnTile, spaceOf, tileColours, tileStyleOf, type TileColours, type TileSpace, type TileTone } from '@almodeer/tokens';
import { lookFamily } from '../../theme/fonts';
import { LookAs, useLook, type Look } from '../look';

/** What the parts in a tile know beside the look: its tone, whether they stand on it, on a card in it or on the ground between tiles, and the colours only tiles have. */
export interface Tiled extends TileColours {
  tone: TileTone;
  within: 'tile' | 'card' | 'ground';
  space: TileSpace;
}

const TileContext = createContext<Tiled | null>(null);
/** The letters every other page has, for what floats over a page of tiles. */
const LettersContext = createContext<Look['letters'] | null>(null);

/** The tile this stands in; a plain one's colours on the page of tiles itself. Null on every other page. */
export const useInTile = (): Tiled | null => useContext(TileContext);

export function useTiled(): Tiled {
  const tile = useInTile();
  if (!tile) throw new Error('A part of a tile outside a page of tiles');
  return tile;
}

/** Gives the parts inside it the colours that are read on a tile of this tone, on a card in one, or on the page's ground between them, without their being told. */
export function OnTile({ tone: asked, within = 'tile', children }: { tone: TileTone; within?: Tiled['within']; children: ReactNode }) {
  const look = useLook();
  const { appearance, firm, flat, layout } = look;
  const tone = flat && asked === 'lead' ? 'plain' : asked;
  const inside = useMemo<Look>(() => ({ ...look, c: rolesOnTile(appearance, tone, firm, within === 'card' ? 'card' : 'tile') }), [look, appearance, tone, firm, within]);
  const tile = useMemo<Tiled>(() => ({ tone, within, space: spaceOf(layout), ...tileColours(appearance, tone, firm, within === 'ground' ? 'ground' : 'tile') }), [tone, layout, appearance, firm, within]);
  return (
    <LookAs look={inside}>
      <TileContext.Provider value={tile}>{children}</TileContext.Provider>
    </LookAs>
  );
}

/** A page of tiles sets the six styles a step calmer: what is large on it is a figure. */
export function TileLetters({ children }: { children: ReactNode }) {
  const look = useLook();
  const { locale, layout, scale } = look;
  const inside = useMemo<Look>(
    () => ({
      ...look,
      letters: (name, { weight, script = locale, grows = Infinity } = {}) => {
        const s = tileStyleOf(name, script, layout);
        const k = Platform.OS === 'web' ? Math.min(scale, s.grows ?? scale, grows) : 1;
        // In an Arabic line an English name isn't tracked either, so the two sit alike.
        return { fontFamily: lookFamily(script, weight ?? s.weight), fontSize: s.size * k, lineHeight: s.line * k, letterSpacing: locale === 'ar' ? 0 : s.size * k * s.tracking };
      },
    }),
    [look, locale, layout, scale],
  );
  return (
    <LettersContext.Provider value={look.letters}>
      <LookAs look={inside}>{children}</LookAs>
    </LettersContext.Provider>
  );
}

/** What stands on a page's ground and isn't a tile: a sheet of paper keeps the letters and the colours a page of its own has. `look`: the page's. */
export function AsPage({ look, children }: { look: Look; children: ReactNode }) {
  return (
    <LookAs look={look}>
      <TileContext.Provider value={null}>{children}</TileContext.Provider>
    </LookAs>
  );
}

/** What floats over a page of tiles, a menu, a panel or a sheet, stands on glass and not on the tile it was opened from. */
export function OffTile({ children }: { children: ReactNode }) {
  const look = useLook();
  const letters = useContext(LettersContext);
  const outside = useMemo<Look>(() => (letters ? { ...look, letters } : look), [look, letters]);
  return (
    <LookAs look={outside}>
      <TileContext.Provider value={null}>{children}</TileContext.Provider>
    </LookAs>
  );
}
