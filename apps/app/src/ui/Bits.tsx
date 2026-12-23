import { createContext, useContext } from 'react';
import { View } from 'react-native';
import { corner, radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from './Text';
import { isWeb } from './web';

/** A name's initials. The direction marks Arabic text wraps a Latin name in are not letters, so they are left out. */
export function initialsOf(name: string): string {
  return name
    .replace(/[\u200E\u200F\u2066-\u2069]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

/**
 * Initials on a stone. With `color`, the stone takes an identity colour (the person's party), and
 * the initials are white; without, it is neutral. `ring` separates stacked avatars.
 */
export function Avatar({ name, size = 32, color, ring }: { name: string; size?: number; color?: string; ring?: string }) {
  const t = useTheme();
  return (
    <View
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color ?? t.c.fill,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: ring ? 2 : 0,
        borderColor: ring,
      }}
    >
      <Text
        variant={size >= 40 ? 'body' : 'caption'}
        weight="600"
        tone={color ? 'inherit' : 'mutedOnFill'}
        style={color ? { color: '#FFFFFF' } : undefined}
        autoDirection
        maxFontSizeMultiplier={1.2}
      >
        {initialsOf(name)}
      </Text>
    </View>
  );
}

/** Overlapping avatars, then "+n". Decorative: the count beside it says how many. */
export function AvatarStack({ people, max = 5, size = 32 }: { people: { name: string; color?: string }[]; max?: number; size?: number }) {
  const t = useTheme();
  const shown = people.slice(0, max);
  const more = people.length - shown.length;
  return (
    <View aria-hidden style={{ flexDirection: 'row' }}>
      {shown.map((p, i) => (
        <View key={`${p.name}-${i}`} style={{ marginStart: i === 0 ? 0 : -size / 4.5 }}>
          <Avatar name={p.name} color={p.color} size={size} ring={t.c.card} />
        </View>
      ))}
      {more > 0 ? (
        <View style={{ marginStart: -size / 4.5 }}>
          <View
            style={{
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: t.c.fill,
              borderWidth: 2,
              borderColor: t.c.card,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text variant="caption" weight="600" tone="mutedOnFill" tabular maxFontSizeMultiplier={1.2}>
              {`+${more}`}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** A small count beside a navigation item. Its number is part of the item's accessible name. */
export function Badge({ count, strong }: { count: number; strong?: boolean }) {
  const t = useTheme();
  return (
    <View
      style={{
        minWidth: 22,
        height: 20,
        paddingHorizontal: 6,
        borderRadius: radius.pill,
        ...corner,
        backgroundColor: strong ? t.c.button : t.c.fill,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text variant="caption" weight="600" tone={strong ? 'onButton' : 'mutedOnFill'} tabular lang="en" maxFontSizeMultiplier={1.3}>
        {String(count)}
      </Text>
    </View>
  );
}

/**
 * Words a screen reader reads after a control's name, kept out of sight: what a badge's count means
 * ("4 waiting for your decision"). Point the control's aria-describedby at `id`. The control keeps
 * the words on screen as its name, so voice control finds it by what people see (WCAG 2.5.3).
 */
export function Description({ id, children }: { id: string; children: string }) {
  return isWeb ? (
    <Text nativeID={id} style={{ display: 'none' }}>
      {children}
    </Text>
  ) : null;
}

/** A coloured dot that tells things apart (a project, a party). Decorative. */
export function Dot({ color, size = 8 }: { color: string; size?: number }) {
  return (
    <View
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
      }}
    />
  );
}

/** A small label for a kind (Client, Vendor) or a clause reference. */
/** The surface content sits on: a card, or a raised one such as a sheet, which in dark appearance is the colour of `fill`. */
export const SurfaceContext = createContext<'card' | 'raised'>('card');

export function Tag({ label, outline, lang }: { label: string; outline?: boolean; lang?: 'en' | 'ar' }) {
  const t = useTheme();
  // On a raised surface of the same colour as `fill` (a sheet in dark appearance) a filled tag would
  // vanish into loose muted text, so it draws its edge instead and still reads as a tag.
  const vanishes = useContext(SurfaceContext) === 'raised' && t.c.raised === t.c.fill;
  const edged = outline || vanishes;
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: space[2],
        paddingVertical: 2,
        borderRadius: radius.xs,
        ...corner,
        backgroundColor: edged ? 'transparent' : t.c.fill,
        borderWidth: edged ? 1 : 0,
        borderColor: t.c.controlLine,
      }}
    >
      <Text variant="caption" tone={edged ? 'muted' : 'mutedOnFill'} lang={lang} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export type StoneTone = 'green' | 'amber' | 'red' | 'grey' | 'ink';

/** A status stone alone, for a line whose own words name the status beside it. Hidden from screen readers, which read the words. */
export function Stone({ tone }: { tone: StoneTone }) {
  const t = useTheme();
  const fill = {
    green: t.c.green,
    amber: t.c.amber,
    red: t.c.red,
    grey: t.c.controlLine,
    ink: t.c.ink,
  }[tone];
  return (
    <View
      aria-hidden
      style={{
        width: 10,
        height: 8,
        borderRadius: 5,
        backgroundColor: fill,
        borderWidth: tone === 'amber' ? 1 : 0,
        borderColor: t.c.amberEdge,
      }}
    />
  );
}

/** A status stone and its word. The word carries the meaning; the colour only repeats it. */
export function Status({ tone, label }: { tone: StoneTone; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Stone tone={tone} />
      {/* A long label wraps beside its dot rather than running past its container. */}
      <Text variant="footnote" weight="500" style={{ flexShrink: 1 }}>
        {label}
      </Text>
    </View>
  );
}

/** A keyboard key, shown in hints and menus. Hidden from screen readers, which announce shortcuts their own way. */
export function Kbd({ children }: { children: string }) {
  const t = useTheme();
  return (
    <View
      aria-hidden
      style={{
        minWidth: 20,
        height: 20,
        paddingHorizontal: 5,
        borderRadius: radius.xs,
        ...corner,
        borderWidth: 1,
        borderColor: t.c.line,
        backgroundColor: t.c.surface,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text variant="caption" tone="muted" lang="en">
        {children}
      </Text>
    </View>
  );
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const t = useTheme();
  return <View role="separator" style={{ height: 1, backgroundColor: t.c.line, marginStart: inset }} />;
}
