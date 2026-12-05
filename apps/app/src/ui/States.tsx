import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Platform, View, type DimensionValue } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Button } from './Button';
import { Icon, type IconComponent } from './Icon';
import { WarningIcon, WifiSlashIcon } from './icons';
import { Press } from './Press';
import { PressLink } from './PressLink';
import { Text } from './Text';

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
    <View style={{ alignItems: 'center', paddingVertical: space[12], paddingHorizontal: space[6], gap: space[3] }}>
      {icon ? (
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: t.c.surface, alignItems: 'center', justifyContent: 'center' }}>
          <Icon icon={icon} size={28} color={t.c.inkMuted} />
        </View>
      ) : null}
      <Text variant="title2" align="center" level={2} display>
        {title}
      </Text>
      <Text variant="body" tone="muted" align="center" style={{ maxWidth: 420 }}>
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

/** What happened, what to do, and a retry; any technical detail is behind "Details". */
export function ErrorState({ message, detail, onRetry }: { message?: string; detail?: string; onRetry?: () => void }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View role="alert" style={{ alignItems: 'center', paddingVertical: space[12], paddingHorizontal: space[6], gap: space[3] }}>
      <Icon icon={WarningIcon} size={28} color={t.c.inkMuted} />
      <Text variant="headline" align="center">
        {message ?? t.m.common.errorTitle}
      </Text>
      <Text variant="body" tone="muted" align="center">
        {t.m.common.errorBody}
      </Text>
      <View style={{ flexDirection: 'row', gap: space[2], marginTop: space[2] }}>
        {onRetry ? <Button label={t.m.common.retry} variant="primary" onPress={onRetry} /> : null}
        {detail ? <Button label={t.m.common.details} variant="quiet" onPress={() => setOpen((v) => !v)} aria-expanded={open} /> : null}
      </View>
      {open && detail ? (
        <Text variant="footnote" tone="muted" lang="en" selectable>
          {detail}
        </Text>
      ) : null}
    </View>
  );
}

/** A grey block shaped like the content it stands in for. Pulses gently unless motion is reduced. */
export function Skeleton({ width = '100%', height = 16, round = radius.xs }: { width?: DimensionValue; height?: number; round?: number }) {
  const t = useTheme();
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (t.prefs.reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.6, duration: 600, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(opacity, { toValue: 1, duration: 600, useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, t.prefs.reduceMotion]);
  return <Animated.View aria-hidden style={{ width, height, borderRadius: round, backgroundColor: t.c.fill, opacity }} />;
}

/** Loading placeholder for a page: a title line and a few rows. Announced once as "Loading". */
export function PageSkeleton({ rows = 4 }: { rows?: number }) {
  const t = useTheme();
  return (
    <View aria-busy aria-label={t.m.common.loading} role="progressbar" style={{ gap: space[4] }}>
      <Skeleton width={220} height={28} />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} height={56} round={radius.m} />
      ))}
    </View>
  );
}

/** Shown while offline. Says what still works. */
export function OfflineBanner() {
  const t = useTheme();
  return (
    <View
      role="status"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[2],
        paddingVertical: space[2],
        paddingHorizontal: space[4],
        backgroundColor: t.c.surface,
        borderBottomWidth: 1,
        borderBottomColor: t.c.line,
      }}
    >
      <Icon icon={WifiSlashIcon} size={16} color={t.c.inkMuted} />
      <Text variant="footnote" tone="muted">
        {t.m.common.offline}
      </Text>
    </View>
  );
}

/** A page's title row: the title, an optional line under it, and at most one primary action. */
export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: t.layout === 'phone' ? 'column' : 'row', alignItems: t.layout === 'phone' ? 'stretch' : 'flex-end', gap: space[4], marginBottom: space[6] }}>
      <View style={{ flex: t.layout === 'phone' ? undefined : 1, gap: space[1] }}>
        <Text variant={t.layout === 'phone' ? 'title1' : 'largeTitle'} level={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="body" tone="muted" style={{ maxWidth: 640 }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {action}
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
  label,
  titleLang,
  href,
}: {
  leading?: ReactNode;
  title: string;
  subtitle?: string | null;
  trailing?: ReactNode;
  onPress?: () => void;
  label?: string;
  titleLang?: 'en' | 'ar';
  href?: string;
}) {
  const t = useTheme();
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
    { backgroundColor: pressed ? t.c.fill : hovered ? t.c.surface : 'transparent' },
  ];
  if (href) {
    return (
      <PressLink href={href} aria-label={label} ring="inner" style={pressStyle}>
        {inner}
      </PressLink>
    );
  }
  if (!onPress) return <View style={rowStyle}>{inner}</View>;
  return (
    <Press role="button" aria-label={label} onPress={onPress} ring="inner" style={pressStyle}>
      {inner}
    </Press>
  );
}
