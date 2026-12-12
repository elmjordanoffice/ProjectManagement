import { Children, useId, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { corner, radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Description } from './Bits';
import { Icon, type IconComponent } from './Icon';
import { CaretRightIcon } from './icons';
import { Press } from './Press';
import { PressLink } from './PressLink';
import { Text } from './Text';
import { domProps } from './web';

/** Where a row's text starts when it has a leading icon: the row's padding, the icon tile and the gap. */
export const ICON_INSET = space[4] + 30 + space[3];

/**
 * A group of rows as an iOS inset grouped list: a rounded group on the page's grouped background,
 * with hairlines between the rows that start where the rows' text starts. `title` heads the group
 * and names its list; `inset` is where the hairlines start (ICON_INSET for rows with an icon).
 */
export function Group({ title, label, inset = space[4], children }: { title?: string; label?: string; inset?: number; children: ReactNode }) {
  const t = useTheme();
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <View style={{ gap: space[2] }}>
      {title ? (
        <Text variant="footnote" tone="muted" level={2} style={{ paddingHorizontal: space[4] }}>
          {title}
        </Text>
      ) : null}
      <View role="list" aria-label={label ?? title} style={{ borderRadius: radius.m, ...corner, backgroundColor: t.c.card, overflow: 'hidden' }}>
        {rows.map((row, i) => (
          <View key={i} role="listitem">
            {i > 0 ? <View aria-hidden style={{ height: StyleSheet.hairlineWidth, marginStart: inset, backgroundColor: t.c.line }} /> : null}
            {row}
          </View>
        ))}
      </View>
    </View>
  );
}

/** A leading icon in a neutral rounded tile, as iOS lists draw theirs. */
export function RowIcon({ icon }: { icon: IconComponent }) {
  const t = useTheme();
  return (
    <View aria-hidden style={{ width: 30, height: 30, borderRadius: 7, ...corner, backgroundColor: t.c.fill, alignItems: 'center', justifyContent: 'center' }}>
      <Icon icon={icon} size={18} color={t.c.ink} />
    </View>
  );
}

/**
 * A row in a group: a leading icon or avatar, the title and one secondary line, and a trailing
 * value, count or chevron. With `href` it is a link and with `onPress` a button, either with a
 * chevron. The row is named by its title; the secondary line and what a count means are read after it.
 * The trailing element is drawn only: words in it ("You", a status) go in `description` as well.
 */
export function GroupRow({
  title,
  subtitle,
  leading,
  trailing,
  href,
  onPress,
  current,
  description,
  titleLang,
  subtitleAuto,
  subtitleLines = 2,
  titleLines = 2,
}: {
  title: string;
  subtitle?: string | null;
  /** How many lines the title may wrap onto before it is cut; a title that says what changed, with its new value, takes more. */
  titleLines?: number;
  /** How many lines the secondary line may wrap onto before it is cut; a line of details that must be read whole takes more. */
  subtitleLines?: number;
  /** The secondary line is people's own words (a quote, a title, names): it runs in its own direction (Text's autoDirection). */
  subtitleAuto?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
  href?: string;
  onPress?: () => void;
  /** How the row is marked when it leads to where the person is. */
  current?: 'page' | 'true';
  /** Read after the title, such as what a count beside it means or the word on a trailing tag. */
  description?: string;
  titleLang?: 'en' | 'ar';
}) {
  const t = useTheme();
  const describedBy = useId();
  const said = [subtitle, description].filter(Boolean).join(' ');
  // Secondary lines are the size of body text off a phone: 15 in Latin, 16 in Arabic.
  const secondary = t.locale === 'ar' ? { fontSize: 16, lineHeight: 24 } : { fontSize: 15, lineHeight: 20 };
  const inner = (
    <>
      {leading}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text variant="body" lang={titleLang} autoDirection={!titleLang} numberOfLines={titleLines}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="footnote" tone="muted" numberOfLines={subtitleLines} autoDirection={subtitleAuto} aria-hidden style={secondary}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing ? <View aria-hidden>{trailing}</View> : null}
      {href || onPress ? <Icon icon={CaretRightIcon} size={14} weight="bold" directional color={t.c.inkMuted} /> : null}
      {said ? <Description id={describedBy}>{said}</Description> : null}
    </>
  );
  const look = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space[3],
    minHeight: 44,
    paddingHorizontal: space[4],
    paddingVertical: space[2] + 2,
  };
  const pressed = ({ pressed: down }: { pressed: boolean }) => [look, { backgroundColor: down ? t.c.fill : 'transparent' }];
  const describe = domProps({ 'aria-describedby': said ? describedBy : undefined });
  if (href)
    return (
      <PressLink href={href} aria-current={current} ring="inner" {...describe} style={pressed}>
        {inner}
      </PressLink>
    );
  if (onPress)
    return (
      <Press role="button" onPress={onPress} ring="inner" {...describe} style={pressed}>
        {inner}
      </Press>
    );
  return (
    <View style={look} {...describe}>
      {inner}
    </View>
  );
}
