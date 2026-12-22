/**
 * Organisation → Projects → Archived (docs/knowledge-and-archive.md sections 3.2, 10.5 and 10.6):
 * "Which archived projects need a decision?" The sentence first, then a track per project from the day
 * it was archived to the end of the keeping period, today marked, with its dates in words, and its
 * benefits counted by state, which go on being measured after archiving (Phase 5's join;
 * docs/closure-and-portfolio.md section 6.6). Owners and
 * admins restore one by naming its project manager; only an owner asks for one to be deleted for good,
 * with quiet red words that open a confirmation where they type its code, and any owner cancels the
 * request in its 30 days. The tombstones of deleted projects
 * close the list, for owners and admins.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { archivePhrase, archivedProjectsSentence, formatDate, interpolate, keepingLine, pluralise, portfolioBenefitsLine } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useTRPC } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, EmptyState, ErrorState, Icon, PageSkeleton, Press, RadioGroup, Sheet, Text, TextField, useToast } from '../ui';
import { ArchiveIcon, ArrowCounterClockwiseIcon, TrashIcon } from '../ui/icons';
import { useArchiveRefresh } from './data';

type Archived = AppRouterOutputs['retention']['archived'];
type Row = Archived['projects'][number];

const days = (from: string, to: string) => (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;

/**
 * From the day it was archived to the end of its keeping period, today marked, with both ends written
 * under it. A project kept until deleted has no end to draw, so it has no track: its line says so.
 */
function Track({ row, today }: { row: Row & { keepUntil: string }; today: string }) {
  const t = useTheme();
  const w = t.m.archive.retention;
  const end = row.keepUntil;
  const span = Math.max(1, days(row.archivedOn, end > today ? end : today));
  const at = Math.min(1, Math.max(0, days(row.archivedOn, today) / span));
  const short = (d: string) => formatDate(t.locale, d, 'medium');
  // Today is written at the start when the project was archived today, and under its mark otherwise, where there is room.
  const todayAtStart = row.archivedOn === today;
  const todayLabelled = !todayAtStart && at > 0.2 && at < 0.8;
  return (
    <View style={{ gap: space[1] }}>
      {todayLabelled ? (
        <View aria-hidden style={{ height: 16 }}>
          <View style={{ position: 'absolute', start: `${Math.round(at * 100)}%`, transform: [{ translateX: t.isRTL ? '50%' : '-50%' }] }}>
            <Text variant="caption" weight="600">
              {w.today}
            </Text>
          </View>
        </View>
      ) : null}
      <View aria-hidden style={{ height: 24, justifyContent: 'center' }}>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: t.c.fill }}>
          <View style={{ width: `${Math.round(at * 100)}%`, height: 6, borderRadius: 3, backgroundColor: t.c.inkMuted }} />
        </View>
        <View style={{ position: 'absolute', start: `${Math.round(at * 100)}%`, width: 2, height: 20, marginStart: -1, backgroundColor: t.c.ink }} />
      </View>
      <View aria-hidden style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space[3] }}>
        <Text variant="caption" tone="muted">
          {interpolate(todayAtStart ? w.trackFromToday : w.trackFrom, { date: short(row.archivedOn) })}
        </Text>
        <Text variant="caption" tone="muted">
          {/* Past the keeping period the track runs on to today, so its end is today, and the period's end is said beneath. */}
          {end < today ? interpolate(w.trackToday, { date: short(today) }) : interpolate(w.trackTo, { date: short(end) })}
        </Text>
      </View>
      {end < today ? (
        <Text variant="footnote" tone="muted">
          {interpolate(w.keepUntil, { date: formatDate(t.locale, end, 'long') })}
        </Text>
      ) : null}
    </View>
  );
}

/** Deleting for good is quiet red text, never a filled button louder than Restore; it opens its confirmation. */
function DeleteButton({ label, onPress }: { label: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Press
      role="button"
      aria-label={label}
      onPress={onPress}
      style={({ hovered, pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[2],
        minHeight: t.touch ? 44 : 32,
        paddingHorizontal: space[3],
        borderRadius: radius.pill,
        backgroundColor: hovered || pressed ? t.c.glassHover : 'transparent',
      })}
    >
      <Icon icon={TrashIcon} size={16} color={t.c.redInk} />
      <Text variant="footnote" weight="600" tone="danger">
        {label}
      </Text>
    </Press>
  );
}

export function ArchivedProjects() {
  const t = useTheme();
  const trpc = useTRPC();
  const archived = useQuery(trpc.retention.archived.queryOptions());
  const [restoring, setRestoring] = useState<Row | null>(null);
  const [deleting, setDeleting] = useState<Row | null>(null);
  const toast = useToast();
  const refresh = useArchiveRefresh();
  const w = t.m.archive.retention;
  const cancel = useMutation(
    trpc.retention.cancelDeletion.mutationOptions({
      onSuccess: async () => {
        await Promise.all([archived.refetch(), refresh()]);
        toast.success(w.cancelled);
      },
    }),
  );
  if (archived.isPending) return <PageSkeleton rows={3} />;
  if (!archived.data) return <ErrorState onRetry={() => void archived.refetch()} detail={archived.error?.message} />;
  const a = archived.data;
  const past = a.projects.filter((p) => p.past).length;
  return (
    <View style={{ gap: space[4] }}>
      <Text variant="headline" weight="400" role="status">
        {archivedProjectsSentence(t.locale, { count: a.projects.length, past, years: a.years })}
      </Text>
      {a.projects.length === 0 ? (
        <EmptyState icon={ArchiveIcon} title={w.empty} body={keepingLine(t.locale, a.years)} />
      ) : (
        <View role="list" aria-label={w.archivedView} style={{ gap: space[3] }}>
          {a.projects.map((p) => (
            <View key={p.id} role="listitem">
              <Card padding={space[4]}>
                <View style={{ gap: space[2] }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
                    <Text variant="headline" level={2} autoDirection>
                      {`${p.name} (${p.code})`}
                    </Text>
                    {p.past ? (
                      <View style={{ paddingHorizontal: space[2], minHeight: 22, justifyContent: 'center', borderRadius: radius.xs, borderWidth: 1, borderColor: t.c.ink }}>
                        <Text variant="caption" weight="600">
                          {w.past}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text variant="footnote">{interpolate(w.archivedOn, { date: formatDate(t.locale, p.archivedOn, 'long'), name: p.archivedBy ?? '' })}</Text>
                  <Text variant="footnote" tone={p.benefits.length === 0 ? 'muted' : undefined} testID="archived-benefits">
                    {portfolioBenefitsLine(t.locale, p.benefits)}
                  </Text>
                  {p.keepUntil ? (
                    <View role="img" aria-label={`${w.trackLabel}: ${interpolate(w.keepUntil, { date: formatDate(t.locale, p.keepUntil, 'long') })}`}>
                      <Track row={{ ...p, keepUntil: p.keepUntil }} today={a.today} />
                    </View>
                  ) : (
                    <Text variant="footnote" tone="muted">
                      {w.keptUntilDeleted}
                    </Text>
                  )}
                  {p.deletion ? (
                    <Text variant="footnote" weight="600">
                      {interpolate(w.requested, { date: formatDate(t.locale, p.deletion.on, 'long'), after: formatDate(t.locale, p.deletion.after, 'long') })}
                    </Text>
                  ) : null}
                  <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap', alignItems: 'center' }}>
                    {a.canRestore && !p.deletion ? <Button label={w.restore} icon={ArrowCounterClockwiseIcon} size="small" onPress={() => setRestoring(p)} /> : null}
                    {a.canDelete && !p.deletion ? <DeleteButton label={w.delete} onPress={() => setDeleting(p)} /> : null}
                    {a.canDelete && p.deletion ? <Button label={w.cancel} size="small" onPress={() => cancel.mutate({ projectId: p.id })} loading={cancel.isPending} /> : null}
                  </View>
                </View>
              </Card>
            </View>
          ))}
        </View>
      )}
      {a.tombstones.length > 0 ? (
        <Card padding={space[4]}>
          <Text variant="headline" level={2} style={{ marginBottom: space[2] }}>
            {w.tombstones}
          </Text>
          {a.tombstones.map((s) => (
            <Text key={s.code + s.deletedOn} variant="footnote">
              {interpolate(w.tombstone, {
                name: s.name,
                code: s.code,
                date: formatDate(t.locale, s.deletedOn, 'long'),
                by: s.by ?? '',
                files: archivePhrase(t.locale, 'files', s.files),
                records: pluralise(t.locale, w.recordsCount, s.records),
              })}
            </Text>
          ))}
        </Card>
      ) : null}
      {restoring ? <OwnerRestoreSheet row={restoring} onClose={() => setRestoring(null)} onDone={() => void archived.refetch()} /> : null}
      {deleting ? <DeleteSheet row={deleting} onClose={() => setDeleting(null)} onDone={() => void archived.refetch()} /> : null}
    </View>
  );
}

function OwnerRestoreSheet({ row, onClose, onDone }: { row: Row; onClose: () => void; onDone: () => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useArchiveRefresh();
  const w = t.m.archive.restoring;
  const sheet = useQuery(trpc.archive.restoreSheet.queryOptions({ projectId: row.id }));
  const [note, setNote] = useState('');
  const [manager, setManager] = useState<string | null>(null);
  const restore = useMutation(
    trpc.archive.restore.mutationOptions({
      onSuccess: async () => {
        await refresh();
        onDone();
        toast.success(w.restored);
        onClose();
      },
      onError: () => toast.error(t.m.archive.add.errors.failed),
    }),
  );
  const managers = sheet.data?.managers ?? [];
  const chosen = manager ?? managers[0]?.userId ?? null;
  return (
    <Sheet
      open
      onClose={onClose}
      title={w.title}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} />
          <Button
            label={w.confirm}
            variant="primary"
            disabled={!note.trim() || !chosen}
            loading={restore.isPending}
            onPress={() => restore.mutate({ projectId: row.id, note: note.trim(), guests: [], managerId: chosen })}
          />
        </>
      }
    >
      <TextField label={w.reason} value={note} onChangeText={setNote} maxLength={500} multiline />
      {managers.length > 0 ? (
        <>
          <RadioGroup label={w.manager} value={chosen} options={managers.map((m) => ({ value: m.userId, label: m.name }))} onChange={setManager} />
          <Text variant="footnote" tone="muted">
            {w.managerHint}
          </Text>
        </>
      ) : null}
    </Sheet>
  );
}

function DeleteSheet({ row, onClose, onDone }: { row: Row; onClose: () => void; onDone: () => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const toast = useToast();
  const w = t.m.archive.retention;
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const request = useMutation(
    trpc.retention.requestDeletion.mutationOptions({
      onSuccess: () => {
        onDone();
        toast.success(w.requestedToast);
        onClose();
      },
      onError: () => toast.error(t.m.archive.add.errors.failed),
    }),
  );
  return (
    <Sheet
      open
      onClose={onClose}
      title={interpolate(w.deleteTitle, { project: row.name })}
      description={w.deleteNote}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} />
          <Button
            label={w.confirmDelete}
            variant="destructive"
            disabled={code.trim().toUpperCase() !== row.code || !note.trim()}
            loading={request.isPending}
            onPress={() => request.mutate({ projectId: row.id, code: code.trim(), note: note.trim() })}
          />
        </>
      }
    >
      <Text variant="body">{w.exportFirst}</Text>
      <TextField label={w.reason} value={note} onChangeText={setNote} maxLength={500} multiline />
      <TextField label={interpolate(w.typeCode, { code: row.code })} value={code} onChangeText={setCode} autoCapitalize="characters" maxLength={10} />
    </Sheet>
  );
}
