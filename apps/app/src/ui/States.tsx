import { createContext, useEffect, useId, useState, type ReactNode } from 'react';
import { Animated, Platform, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import { cardShadow, corner, radius, space } from '@almodeer/tokens';
import { useLongWait } from '../kit/longWait';
import { readErrorText } from '../lib/readErrorText';
import { useTheme } from '../theme/ThemeProvider';
import { Description } from './Bits';
import { Button } from './Button';
import { Icon, type IconComponent } from './Icon';
import { ArrowLeftIcon, WarningIcon } from './icons';
import { Press } from './Press';
import { PressLink } from './PressLink';
import { Text } from './Text';
import { domProps } from './web';

/** Teaches what belongs here and offers the one next step. */
export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon?: IconComponent;
  title: string;
  body: string;
  action?: { label: string; onPress: () => void };
}) {
  const t = useTheme();
  return (
    <View
      style={{
        alignItems: 'center',
        paddingVertical: space[12],
        paddingHorizontal: space[6],
        gap: space[3],
      }}
    >
      {icon ? (
        <View
          style={{
            width: 72,
            height: 72,
            borderRadius: radius.l,
            ...corner,
            backgroundColor: t.c.card,
            borderWidth: 1,
            borderColor: t.c.cardEdge,
            boxShadow: cardShadow(t.appearance),
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: space[2],
          }}
        >
          <Icon icon={icon} size={32} color={t.c.ink} weight="duotone" />
        </View>
      ) : null}
      <Text variant="title1" align="center" level={2} display>
        {title}
      </Text>
      <Text variant="body" tone="muted" align="center" style={{ maxWidth: 440 }}>
        {body}
      </Text>
      {action ? (
        <View style={{ marginTop: space[2] }}>
          <Button label={action.label} variant="primary" onPress={action.onPress} />
        </View>
      ) : null}
    </View>
  );
}

/**
 * What happened, what to do, and a retry; any technical detail is behind "Details". The reason comes from the
 * error's own message, passed as `detail` (src/lib/readErrorText.ts): the connection is named only when the
 * server could not be reached, and a record that is not here, or not this person's to read, is not asked for again.
 */
export function ErrorState({
  message,
  notFound,
  notAllowed,
  detail,
  onRetry,
}: {
  /** This page's own words for not having loaded. */
  message?: string;
  /** This page's own words for a record that is not here. */
  notFound?: string;
  /** This page's own words for a record that is not this person's to read. */
  notAllowed?: string;
  /** The error's own message, which says why. Every caller gives it, so no page can say only that it did not load. */
  detail: string | undefined;
  onRetry?: () => void;
}) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const why = readErrorText(t, detail);
  const own = { notFound, notAllowed, unreachable: message, ours: message, unknown: message }[why.fault];
  return (
    <View
      role="alert"
      style={{
        alignItems: 'center',
        paddingVertical: space[12],
        paddingHorizontal: space[6],
        gap: space[3],
      }}
    >
      <Icon icon={WarningIcon} size={28} color={t.c.inkMuted} />
      <Text variant="headline" align="center">
        {own ?? why.title}
      </Text>
      {why.body ? (
        <Text variant="body" tone="muted" align="center">
          {why.body}
        </Text>
      ) : null}
      {why.again ? (
        <View style={{ flexDirection: 'row', gap: space[2], marginTop: space[2] }}>
          {onRetry ? <Button label={t.m.common.retry} variant="primary" onPress={onRetry} /> : null}
          {detail ? <Button label={t.m.common.details} variant="quiet" onPress={() => setOpen((v) => !v)} aria-expanded={open} /> : null}
        </View>
      ) : null}
      {open && detail && why.again ? (
        <Text variant="footnote" tone="muted" lang="en" selectable>
          {detail}
        </Text>
      ) : null}
    </View>
  );
}

/** A grey block shaped like the content it stands in for, which has its room from the start and is drawn only once the wait is long. Pulses gently unless motion is reduced. */
export function Skeleton({ width = '100%', height = 16, round = radius.xs }: { width?: DimensionValue; height?: number; round?: number }) {
  const t = useTheme();
  const long = useLongWait();
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (t.prefs.reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.6,
          duration: 600,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 600,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, t.prefs.reduceMotion]);
  return (
    <Animated.View
      aria-hidden
      style={{
        width,
        height,
        borderRadius: round,
        backgroundColor: t.c.fill,
        opacity: long ? opacity : 0,
      }}
    />
  );
}

/** Loading placeholder for a page: a title line and a few rows. Announced once as "Loading". */
export function PageSkeleton({ rows = 4 }: { rows?: number }) {
  const t = useTheme();
  return (
    <View aria-busy aria-label={t.m.common.loading} role="progressbar" style={{ gap: space[4] }}>
      <Skeleton width={120} height={12} />
      <Skeleton width={280} height={40} round={radius.s} />
      <View style={{ height: space[4] }} />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} height={88} round={radius.l} />
      ))}
    </View>
  );
}

/** A page's one main action, filled with the accent: "Add a document", "Invite". */
/**
 * Whether the open project is archived, and so read-only (docs/knowledge-and-archive.md section 10.2):
 * the shell says so, and a page's main action, which always writes, is not offered.
 */
export const ReadOnlyContext = createContext(false);

/**
 * The link back to the page a deeper page belongs to ("← Documents"), above its title on a tablet or
 * a computer. A phone has none: its navigation bar carries the one back button (docs/redesign.md
 * section 4.1).
 */
export function PageBack({ label, onPress, style }: { label: string; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  if (t.layout === 'phone') return null;
  return (
    <View style={[{ alignItems: 'flex-start' }, style]}>
      <Button label={label} variant="quiet" size="small" icon={ArrowLeftIcon} iconDirectional onPress={onPress} />
    </View>
  );
}

/** A row in a list: leading element, title and subtitle, trailing element. Pressable when given onPress. */
export function ListRow({
  leading,
  title,
  subtitle,
  trailing,
  onPress,
  titleLang,
  href,
  description,
}: {
  leading?: ReactNode;
  title: string;
  subtitle?: string | null;
  trailing?: ReactNode;
  onPress?: () => void;
  titleLang?: 'en' | 'ar';
  href?: string;
  /** Words a screen reader reads after the row's title, such as what a count beside it means. */
  description?: string;
}) {
  const t = useTheme();
  const describedBy = useId();
  const described = description ? domProps({ 'aria-describedby': describedBy }) : {};
  const inner = (
    <>
      {leading}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body" weight="500" lang={titleLang} autoDirection={!titleLang}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="footnote" tone="muted" autoDirection>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
      {description ? <Description id={describedBy}>{description}</Description> : null}
    </>
  );
  const rowStyle = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space[3],
    minHeight: 56,
    paddingHorizontal: space[4],
    paddingVertical: space[2],
    borderRadius: radius.s,
  };
  const pressStyle = ({ hovered, pressed }: { hovered: boolean; pressed: boolean }) => [
    rowStyle,
    {
      backgroundColor: pressed ? t.c.fill : hovered ? t.c.surface : 'transparent',
    },
  ];
  if (href) {
    return (
      <PressLink href={href} ring="inner" style={pressStyle} {...described}>
        {inner}
      </PressLink>
    );
  }
  if (!onPress) return <View style={rowStyle}>{inner}</View>;
  return (
    <Press role="button" onPress={onPress} ring="inner" style={pressStyle} {...described}>
      {inner}
    </Press>
  );
}
