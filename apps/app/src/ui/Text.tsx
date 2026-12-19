import { Platform, Text as RNText, type TextProps as RNTextProps, type TextStyle as RNTextStyle, type StyleProp } from 'react-native';
import { textDirection, type Locale } from '@almodeer/i18n';
import type { TextStyleName } from '@almodeer/tokens';
import { familyFor, useTheme } from '../theme/ThemeProvider';

export type Tone =
  | 'primary'
  | 'muted'
  | 'mutedOnFill'
  | 'link'
  | 'deputy'
  | 'danger'
  | 'success'
  | 'onButton'
  | 'onButtonMuted'
  | 'onAccent'
  | 'inherit';

export interface TextProps extends Omit<RNTextProps, 'style'> {
  variant?: TextStyleName;
  tone?: Tone;
  weight?: '400' | '500' | '600' | '700';
  /** The language of this text when it differs from the interface (a contract quote, a name). */
  lang?: Locale;
  /**
   * Unknown direction (people's own words, a quote): the text takes the direction of its first
   * letter outside any isolated part, as the exports do, so it wraps and ends in its ellipsis in its
   * own direction. Text that is not a plain string is left to the browser (`dir="auto"`).
   */
  autoDirection?: boolean;
  tabular?: boolean;
  /**
   * 'own': a block of people's own words (a paragraph, a list item) starts at its own start side, so
   * an English paragraph in an Arabic page reads from the left with its bullets on one edge. Needs
   * `autoDirection`; 'auto' keeps the interface's alignment, as a name inside a line does.
   */
  align?: 'auto' | 'center' | 'own';
  style?: StyleProp<RNTextStyle>;
  /** Heading level for screen readers (1 to 4). */
  level?: 1 | 2 | 3 | 4;
  /** The brand face for display moments (sign-in, About, empty-state headlines). Latin only. */
  display?: boolean;
}

export function Text({
  variant = 'body',
  tone = 'primary',
  weight,
  lang,
  autoDirection,
  tabular,
  align = 'auto',
  style,
  level,
  display,
  ...rest
}: TextProps) {
  const t = useTheme();
  const script = lang ?? t.locale;
  const metrics = t.text(variant, script);
  const fontWeight = weight ?? metrics.fontWeight;
  const color =
    tone === 'inherit'
      ? undefined
      : {
          primary: t.c.ink,
          muted: t.c.inkMuted,
          mutedOnFill: t.c.inkMutedOnFill,
          link: t.c.link,
          deputy: t.c.deputyInk,
          danger: t.c.redInk,
          success: t.c.greenInk,
          onButton: t.c.onButton,
          onButtonMuted: t.c.onButtonMuted,
          onAccent: t.c.onAccent,
        }[tone];
  // Interface text runs in the interface's direction. Left alone, the web guesses from the first
  // letter, so an Arabic line that starts with an English name would be laid out left to right.
  const words = autoDirection ? plainText(rest.children) : null;
  const own = words === null ? null : textDirection(words, t.dir);
  const webProps = {
    ...(lang ? { lang } : {}),
    ...(autoDirection ? { dir: own ?? 'auto' } : lang ? {} : { dir: t.dir }),
    ...(level ? { 'aria-level': level } : {}),
  } as object;
  return (
    <RNText
      {...rest}
      {...webProps}
      role={level ? 'heading' : rest.role}
      style={[
        {
          fontSize: metrics.fontSize,
          lineHeight: metrics.lineHeight,
          fontWeight,
          fontFamily: familyFor(script, fontWeight, display ?? variant === 'display'),
          letterSpacing: metrics.tracking ? metrics.tracking * metrics.fontSize : 0,
          color,
          // Auto-direction text keeps the interface's alignment: an English name in an Arabic page still sits at the start.
          // On the web, dir="auto" would otherwise align it by its own direction, so the interface's start side is named outright.
          textAlign:
            autoDirection && align !== 'center' && Platform.OS === 'web'
              ? ((align === 'own' ? (own ?? t.dir) : t.dir) === 'rtl' ? 'right' : 'left')
              : align === 'own'
                ? 'auto'
                : align,
          fontVariant: tabular ? ['tabular-nums'] : undefined,
          writingDirection: own ?? undefined,
        },
        style,
      ]}
    />
  );
}

/** The children as one string when they are only words and numbers, or null. */
function plainText(children: RNTextProps['children']): string | null {
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (Array.isArray(children) && children.every((c) => typeof c === 'string' || typeof c === 'number')) return children.join('');
  return null;
}
