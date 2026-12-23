/**
 * A backlog item as a row (docs/delivery-and-agile.md section 6.2): its kind in words, its name, its
 * epic, the team's estimate, its release, its owners and, when shared with a party, "Shared with
 * {party}"; then what its card says ("Stuck", "Returned", "Accepted"…), each in words. Pressing the row
 * opens the item. For those who order the backlog, its "⋯" menu holds Move up, Move down, Move to the
 * top and Move to the bottom, so nothing needs dragging (WCAG 2.5.7); with the keyboard, Alt with the
 * up or down arrow moves the focused row; and on a pointer its grip drags it to another place.
 */
import { useRef, useState, type ReactNode } from 'react';
import { View, type GestureResponderHandlers } from 'react-native';
import type { BacklogMove } from '@almodeer/domain';
import { interpolate, isolate } from '@almodeer/i18n';
import { radius, shadow, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { web } from '../ui/web';
import { AvatarStack, IconButton, MenuItem, Popover, Press, Status, Text, type PressRef } from '../ui';
import { Icon } from '../ui/Icon';
import { DotsSixVerticalIcon, DotsThreeIcon } from '../ui/icons';
import { useDrag } from './drag';
import { landingIndex, type Box } from './dragPlaces';
import { cardFlags, estimateLabel, movesAt, releaseLabel } from './words';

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
  /** The Jira key it came in under, for those who read the plan. */
  jiraKey?: string | null;
}

export function ItemRow({
  item,
  showEstimate = true,
  moves,
  onMove,
  onOpen,
  action,
  grip,
  landing,
  onLayout,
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
  /** On a pointer, the grip that drags the row to another place, and how far it is dragged now. */
  grip?: { handlers: GestureResponderHandlers; dy: number | null };
  /** While another row is dragged here: the side of this row it would land on, marked by a line. */
  landing?: 'before' | 'after' | null;
  onLayout?: (box: { x: number; y: number; width: number; height: number }) => void;
}) {
  const t = useTheme();
  const w = t.m.agile;
  const [menu, setMenu] = useState(false);
  const anchor = useRef<PressRef>(null);
  // Names typed in another language keep their own direction inside an Arabic line.
  const own = (text: string) => (t.locale === 'ar' ? isolate(text) : text);
  const details = [
    // An item brought in from Jira says so, with its key (section 16).
    item.jiraKey ? interpolate(t.m.jira.fromKey, { key: own(item.jiraKey) }) : null,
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
  // Alt with the up or down arrow moves the focused row, as its menu's Move up and Move down do.
  const keys = (e: { nativeEvent: { key: string; altKey?: boolean }; preventDefault?: () => void }) => {
    if (!e.nativeEvent.altKey) return;
    const move = e.nativeEvent.key === 'ArrowUp' ? 'up' : e.nativeEvent.key === 'ArrowDown' ? 'down' : null;
    if (!move || !moves.includes(move)) return;
    e.preventDefault?.();
    onMove(move);
  };
  const dragged = grip?.dy !== null && grip?.dy !== undefined;
  return (
    <View
      role="listitem"
      onLayout={onLayout ? (e) => onLayout(e.nativeEvent.layout) : undefined}
      style={[
        dragged ? { transform: [{ translateY: grip!.dy! }], zIndex: 1, backgroundColor: t.c.card, borderRadius: radius.s, boxShadow: shadow(2, t.appearance) } : null,
        landing ? { [landing === 'before' ? 'borderTopWidth' : 'borderBottomWidth']: 2, [landing === 'before' ? 'borderTopColor' : 'borderBottomColor']: t.c.link } : null,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1] }}>
      {grip && !t.touch ? (
        <View aria-hidden testID="drag-grip" {...grip.handlers} style={[{ alignSelf: 'stretch', justifyContent: 'center', paddingHorizontal: space[1] }, web({ cursor: dragged ? 'grabbing' : 'grab', touchAction: 'none' })]}>
          <Icon icon={DotsSixVerticalIcon} size={16} color={t.c.inkMuted} />
        </View>
      ) : null}
      {onOpen ? (
        <Press
          role="button"
          onPress={onOpen}
          {...({ onKeyDown: moves.length > 0 ? keys : undefined } as object)}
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

/**
 * A group of the backlog's rows in their order (section 6.2). For those who order it, each row's menu
 * moves it, Alt with the up or down arrow moves the focused row, and on a pointer a row's grip drags it
 * to another place in the group, which lands as one change, as the menu's moves do.
 */
export function OrderedRows<T extends RowItem & { id: string }>({
  items,
  label,
  order,
  showEstimate,
  onMove,
  onPlace,
  onOpen,
}: {
  items: readonly T[];
  label: string;
  /** Whether the reader orders this group. */
  order: boolean;
  showEstimate?: boolean;
  onMove: (item: T, move: BacklogMove) => void;
  onPlace: (item: T, to: number) => void;
  onOpen?: (item: T) => void;
}) {
  const boxes = useRef<(Box | undefined)[]>([]);
  const { drag, handlers } = useDrag((key, d) => {
    const from = items.findIndex((i) => i.id === key);
    const to = landingIndex(boxes.current, from, d.dy);
    if (from >= 0 && to !== from) onPlace(items[from]!, to);
  });
  const from = drag ? items.findIndex((i) => i.id === drag.key) : -1;
  const to = drag && from >= 0 ? landingIndex(boxes.current, from, drag.dy) : -1;
  return (
    <View role="list" aria-label={label}>
      {items.map((item, i) => (
        <ItemRow
          key={item.id}
          item={item}
          showEstimate={showEstimate}
          moves={order ? movesAt(i, items.length) : []}
          onMove={(m) => onMove(item, m)}
          onOpen={onOpen ? () => onOpen(item) : undefined}
          grip={order && items.length > 1 ? { handlers: handlers(item.id), dy: drag?.key === item.id ? drag.dy : null } : undefined}
          landing={i === to && to !== from ? (to > from ? 'after' : 'before') : null}
          onLayout={(box) => {
            boxes.current[i] = box;
          }}
        />
      ))}
    </View>
  );
}
