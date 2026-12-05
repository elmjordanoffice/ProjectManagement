import { View } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from './Text';

/** Initials on a neutral stone. Never colour-coded by person. */
export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  const t = useTheme();
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
  return (
    <View
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: t.c.fill,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text variant={size >= 40 ? 'body' : 'caption'} weight="600" tone="mutedOnFill" autoDirection>
        {initials}
      </Text>
    </View>
  );
}

/** A small label for a kind (Client, Vendor) or a clause reference. */
export function Tag({ label, outline, lang }: { label: string; outline?: boolean; lang?: 'en' | 'ar' }) {
  const t = useTheme();
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: space[2],
        paddingVertical: 2,
        borderRadius: radius.xs,
        backgroundColor: outline ? 'transparent' : t.c.fill,
        borderWidth: outline ? 1 : 0,
        borderColor: t.c.controlLine,
      }}
    >
      <Text variant="caption" tone={outline ? 'muted' : 'mutedOnFill'} lang={lang} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** A status stone and its word. The word carries the meaning; the colour only repeats it. */
export function Status({ tone, label }: { tone: 'green' | 'amber' | 'red' | 'grey' | 'ink'; label: string }) {
  const t = useTheme();
  const fill = { green: t.c.green, amber: t.c.amber, red: t.c.red, grey: t.c.controlLine, ink: t.c.ink }[tone];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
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
      <Text variant="footnote" weight="500">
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
