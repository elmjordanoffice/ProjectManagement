import type { ReactNode } from 'react';
import { View } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { DeputyStone, Icon, Spinner, Text } from '../ui';
import { InfoIcon, WarningIcon } from '../ui/icons';

type NoticeTone = 'info' | 'warning' | 'deputy';

/** A short notice inside a page or card: an icon, the words, and at most one action. */
export function Notice({ tone = 'info', children, action, busy, below }: { tone?: NoticeTone; children: string; action?: ReactNode; busy?: boolean; below?: ReactNode }) {
  const t = useTheme();
  const edge = tone === 'warning' ? t.c.amber : tone === 'deputy' ? t.c.deputy : t.c.controlLine;
  return (
    <View
      role="note"
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: space[3],
        alignItems: 'center',
        paddingVertical: space[3],
        paddingHorizontal: space[4],
        borderRadius: radius.s,
        backgroundColor: t.c.surface,
        borderStartWidth: 3,
        borderStartColor: edge,
      }}
    >
      {busy ? (
        <Spinner />
      ) : tone === 'deputy' ? (
        <DeputyStone size={14} />
      ) : (
        <Icon icon={tone === 'warning' ? WarningIcon : InfoIcon} size={18} color={tone === 'warning' ? t.c.amberEdge : t.c.inkMuted} weight="fill" />
      )}
      <Text variant="footnote" style={{ flex: 1, minWidth: 200 }}>
        {children}
      </Text>
      {action}
      {/* What the notice lists, such as the rows changed since approval, set under its words. */}
      {below ? <View style={{ flexBasis: '100%', paddingStart: 18 + space[3] }}>{below}</View> : null}
    </View>
  );
}

/**
 * A label in the interface's language followed by text in whatever language it was written in. The
 * text is set apart, so an English reason keeps its punctuation in an Arabic sentence, and the reverse.
 */
export function LabelledText({ label, text, tone = 'muted' }: { label: string; text: string; tone?: 'muted' | 'primary' }) {
  return (
    <Text variant="footnote" tone={tone}>
      {`${label}: `}
      <Text variant="footnote" tone={tone} autoDirection>
        {text}
      </Text>
    </Text>
  );
}

/** Says the Deputy text on a screen is hand-written test text, never Deputy's work. */
export function HandWrittenNote() {
  const t = useTheme();
  return <Notice tone="warning">{t.m.plans.handWritten}</Notice>;
}
