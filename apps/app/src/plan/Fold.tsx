/**
 * A section of the task panel. On a phone, a section given a summary starts folded to one row, its
 * heading with a one-line summary ("25 Jan – 14 Feb · no slack"), and opens when pressed, so what
 * is read first, the status and the check-in, is not pushed off the half-height sheet (UX-19).
 * Elsewhere it is a heading with what is under it.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, Press, Text } from '../ui';
import { CaretDownIcon, CaretUpIcon } from '../ui/icons';

export function Fold({
  title,
  summary,
  action,
  open: openProp,
  onToggle,
  children,
}: {
  title: string;
  /** What the folded row says about the section; without it the section never folds. */
  summary?: string;
  /** A button beside the heading, shown once the section is open. */
  action?: ReactNode;
  /** For a fold opened from elsewhere, such as Activity once a comment is sent. */
  open?: boolean;
  onToggle?: (open: boolean) => void;
  children: ReactNode;
}) {
  const t = useTheme();
  const [openSelf, setOpenSelf] = useState(false);
  const folds = t.layout === 'phone' && summary !== undefined;
  const open = openProp ?? openSelf;

  if (!folds) {
    return (
      <View style={{ gap: space[3] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: 32 }}>
          <Text variant="headline" level={3} style={{ flex: 1 }}>
            {title}
          </Text>
          {action}
        </View>
        {children}
      </View>
    );
  }

  const toggle = () => {
    setOpenSelf(!open);
    onToggle?.(!open);
  };
  return (
    <View style={{ gap: space[3] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        <View role="heading" aria-level={3} style={{ flex: 1 }}>
          <Press
            role="button"
            aria-expanded={open}
            onPress={toggle}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 48, paddingVertical: space[1] }}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="headline">{title}</Text>
              {open ? null : (
                <Text variant="footnote" tone="muted" numberOfLines={1} tabular autoDirection>
                  {summary}
                </Text>
              )}
            </View>
            <Icon icon={open ? CaretUpIcon : CaretDownIcon} size={18} color={t.c.inkMuted} />
          </Press>
        </View>
        {open ? action : null}
      </View>
      {open ? children : null}
    </View>
  );
}
