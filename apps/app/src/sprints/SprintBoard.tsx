/**
 * Run → Sprint → Board (docs/delivery-and-agile.md section 9): the running sprint's items by column.
 * Each column's header carries its name, its count and its limit in words: "2 of 3", "At its limit:
 * 3 of 3", or "Over its limit: 4 of 3" with the amber inner edge. A limit is soft (decision E51):
 * moving an item into a full column asks once, "In review already holds 3, its limit. Move it
 * anyway?", and nothing is refused. Each card's "⋯" holds "Move to {column}" for every other column,
 * so nothing needs dragging; on a pointer, with every column in view, a card's grip drags it to another
 * column, which asks the same question. A team member moves their own items, the team lead and the
 * managers any. A phone shows one column at a time from a switch that carries each count and limit,
 * "In review 3/3". The team lead and the managers add, rename and remove columns and set their limits
 * in Board settings; a column holding items is removed once they have a column of their kind to go to.
 */
import { useRef, useState } from 'react';
import { View, type GestureResponderHandlers } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { BOARD_LIMITS, columnsProblems, columnsToMoveTo, moveAsks, openingColumn, type ColumnCategory } from '@almodeer/domain';
import { boardSentenceText, columnLimitText, interpolate, isolate, moveQuestion, pluralise } from '@almodeer/i18n';
import { radius, shadow, space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { AvatarStack, Button, ConfirmDialog, EmptyState, IconButton, MenuItem, Popover, Press, RadioGroup, Segmented, Sheet, Status, Text, TextField, useToast, type PressRef } from '../ui';
import { Icon } from '../ui/Icon';
import { ArrowsClockwiseIcon, DotsSixVerticalIcon, DotsThreeIcon, PlusIcon } from '../ui/icons';
import { web } from '../ui/web';
import { sprintsErrorText, useRefreshSprints, type AnyBoard, type BoardColumnView } from './data';
import { useDrag } from './drag';
import { landingColumn, type Box } from './dragPlaces';
import { cardFlags, columnLabel, estimateLabel, switchLabel } from './words';

type Card = BoardColumnView['items'][number];

const COLUMN_WIDTH = 200;

export function SprintBoard({ page, onOpen }: { page: AnyBoard; onOpen: (id: string) => void }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const { project } = useSession();
  const [width, setWidth] = useState(0);
  const counts = new Map(page.columns.map((c) => [c.id, c.count]));
  const opening = openingColumn(
    page.columns.map((c) => ({ id: c.id, name: columnLabel(t.locale, c), category: c.category, limit: c.limit })),
    counts,
  );
  const [shown, setShown] = useState<string>(opening?.id ?? page.columns[0]?.id ?? '');
  const [asking, setAsking] = useState<{ card: Card; to: BoardColumnView } | null>(null);
  const [settings, setSettings] = useState(false);
  const [doneOpen, setDoneOpen] = useState(false);
  const move = useMutation({
    mutationFn: (m: { card: Card; to: BoardColumnView }) => client.sprints.moveItem.mutate({ projectId: project!.id, taskId: m.card.id, version: m.card.version, columnId: m.to.id }),
    onSuccess: async (_, m) => {
      setAsking(null);
      await refresh();
      toast.success(interpolate(t.m.sprints.board.moved, { column: columnLabel(t.locale, m.to) }));
    },
    onError: (e) => toast.error(sprintsErrorText(t, e)),
  });
  const ask = (card: Card, to: BoardColumnView) => (moveAsks({ limit: to.limit }, to.count) ? setAsking({ card, to }) : move.mutate({ card, to }));
  // A card dragged on a pointer lands in the column under it, from where it started: the middle of its own column.
  const boxes = useRef(new Map<string, Box>());
  const fromOf = (id: string) => page.columns.find((c) => c.items.some((i) => i.id === id)) ?? null;
  const landing = (id: string, dx: number) => {
    const from = fromOf(id);
    const box = from ? boxes.current.get(from.id) : undefined;
    const to = from && box ? landingColumn(page.columns, boxes.current, box.x + box.width / 2 + dx) : null;
    return from && to && to.id !== from.id ? { from, to } : null;
  };
  const { drag, handlers } = useDrag((id, d) => {
    const land = landing(id, d.dx);
    const card = land?.from.items.find((i) => i.id === id);
    if (land && card) ask(card, land.to);
  });
  const target = drag ? (landing(drag.key, drag.dx)?.to.id ?? null) : null;
  // Continuous flow's board belongs to no sprint (section 14.1).
  if (!page.sprint && !page.flow) return <EmptyState icon={ArrowsClockwiseIcon} title={t.m.sprints.board.title} body={t.m.sprints.board.noSprint} />;
  // Every column side by side where they fit at 200 each; otherwise, as on a phone, one at a time from the switch.
  const fits = t.layout !== 'phone' && width > 0 && width >= page.columns.length * COLUMN_WIDTH + (page.columns.length - 1) * space[3];
  const columns = fits ? page.columns : page.columns.filter((c) => c.id === shown);
  // Cards are dragged only where every column is in view, and only on a pointer.
  const grips = fits && !t.touch;
  // The board's answer first (docs/design-system.md section 14.1): how much is done, a column over its limit, what is stuck.
  const items = page.columns.flatMap((c) => c.items);
  const over = page.columns.find((c) => c.limit !== null && c.count > c.limit) ?? null;
  // In continuous flow, Run → Flow's own answer comes first; the board adds a column over its limit and what is stuck.
  const sentence = boardSentenceText(
    t.locale,
    {
      total: items.length,
      done: page.columns.filter((c) => c.category === 'done').reduce((n, c) => n + c.count, 0),
      stuck: items.filter((i) => i.stuck && i.status !== 'done').length,
      over: over ? { column: columnLabel(t.locale, over), count: over.count, limit: over.limit! } : null,
    },
    !!page.flow,
  );
  return (
    <View style={{ gap: space[3] }} onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}>
      {sentence ? (
        <Text variant={page.flow ? 'headline' : 'title2'} level={page.flow ? 3 : 2} testID="board-sentence">
          {sentence}
        </Text>
      ) : null}
      {page.can.columns ? (
        <View style={{ alignItems: 'flex-end' }}>
          <Button label={t.m.agile.board.settings} variant="quiet" size="small" onPress={() => setSettings(true)} />
        </View>
      ) : null}
      {fits ? null : (
        <Segmented label={t.m.sprints.board.switchLabel} value={shown} segments={page.columns.map((c) => ({ value: c.id, label: switchLabel(t.locale, t.m, c) }))} onChange={setShown} />
      )}
      <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>
        {columns.map((c) => (
          <Column
            key={c.id}
            page={page}
            column={c}
            onMove={ask}
            onOpen={onOpen}
            onDone={() => setDoneOpen(true)}
            onSettings={page.can.columns ? () => setSettings(true) : undefined}
            grip={grips ? (card) => ({ handlers: handlers(card.id), dragged: drag?.key === card.id ? { dx: drag.dx, dy: drag.dy } : null }) : undefined}
            target={target === c.id}
            raised={!!drag && c.items.some((i) => i.id === drag.key)}
            onLayout={(box) => boxes.current.set(c.id, box)}
          />
        ))}
      </View>
      <ConfirmDialog
        open={!!asking}
        title={asking ? moveQuestion(t.locale, columnLabel(t.locale, asking.to), asking.to.limit!) : ''}
        confirmLabel={t.m.agile.board.moveIt}
        busy={move.isPending}
        onConfirm={() => asking && move.mutate(asking)}
        onCancel={() => setAsking(null)}
      />
      {page.can.columns ? <BoardSettingsSheet open={settings} onClose={() => setSettings(false)} page={page} /> : null}
      <Sheet open={doneOpen} onClose={() => setDoneOpen(false)} title={t.m.agile.settings.definitionOfDone} width={480}>
        <View role="list" style={{ gap: space[2] }}>
          {page.definitionOfDone.map((l, i) => (
            <Text key={i} role="listitem" variant="body">{`• ${l}`}</Text>
          ))}
        </View>
      </Sheet>
    </View>
  );
}

type Grip = { handlers: GestureResponderHandlers; dragged: { dx: number; dy: number } | null };

function Column({
  page,
  column,
  onMove,
  onOpen,
  onDone,
  onSettings,
  grip,
  target,
  raised,
  onLayout,
}: {
  page: AnyBoard;
  column: BoardColumnView;
  onMove: (card: Card, to: BoardColumnView) => void;
  onOpen: (id: string) => void;
  onDone: () => void;
  /** Opens Board settings, for those who set the columns' limits. */
  onSettings?: () => void;
  /** On a pointer, each movable card's grip. */
  grip?: (card: Card) => Grip;
  /** A card is dragged over this column. */
  target: boolean;
  /** The card dragged is from this column, which is drawn over the others while it moves. */
  raised: boolean;
  onLayout: (box: Box) => void;
}) {
  const t = useTheme();
  const name = columnLabel(t.locale, column);
  const limit = columnLimitText(t.locale, column.count, column.limit);
  const over = column.state === 'over';
  return (
    <View
      role="region"
      aria-label={name}
      onLayout={(e) => onLayout(e.nativeEvent.layout)}
      style={{
        flex: 1,
        minWidth: 0,
        gap: space[2],
        padding: space[2],
        borderRadius: radius.l,
        backgroundColor: t.c.fill,
        // Over its limit: the amber inner edge, the colour of work held up, with the words in the header. A card dragged over it: the link's edge.
        borderWidth: 2,
        borderColor: target ? t.c.link : over ? t.c.amber : 'transparent',
        zIndex: raised ? 1 : 0,
      }}
    >
      <View style={{ gap: 2, paddingHorizontal: space[2], paddingVertical: space[1] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <Text variant="headline" level={2} style={{ flex: 1 }} autoDirection>
            {name}
          </Text>
          <Text variant="footnote" tone="muted" tabular>
            {column.count}
          </Text>
        </View>
        {limit ? (
          over ? (
            <Status tone="amber" label={limit} />
          ) : (
            <Text variant="footnote" tone="muted" tabular>
              {limit}
            </Text>
          )
        ) : page.flow && column.category !== 'done' ? (
          // Continuous flow limits the work in each column: one without a limit says so, and leads to where one is set.
          onSettings ? (
            <View style={{ alignItems: 'flex-start' }}>
              <Button label={t.m.flow.board.noLimitSet} variant="quiet" size="small" onPress={onSettings} />
            </View>
          ) : (
            <Text variant="footnote" tone="muted">
              {t.m.flow.board.noLimit}
            </Text>
          )
        ) : null}
        {column.category === 'done' && page.definitionOfDone.length > 0 ? (
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={t.m.sprints.board.doneHeader} variant="quiet" size="small" onPress={onDone} />
          </View>
        ) : null}
      </View>
      {column.items.length === 0 ? (
        <Text variant="footnote" tone="muted" style={{ padding: space[3], textAlign: 'center' }}>
          {t.m.sprints.board.empty}
        </Text>
      ) : (
        <View role="list" aria-label={name} style={{ gap: space[2] }}>
          {column.items.map((card) => (
            <BoardCard key={card.id} page={page} card={card} from={column} onMove={onMove} onOpen={onOpen} grip={grip && card.movable ? grip(card) : undefined} />
          ))}
        </View>
      )}
    </View>
  );
}

function BoardCard({
  page,
  card,
  from,
  onMove,
  onOpen,
  grip,
}: {
  page: AnyBoard;
  card: Card;
  from: BoardColumnView;
  onMove: (card: Card, to: BoardColumnView) => void;
  onOpen: (id: string) => void;
  grip?: Grip;
}) {
  const t = useTheme();
  const [menu, setMenu] = useState(false);
  const anchor = useRef<PressRef>(null);
  const menuLabel = interpolate(t.m.sprints.board.menu, { name: t.locale === 'ar' ? isolate(card.name) : card.name });
  const flags = cardFlags(t.locale, t.m, card);
  const targets = page.columns.filter((c) => c.id !== from.id);
  const corner = t.touch ? 44 : 32;
  // A drag's distance and the columns' boxes are both on the screen's own axis, so the card follows the pointer in either direction of reading.
  const moved = grip?.dragged ?? null;
  return (
    <View
      role="listitem"
      style={[
        { borderRadius: radius.m, borderWidth: 1, borderColor: t.c.cardEdge, backgroundColor: t.c.card },
        moved ? { transform: [{ translateX: moved.dx }, { translateY: moved.dy }], zIndex: 1, boxShadow: shadow(2, t.appearance) } : null,
      ]}
    >
      {grip ? (
        <View
          aria-hidden
          testID="drag-grip"
          {...grip.handlers}
          style={[{ position: 'absolute', top: 0, bottom: 0, start: 0, width: space[4], alignItems: 'center', justifyContent: 'center', zIndex: 1 }, web({ cursor: moved ? 'grabbing' : 'grab', touchAction: 'none' })]}
        >
          <Icon icon={DotsSixVerticalIcon} size={14} color={t.c.inkMuted} />
        </View>
      ) : null}
      <Press
        role="button"
        onPress={() => onOpen(card.id)}
        ring="inner"
        style={({ hovered }) => ({
          minHeight: 44,
          gap: space[2],
          paddingVertical: space[3],
          paddingStart: grip ? space[5] : space[3],
          paddingEnd: card.movable ? corner + space[2] : space[3],
          borderRadius: radius.m,
          backgroundColor: hovered ? t.c.glassHover : 'transparent',
        })}
      >
        <Text variant="body" weight="600" numberOfLines={2} autoDirection>
          {card.name}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: space[2], rowGap: space[1] }}>
          <Text variant="footnote" tone="muted">
            {`${t.m.agile.kinds[card.kind]} · ${estimateLabel(t.locale, t.m, card.estimate)}`}
          </Text>
          {card.owners.length > 0 ? <AvatarStack people={card.owners.map((name) => ({ name }))} size={24} max={2} /> : null}
        </View>
        {flags.length > 0 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            {flags.map((f) => (
              <Status key={f.key} tone={f.tone} label={f.label} />
            ))}
          </View>
        ) : null}
      </Press>
      {card.movable ? (
        <View style={{ position: 'absolute', top: t.touch ? 0 : space[1], end: t.touch ? 0 : space[1] }}>
          <IconButton ref={anchor} icon={DotsThreeIcon} label={menuLabel} aria-haspopup="menu" onPress={() => setMenu(true)} />
          <Popover open={menu} onClose={() => setMenu(false)} anchor={anchor} label={menuLabel} width={260}>
            <View role="menu" aria-label={menuLabel}>
              {targets.map((c) => (
                <MenuItem
                  key={c.id}
                  label={interpolate(t.m.agile.board.moveTo, { column: columnLabel(t.locale, c) })}
                  onPress={() => {
                    setMenu(false);
                    onMove(card, c);
                  }}
                />
              ))}
            </View>
          </Popover>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Board settings (section 9.1), for the team lead and the managers: each column's name and its limit;
 * adding a column after another, with the kind of items it holds; and removing a column, whose items,
 * if it holds any, move first to a column of their kind chosen here. The board keeps its shape: 2 to 8
 * columns, the first for work not started, the last for work done, and one in progress, so a column
 * whose removal would break it offers no Remove.
 */
function BoardSettingsSheet({ open, onClose, page }: { open: boolean; onClose: () => void; page: AnyBoard }) {
  const t = useTheme();
  const w = t.m.sprints.board.settings;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const { project } = useSession();
  const [names, setNames] = useState(() => new Map(page.columns.map((c) => [c.id, c.name ?? ''])));
  const [limits, setLimits] = useState(() => new Map(page.columns.map((c) => [c.id, c.limit === null ? '' : String(c.limit)])));
  const [removing, setRemoving] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const nameOf = (c: BoardColumnView) => names.get(c.id) ?? c.name ?? '';
  const limitText = (c: BoardColumnView) => limits.get(c.id) ?? (c.limit === null ? '' : String(c.limit));
  const limitOf = (c: BoardColumnView): number | null | undefined => {
    const text = limitText(c).trim();
    if (text === '') return null;
    const n = Number(text);
    return Number.isInteger(n) && n >= 1 && n <= 99 ? n : undefined;
  };
  const valid = page.columns.every((c) => limitOf(c) !== undefined);
  const shape = (cols: readonly { id: string; category: ColumnCategory }[]) => columnsProblems(cols.map((c) => ({ id: c.id, name: 'x', category: c.category, limit: null }))).length === 0;
  const save = useMutation({
    mutationFn: async () => {
      for (const c of page.columns) {
        const name = nameOf(c).trim() || null;
        const limit = limitOf(c)!;
        if (name === c.name && limit === c.limit) continue;
        await client.sprints.setColumn.mutate({ projectId: project!.id, columnId: c.id, version: c.version, name, limit });
      }
    },
    onSuccess: async () => {
      await refresh();
      toast.success(w.saved);
      onClose();
    },
    onError: (e) => toast.error(sprintsErrorText(t, e)),
  });
  return (
    <Sheet open={open} onClose={onClose} title={t.m.agile.board.settings} description={`${w.help} ${w.shape}`} width={560} footer={<Button label={w.save} variant="primary" disabled={!valid} loading={save.isPending} onPress={() => save.mutate()} />}>
      <View style={{ gap: space[5] }}>
        {page.columns.map((c) => {
          const usual = c.preset ? columnLabel(t.locale, { name: null, preset: c.preset }) : null;
          const label = columnLabel(t.locale, c);
          const removable = shape(page.columns.filter((x) => x.id !== c.id));
          return (
            <View key={c.id} style={{ gap: space[2] }}>
              <TextField
                label={`${w.name}: ${label}`}
                help={usual ? interpolate(w.usualName, { name: usual }) : undefined}
                value={nameOf(c)}
                placeholder={usual ?? undefined}
                onChangeText={(v) => setNames(new Map(names).set(c.id, v))}
                maxLength={40}
              />
              <TextField
                label={`${w.limit}: ${label}`}
                help={w.limitRange}
                value={limitText(c)}
                onChangeText={(v) => setLimits(new Map(limits).set(c.id, v))}
                keyboardType="number-pad"
                error={limitOf(c) === undefined ? w.limitRange : null}
              />
              {removable && removing !== c.id ? (
                <View style={{ alignItems: 'flex-start' }}>
                  <Button label={interpolate(w.remove, { column: label })} variant="quiet" size="small" onPress={() => setRemoving(c.id)} />
                </View>
              ) : null}
              {removing === c.id ? <RemoveColumn page={page} column={c} onDone={() => setRemoving(null)} /> : null}
            </View>
          );
        })}
        {page.columns.length < BOARD_LIMITS.maxColumns ? (
          adding ? (
            <AddColumn page={page} onDone={() => setAdding(false)} />
          ) : (
            <View style={{ alignItems: 'flex-start' }}>
              <Button label={w.add} icon={PlusIcon} variant="quiet" onPress={() => setAdding(true)} />
            </View>
          )
        ) : null}
      </View>
    </Sheet>
  );
}

/** A new column: its name, the kind of items it holds, and the column it follows; never after the last, which holds the work done. */
function AddColumn({ page, onDone }: { page: AnyBoard; onDone: () => void }) {
  const t = useTheme();
  const w = t.m.sprints.board.settings;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const { project } = useSession();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<ColumnCategory>('in_progress');
  const places = page.columns.slice(0, -1);
  const [after, setAfter] = useState<string>(places.find((c) => c.category === 'in_progress')?.id ?? places[0]?.id ?? '');
  const add = useMutation({
    mutationFn: () => client.sprints.addColumn.mutate({ projectId: project!.id, after, name: name.trim(), category: kind, limit: null }),
    onSuccess: async () => {
      await refresh();
      toast.success(interpolate(w.added, { column: t.locale === 'ar' ? isolate(name.trim()) : name.trim() }));
      onDone();
    },
    onError: (e) => toast.error(sprintsErrorText(t, e)),
  });
  return (
    <View role="group" aria-label={w.addTitle} style={{ gap: space[3], padding: space[3], borderRadius: radius.m, borderWidth: 1, borderColor: t.c.line }}>
      <Text variant="headline" level={3}>
        {w.addTitle}
      </Text>
      <TextField label={w.newName} value={name} onChangeText={setName} maxLength={40} autoFocus />
      <RadioGroup<ColumnCategory> label={w.holds} value={kind} onChange={setKind} options={(['not_started', 'in_progress', 'done'] as const).map((k) => ({ value: k, label: w.kinds[k] }))} />
      <RadioGroup<string> label={w.after} value={after} onChange={setAfter} options={places.map((c) => ({ value: c.id, label: columnLabel(t.locale, c) }))} />
      <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap' }}>
        <Button label={w.add} variant="secondary" disabled={!name.trim() || !after} loading={add.isPending} onPress={() => add.mutate()} />
        <Button label={t.m.common.cancel} variant="quiet" onPress={onDone} />
      </View>
    </View>
  );
}

/** Removing a column: said in words first, and its items, if it holds any, moved to a column of their kind chosen here. */
function RemoveColumn({ page, column, onDone }: { page: AnyBoard; column: BoardColumnView; onDone: () => void }) {
  const t = useTheme();
  const w = t.m.sprints.board.settings;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const { project } = useSession();
  const label = columnLabel(t.locale, column);
  const homes = columnsToMoveTo(page.columns.map((c) => ({ id: c.id, name: columnLabel(t.locale, c), category: c.category, limit: c.limit })), column.id);
  const [to, setTo] = useState<string | null>(homes[0]?.id ?? null);
  const holds = column.holds > 0;
  const remove = useMutation({
    mutationFn: () => client.sprints.removeColumn.mutate({ projectId: project!.id, columnId: column.id, moveTo: holds ? to : null }),
    onSuccess: async () => {
      await refresh();
      toast.success(interpolate(w.removed, { column: label }));
      onDone();
    },
    onError: (e) => toast.error(sprintsErrorText(t, e)),
  });
  return (
    <View role="group" aria-label={interpolate(w.removeTitle, { column: label })} style={{ gap: space[3], padding: space[3], borderRadius: radius.m, borderWidth: 1, borderColor: t.c.line }}>
      <Text variant="body">
        {holds ? (homes.length > 0 ? pluralise(t.locale, w.removeHolds, column.holds, { column: label }) : interpolate(w.noneToTake, { column: label })) : interpolate(w.removeEmpty, { column: label })}
      </Text>
      {holds && homes.length > 0 ? <RadioGroup<string> label={w.moveItemsTo} value={to} onChange={setTo} options={homes.map((c) => ({ value: c.id, label: c.name }))} /> : null}
      <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap' }}>
        {!holds || homes.length > 0 ? (
          <Button label={w.removeConfirm} variant="destructive" disabled={holds && !to} loading={remove.isPending} onPress={() => remove.mutate()} />
        ) : null}
        <Button label={t.m.common.cancel} variant="quiet" onPress={onDone} />
      </View>
    </View>
  );
}
