import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { messages, type Locale, type Messages } from '@almodeer/i18n';
import { aloneColumns, columns, focusWidth, frameOf, growthOf, heights, rolesFor, styleOf, type Frame, type GlassKind, type LayoutClass, type Roles, type StyleName, type StyleWeight } from '@almodeer/tokens';
import { lookFamily } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { useTextScale } from './textScale';

/** Letters set in a style, ready for a `Text`: sizes as the reader asks for them, on every platform. */
export interface Letters {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
}

/** What every part of the new look needs to know about the reader and the window. */
export interface Look {
  locale: Locale;
  dir: 'ltr' | 'rtl';
  rtl: boolean;
  m: Messages;
  /** The colour roles, in the reader's appearance and contrast. */
  c: Roles;
  /** The pane of glass it is in. */
  glass?: GlassKind;
  /** The `boxShadow` of a thing to pick up or choose. */
  lift: string;
  /** The `boxShadow` of what floats without being glass. Glass casts its own, and nothing else has a shadow. */
  float: string;
  appearance: 'light' | 'dark';
  /** The window's class: it picks the frame and the type. How a page is arranged follows its content's own width (`usePage`). */
  layout: LayoutClass;
  frame: Frame;
  /** The page is being printed. */
  paper: boolean;
  /** A dark ground is either not seen or takes its words along, on paper and in a system's own colours: the lead tile is a plain one. */
  flat: boolean;
  /** Where the content starts and ends, and what is between its columns. */
  columns: (typeof columns)[Frame];
  window: { width: number; height: number };
  /** The reader's text size, 1 being the usual. Whatever holds words grows by it; so does a stone beside them. */
  scale: number;
  /** Worked by a finger: a target is 44 by 44. */
  touch: boolean;
  /** Less motion asked for: a movement becomes a short fade, or its end. */
  still: boolean;
  /** Less transparency or more contrast asked for, or a browser that can't blur: whatever floats stands on `glassPlain`. */
  plain: boolean;
  /** More contrast asked for. */
  firm: boolean;
  /** The keyboard is in use, so focus shows. */
  keyboard: boolean;
  focusRing: number;
  /**
   * A style's letters in a script. In the apps the system makes them larger, up to `mostGrowth`, so there they come at
   * their usual size; a browser has no such thing, so on the web they come already grown. `grows` stops them sooner than
   * their style does: the names in a bar.
   */
  letters: (name: StyleName, options?: { weight?: StyleWeight; script?: Locale; grows?: number }) => Letters;
}

const LookContext = createContext<Look | null>(null);

const lettersOf =
  (locale: Locale, layout: LayoutClass, scale: number): Look['letters'] =>
  (name, { weight, script = locale, grows = Infinity } = {}) => {
    const s = styleOf(name, script, layout);
    const k = Platform.OS === 'web' ? Math.min(growthOf(name, scale), grows) : 1;
    // In an Arabic line an English name isn't tracked either, so the two sit alike.
    const tracking = locale === 'ar' ? 0 : s.tracking;
    return { fontFamily: lookFamily(script, weight ?? s.weight), fontSize: s.size * k, lineHeight: s.line * k, letterSpacing: s.size * k * tracking };
  };

/** A browser too old to blur what is behind an element. */
const NO_BLUR = Platform.OS === 'web' && typeof CSS !== 'undefined' && !CSS.supports('backdrop-filter', 'blur(1px)') && !CSS.supports('-webkit-backdrop-filter', 'blur(1px)');

/**
 * Gives the parts under it the new look. The app's root holds one; the frame round a page holds another, which says
 * whether the sidebar is folded to the rail (`railed`), or that the page has none of the bars (`alone`).
 */
export function LookProvider({ railed = false, alone = false, children }: { railed?: boolean; alone?: boolean; children: ReactNode }) {
  const t = useTheme();
  const scale = useTextScale();
  const { locale, dir, isRTL, m, appearance, layout, width, height, paper, touch, keyboard } = t;
  const { moreContrast, reduceMotion, reduceTransparency, ownColours } = t.prefs;
  const look = useMemo<Look>(() => {
    const frame = paper ? 'paper' : frameOf(width, railed);
    return {
      locale,
      dir,
      rtl: isRTL,
      m,
      c: rolesFor(appearance, moreContrast),
      ...heights[appearance],
      appearance,
      layout,
      frame,
      paper,
      flat: paper || ownColours,
      columns: alone && !paper ? aloneColumns[layout] : columns[frame],
      window: { width, height },
      scale,
      touch,
      still: reduceMotion,
      plain: reduceTransparency || moreContrast || NO_BLUR,
      firm: moreContrast,
      keyboard,
      focusRing: focusWidth(moreContrast),
      letters: lettersOf(locale, layout, scale),
    };
  }, [locale, dir, isRTL, m, appearance, layout, width, height, paper, touch, keyboard, moreContrast, reduceMotion, reduceTransparency, ownColours, scale, railed, alone]);
  return <LookContext.Provider value={look}>{children}</LookContext.Provider>;
}

/** Inside a pane of glass every part takes the colours that are read on it, without being told. */
export function OnGlass({ kind, children }: { kind: GlassKind; children: ReactNode }) {
  const look = useLook();
  const inside = useMemo<Look>(() => ({ ...look, glass: kind, c: rolesFor(look.appearance, look.firm, kind) }), [look, kind]);
  return <LookContext.Provider value={inside}>{children}</LookContext.Provider>;
}

/** What a document says, inside a page in another language: its letters, its direction and its own words for things. */
export function Speaks({ language, children }: { language: Locale; children: ReactNode }) {
  const look = useLook();
  const own = useMemo<Look>(
    () => (language === look.locale ? look : { ...look, locale: language, dir: language === 'ar' ? 'rtl' : 'ltr', rtl: language === 'ar', m: messages(language), letters: lettersOf(language, look.layout, look.scale) }),
    [look, language],
  );
  return <LookContext.Provider value={own}>{children}</LookContext.Provider>;
}

export function useLook(): Look {
  const look = useContext(LookContext);
  if (!look) throw new Error('useLook outside LookProvider');
  return look;
}

/**
 * What has been answered loses its ink and keeps its place: the words and the drawings in it turn grey, and nothing
 * under a finger moves.
 */
export function Quiet({ on, children }: { on: boolean; children: ReactNode }) {
  const look = useLook();
  const quiet = useMemo<Look>(() => (on ? { ...look, c: { ...look.c, ink: look.c.mute, lateInk: look.c.mute, riskInk: look.c.mute } } : look), [on, look]);
  return <LookContext.Provider value={quiet}>{children}</LookContext.Provider>;
}

/** For what changes what the parts inside it are told of the page, as a tile does, whose ground is its own. */
export function LookAs({ look, children }: { look: Look; children: ReactNode }) {
  return <LookContext.Provider value={look}>{children}</LookContext.Provider>;
}
