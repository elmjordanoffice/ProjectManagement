import { createContext, useContext, useEffect, useId, useState, type ReactNode } from 'react';
import { Animated, Platform, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import { cardShadow, corner, radius, space } from '@almodeer/tokens';
import { readErrorText } from '../lib/readErrorText';
import { useTheme } from '../theme/ThemeProvider';
import { BarActionsContext, useBarActions } from './BarActions';
import { Description } from './Bits';
import { Button } from './Button';
import { Icon, type IconComponent } from './Icon';
import { ArrowLeftIcon, WarningIcon, WifiSlashIcon } from './icons';
import { Press } from './Press';
import { PressLink } from './PressLink';
import { Text } from './Text';
import { domProps, usePageTitle } from './web';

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

/** A grey block shaped like the content it stands in for. Pulses gently unless motion is reduced. */
export function Skeleton({ width = '100%', height = 16, round = radius.xs }: { width?: DimensionValue; height?: number; round?: number }) {
  const t = useTheme();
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
        opacity,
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

/**
 * A short line above a title: the date, a stage, a kind. A question the page answers ("Is work piling up
 * anywhere?") is a sentence, and reads in sentence case at every size, as it does under a phone's title.
 */
export function Eyebrow({ children }: { children: string }) {
  const t = useTheme();
  const question = /[?؟]\s*$/.test(children);
  return (
    <Text
      variant="caption"
      weight="600"
      tone="muted"
      style={t.locale === 'en' && !question ? { textTransform: 'uppercase', letterSpacing: 0.9 } : undefined}
    >
      {children}
    </Text>
  );
}

/** A page's one main action, filled with the accent: "Add a document", "Invite". */
/**
 * Whether the open project is archived, and so read-only (docs/knowledge-and-archive.md section 10.2):
 * the shell says so, and a page's main action, which always writes, is not offered.
 */
export const ReadOnlyContext = createContext(false);

export interface MainAction {
  label: string;
  icon?: IconComponent;
  onPress: () => void;
  /** Not yet: nothing to act on, such as a form with nothing changed. A phone's bar leaves it out until it is ready. */
  disabled?: boolean;
}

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

/**
 * A page's title row, in one of two styles (UX-62). A reading page has an eyebrow, the title large
 * in the display face and a line under it. A working page (the plan, Tasks, Commitments) is compact:
 * a smaller title, its line, and a count of what it holds ("34 tasks · 5 late"), so the work starts
 * higher. Either way the page's one main action (`main`) sits in the top corner at the end. On a
 * phone the title is the large title under the navigation bar, the main action is a button in that
 * bar, and the eyebrow and the line of purpose are left out, as an iOS screen has neither; a working
 * page's count stays, because it says what the page holds, and so does a `fact`.
 */
export function PageHeader({
  eyebrow,
  fact,
  factUnder,
  title,
  subtitle,
  action,
  main: offered,
  compact,
  count,
}: {
  eyebrow?: string;
  /**
   * In place of `eyebrow`, a short line that carries a fact about what the page shows: a meeting's
   * date, when a document was sent, how many plans are approved. Wider screens show it as the
   * eyebrow; a phone shows it under the large title (docs/redesign.md section 4.4).
   */
  fact?: string;
  /** The fact sits under the title at every size, in sentence case, where the page already has a back link that names its place. */
  factUnder?: boolean;
  title: string;
  subtitle?: string;
  /** Other buttons in the corner, such as a document's Download. */
  action?: ReactNode;
  main?: MainAction;
  compact?: boolean;
  /** On a compact header: what the page holds, such as "34 tasks · 5 late". */
  count?: string;
}) {
  const t = useTheme();
  const readOnly = useContext(ReadOnlyContext);
  const main = readOnly ? undefined : offered;
  const phone = t.layout === 'phone';
  const top = factUnder ? eyebrow : (fact ?? eyebrow);
  const under = fact && (phone || factUnder);
  // A page's heading names it in the document title too, so a document, a brief or a plan opened
  // in two tabs is told apart there as well as on screen.
  usePageTitle(title);
  // On a phone the main action is a button in the navigation bar, as iOS places it.
  const inBar = useBarActions(main && !main.disabled ? [{ key: 'main', label: main.label, icon: main.icon, onPress: main.onPress }] : null);
  const barred = !!useContext(BarActionsContext);
  return (
    <View
      style={{
        flexDirection: phone ? 'column' : 'row',
        alignItems: phone ? 'stretch' : 'flex-start',
        gap: compact ? space[3] : space[4],
        marginBottom: phone ? space[4] : compact ? space[4] : space[8],
      }}
    >
      <View style={{ flex: phone ? undefined : 1, gap: compact ? space[1] : space[2] }}>
        {top && !phone ? <Eyebrow>{top}</Eyebrow> : null}
        <Text variant={phone ? 'largeTitle' : compact ? 'title1' : 'display'} level={1} display={!phone} autoDirection>
          {title}
        </Text>
        {under ? (
          <Text variant="footnote" tone="muted" tabular>
            {fact}
          </Text>
        ) : null}
        {subtitle && !phone ? (
          <Text variant={compact ? 'body' : 'headline'} weight="400" tone="muted" style={{ maxWidth: 640 }}>
            {subtitle}
          </Text>
        ) : null}
        {compact && count ? (
          <Text variant="footnote" weight="600" tabular>
            {count}
          </Text>
        ) : null}
      </View>
      {action}
      {main && !inBar && !barred ? <Button label={main.label} icon={main.icon} variant="primary" disabled={main.disabled} onPress={main.onPress} /> : null}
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
