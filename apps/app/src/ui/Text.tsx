import { Platform, Text as RNText, type TextProps as RNTextProps, type TextStyle as RNTextStyle, type StyleProp } from 'react-native';
import type { Locale } from '@almodeer/i18n';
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
  /** Unknown direction (user content): let the browser decide from the first strong character. */
  autoDirection?: boolean;
  tabular?: boolean;
  align?: 'auto' | 'center';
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
  const webProps = {
    ...(lang ? { lang } : {}),
    ...(autoDirection ? { dir: 'auto' } : lang ? {} : { dir: t.dir }),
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
          textAlign: autoDirection && align === 'auto' && Platform.OS === 'web' ? (t.dir === 'rtl' ? 'right' : 'left') : align,
          fontVariant: tabular ? ['tabular-nums'] : undefined,
        },
        style,
      ]}
    />
  );
}
