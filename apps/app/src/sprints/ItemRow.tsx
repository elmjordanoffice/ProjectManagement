/**
 * A backlog item as a row (docs/delivery-and-agile.md section 6.2): its kind in words, its name, its
 * epic, the team's estimate, its release, its owners and, when shared with a party, "Shared with
 * {party}"; then what its card says ("Stuck", "Returned", "Accepted"…), each in words. Pressing the row
 * opens the item. Its "⋯" menu holds Move up, Move down, Move to the top and Move to the bottom, so
 * nothing needs dragging (WCAG 2.5.7).
 */
import { useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { BacklogMove } from '@almodeer/domain';
import { interpolate, isolate } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { AvatarStack, IconButton, MenuItem, Popover, Press, Status, Text, type PressRef } from '../ui';
import { DotsThreeIcon } from '../ui/icons';
import { cardFlags, estimateLabel, releaseLabel } from './words';

export interface RowItem {
  id: string;
  kind: 'story' | 'bug' | 'task';
  name: string;
  epic: { name: string } | null;
  estimate: number | null;
  release: { number: number; name: string | null } | null;
  owners: readonly string[];
  sharedWith: readonly string[];
  stuck: boolean;
  answer: { outcome: 'accepted' | 'returned' } | null;
  addedAfterStart: boolean;
  carriedFrom: number | null;
  status: 'not_started' | 'in_progress' | 'done';
}

export function ItemRow({
  item,
  showEstimate = true,
  moves,
  onMove,
  onOpen,
  action,
}: {
  item: RowItem;
  /** Estimates are the team's; a client representative who is not the product owner reads none. */
  showEstimate?: boolean;
  /** The moves its menu offers here; none, no menu. */
  moves: readonly BacklogMove[];
  onMove: (move: BacklogMove) => void;
  onOpen?: () => void;
  /** A button under the row, inside it, such as planning's "Add to Sprint 5". */
  action?: ReactNode;
}) {
  const t = useTheme();
  const w = t.m.agile;
  const [menu, setMenu] = useState(false);
  const anchor = useRef<PressRef>(null);
  // Names typed in another language keep their own direction inside an Arabic line.
  const own = (text: string) => (t.locale === 'ar' ? isolate(text) : text);
  const details = [
    item.epic ? own(item.epic.name) : null,
    showEstimate ? estimateLabel(t.locale, t.m, item.estimate) : null,
    item.release ? own(releaseLabel(t.locale, item.release)) : null,
    ...item.sharedWith.map((p) => interpolate(w.backlog.shared, { party: own(p) })),
  ].filter((x): x is string => !!x);
  const flags = cardFlags(t.locale, t.m, item);
  const menuLabel = interpolate(t.m.sprints.backlog.row.menu, { name: own(item.name) });
  const done = item.status === 'done';
  const body = (
    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
      <Text variant="caption" weight="600" tone="muted">
        {w.kinds[item.kind]}
      </Text>
      <Text variant="body" weight="500" numberOfLines={2} autoDirection style={done ? { textDecorationLine: 'line-through', color: t.c.inkMuted } : undefined}>
        {item.name}
      </Text>
      {details.length > 0 ? (
        <Text variant="footnote" tone="muted" numberOfLines={2}>
          {details.join(' · ')}
        </Text>
      ) : null}
      {flags.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], marginTop: 2 }}>
          {flags.map((f) => (
            <Status key={f.key} tone={f.tone} label={f.label} />
          ))}
        </View>
      ) : null}
    </View>
  );
  return (
    <View role="listitem">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1] }}>
      {onOpen ? (
        <Press
          role="button"
          onPress={onOpen}
          ring="inner"
          style={({ hovered }) => ({
            flex: 1,
            minWidth: 0,
            minHeight: 56,
            flexDirection: 'row',
            alignItems: 'center',
            gap: space[3],
            paddingHorizontal: space[3],
            paddingVertical: space[2],
            borderRadius: radius.s,
            backgroundColor: hovered ? t.c.surface : 'transparent',
          })}
        >
          {body}
          {item.owners.length > 0 ? <AvatarStack people={item.owners.map((name) => ({ name }))} size={24} max={2} /> : null}
        </Press>
      ) : (
        <View style={{ flex: 1, minWidth: 0, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[3], paddingVertical: space[2] }}>
          {body}
          {item.owners.length > 0 ? <AvatarStack people={item.owners.map((name) => ({ name }))} size={24} max={2} /> : null}
        </View>
      )}
      {moves.length > 0 ? (
        <>
          <IconButton ref={anchor} icon={DotsThreeIcon} label={menuLabel} aria-haspopup="menu" onPress={() => setMenu(true)} />
          <Popover open={menu} onClose={() => setMenu(false)} anchor={anchor} label={menuLabel} width={240}>
            <View role="menu" aria-label={menuLabel}>
              {moves.map((m) => (
                <MenuItem
                  key={m}
                  label={w.backlog.moves[m]}
                  onPress={() => {
                    setMenu(false);
                    onMove(m);
                  }}
                />
              ))}
            </View>
          </Popover>
        </>
      ) : null}
      </View>
      {action ? <View style={{ alignItems: 'flex-end', paddingHorizontal: space[3], paddingBottom: space[2] }}>{action}</View> : null}
    </View>
  );
}
