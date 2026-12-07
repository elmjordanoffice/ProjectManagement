/**
 * The list behind the Today ring (docs/design-system.md section 14.5: every visual opens what is
 * behind it): every thing that needs the person today, the same items the ring and the sentence
 * count, each row opening what it is about. It opens in a sheet, one tap deeper than Today.
 */
import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { corner, radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { GroupRow, Sheet, Text } from '../ui';
import type { TodayItem, TodayTarget } from './answers';

export function TodayListSheet({
  open,
  onClose,
  items,
  onOpen,
}: {
  open: boolean;
  onClose: () => void;
  items: readonly TodayItem[];
  /** Opens what an item is about, once the sheet has closed and focus is back where it was. */
  onOpen: (target: TodayTarget) => void;
}) {
  const t = useTheme();
  const chosen = useRef<TodayTarget | null>(null);
  const title = t.m.todayScreen.listTitle;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      onDismiss={() => {
        const target = chosen.current;
        chosen.current = null;
        if (target) onOpen(target);
      }}
    >
      {items.length === 0 ? (
        <Text variant="body" tone="muted">
          {t.m.overview.nothingWhy}
        </Text>
      ) : (
        // Set off from the sheet's own fill, as an inset grouped list in a sheet is.
        <View role="list" aria-label={title} style={{ borderRadius: radius.m, ...corner, backgroundColor: t.c.surface, overflow: 'hidden' }}>
          {items.map((item, i) => {
            const target = item.target;
            return (
              <View key={item.key} role="listitem">
                {i > 0 ? <View aria-hidden style={{ height: StyleSheet.hairlineWidth, marginStart: space[4], backgroundColor: t.c.line }} /> : null}
                <GroupRow
                  title={item.label}
                  subtitle={item.detail}
                  onPress={
                    target
                      ? () => {
                          chosen.current = target;
                          onClose();
                        }
                      : undefined
                  }
                />
              </View>
            );
          })}
        </View>
      )}
    </Sheet>
  );
}
