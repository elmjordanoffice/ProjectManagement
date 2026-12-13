/**
 * Run → Sprint → Board (docs/delivery-and-agile.md section 9): the running sprint's items by column.
 * Each column's header carries its name, its count and its limit in words: "2 of 3", "At its limit:
 * 3 of 3", or "Over its limit: 4 of 3" with the amber inner edge. A limit is soft (decision E51):
 * moving an item into a full column asks once, "In review already holds 3, its limit. Move it
 * anyway?", and nothing is refused. Each card's "⋯" holds "Move to {column}" for every other column,
 * so nothing needs dragging; a team member moves their own items, the team lead and the managers any.
 * A phone shows one column at a time from a switch that carries each count and limit, "In review 3/3".
 */
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { moveAsks, openingColumn } from '@almodeer/domain';
import { columnLimitText, interpolate, isolate, moveQuestion } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { AvatarStack, Button, ConfirmDialog, EmptyState, IconButton, MenuItem, Popover, Press, Segmented, Sheet, Status, Text, TextField, useToast, type PressRef } from '../ui';
import { ArrowsClockwiseIcon, DotsThreeIcon } from '../ui/icons';
import { sprintsErrorText, useRefreshSprints, type BoardColumnView, type BoardPage } from './data';
import { cardFlags, columnLabel, estimateLabel, switchLabel } from './words';

type Card = BoardColumnView['items'][number];

const COLUMN_WIDTH = 200;

export function SprintBoard({ page, onOpen }: { page: BoardPage; onOpen: (id: string) => void }) {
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
  if (!page.sprint) return <EmptyState icon={ArrowsClockwiseIcon} title={t.m.sprints.board.title} body={t.m.sprints.board.noSprint} />;
  // Every column side by side where they fit at 200 each; otherwise, as on a phone, one at a time from the switch.
  const fits = t.layout !== 'phone' && width > 0 && width >= page.columns.length * COLUMN_WIDTH + (page.columns.length - 1) * space[3];
  const columns = fits ? page.columns : page.columns.filter((c) => c.id === shown);
  return (
    <View style={{ gap: space[3] }} onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}>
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
          <Column key={c.id} page={page} column={c} onMove={ask} onOpen={onOpen} onDone={() => setDoneOpen(true)} />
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

function Column({
  page,
  column,
  onMove,
  onOpen,
  onDone,
}: {
  page: BoardPage;
  column: BoardColumnView;
  onMove: (card: Card, to: BoardColumnView) => void;
  onOpen: (id: string) => void;
  onDone: () => void;
}) {
  const t = useTheme();
  const name = columnLabel(t.locale, column);
  const limit = columnLimitText(t.locale, column.count, column.limit);
  const over = column.state === 'over';
  return (
    <View
      role="region"
      aria-label={name}
      style={{
        flex: 1,
        minWidth: 0,
        gap: space[2],
        padding: space[2],
        borderRadius: radius.l,
        backgroundColor: t.c.fill,
        // Over its limit: the amber inner edge, the colour of work held up, with the words in the header.
        borderWidth: 2,
        borderColor: over ? t.c.amber : 'transparent',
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
            <BoardCard key={card.id} page={page} card={card} from={column} onMove={onMove} onOpen={onOpen} />
          ))}
        </View>
      )}
    </View>
  );
}

function BoardCard({ page, card, from, onMove, onOpen }: { page: BoardPage; card: Card; from: BoardColumnView; onMove: (card: Card, to: BoardColumnView) => void; onOpen: (id: string) => void }) {
  const t = useTheme();
  const [menu, setMenu] = useState(false);
  const anchor = useRef<PressRef>(null);
  const menuLabel = interpolate(t.m.sprints.board.menu, { name: t.locale === 'ar' ? isolate(card.name) : card.name });
  const flags = cardFlags(t.locale, t.m, card);
  const targets = page.columns.filter((c) => c.id !== from.id);
  const corner = t.touch ? 44 : 32;
  return (
    <View role="listitem" style={{ borderRadius: radius.m, borderWidth: 1, borderColor: t.c.cardEdge, backgroundColor: t.c.card }}>
      <Press
        role="button"
        onPress={() => onOpen(card.id)}
        ring="inner"
        style={({ hovered }) => ({
          minHeight: 44,
          gap: space[2],
          paddingVertical: space[3],
          paddingStart: space[3],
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

/** Board settings (section 9.1): each column's name and its limit, for the team lead and the managers. */
function BoardSettingsSheet({ open, onClose, page }: { open: boolean; onClose: () => void; page: BoardPage }) {
  const t = useTheme();
  const w = t.m.sprints.board.settings;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const { project } = useSession();
  const [names, setNames] = useState(() => new Map(page.columns.map((c) => [c.id, c.name ?? ''])));
  const [limits, setLimits] = useState(() => new Map(page.columns.map((c) => [c.id, c.limit === null ? '' : String(c.limit)])));
  const limitOf = (id: string): number | null | undefined => {
    const text = (limits.get(id) ?? '').trim();
    if (text === '') return null;
    const n = Number(text);
    return Number.isInteger(n) && n >= 1 && n <= 99 ? n : undefined;
  };
  const valid = page.columns.every((c) => limitOf(c.id) !== undefined);
  const save = useMutation({
    mutationFn: async () => {
      for (const c of page.columns) {
        const name = (names.get(c.id) ?? '').trim() || null;
        const limit = limitOf(c.id)!;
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
    <Sheet open={open} onClose={onClose} title={t.m.agile.board.settings} description={w.help} width={560} footer={<Button label={w.save} variant="primary" disabled={!valid} loading={save.isPending} onPress={() => save.mutate()} />}>
      <View style={{ gap: space[5] }}>
        {page.columns.map((c) => {
          const usual = c.preset ? columnLabel(t.locale, { name: null, preset: c.preset }) : null;
          return (
            <View key={c.id} style={{ gap: space[2] }}>
              <TextField
                label={`${w.name}: ${columnLabel(t.locale, c)}`}
                help={usual ? interpolate(w.usualName, { name: usual }) : undefined}
                value={names.get(c.id) ?? ''}
                placeholder={usual ?? undefined}
                onChangeText={(v) => setNames(new Map(names).set(c.id, v))}
                maxLength={40}
              />
              <TextField
                label={`${w.limit}: ${columnLabel(t.locale, c)}`}
                help={w.limitRange}
                value={limits.get(c.id) ?? ''}
                onChangeText={(v) => setLimits(new Map(limits).set(c.id, v))}
                keyboardType="number-pad"
                error={limitOf(c.id) === undefined ? w.limitRange : null}
              />
            </View>
          );
        })}
      </View>
    </Sheet>
  );
}
