/**
 * "Since you last looked" «منذ آخر زيارة لك» (docs/reports-and-sponsor.md section 13): what changed
 * since the person last cleared their list, newest first, each line saying what changed, who changed
 * it where the record names them, and when, and opening its item. A calm block: no count, no badge
 * and no colour. A line clears once opened, and the rest with "Mark all as seen"; a visit alone
 * clears nothing. It sits on Today beside "Coming up", so the two read as one list, and is block 6 of
 * the sponsor's home, where it is mounted as `<SinceList projectId={id} space="sponsor_home" />`.
 * The managers' preview of the sponsor's home passes `previewOf`, the sponsor's name: the list is the
 * manager's own, and says so.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SinceSpace } from '@almodeer/domain';
import { earlierNotListedText, sincePreviewText } from '@almodeer/i18n';
import { corner, radius, space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { useTaskSheet } from '../plan/TaskSheet';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, GroupRow, Skeleton, Text, isWeb } from '../ui';
import { lineWords, shownLines, sinceOpen, withoutOpened, type SinceLineView, type SinceOpen, type SinceTargetView } from './lines';

export interface SinceListProps {
  projectId: string;
  /** Today's list, the sponsor's home's, or what moved on Plan's or Run's home; each keeps its own last look. */
  space?: SinceSpace;
  /** In the managers' preview of the sponsor's home: the sponsor's name, to say the list is the reader's own. */
  previewOf?: string;
  /** Where a line opens on a screen that opens some items in place; null leaves it to the usual place. */
  open?: (target: SinceTargetView) => SinceOpen | null;
  /** Off where a sheet already titles the list. */
  heading?: boolean;
  /** Takes the reader where a line opens, for a list in a sheet that closes first; otherwise the list goes there itself. */
  onGo?: (to: SinceOpen) => void;
}

/** Goes where a line opens: a task's sheet, a page, or a part of the screen brought into view. */
export function useSinceGo(): (to: SinceOpen) => void {
  const t = useTheme();
  const router = useRouter();
  const sheet = useTaskSheet();
  return (to) => {
    if ('task' in to) sheet.open(to.task);
    else if ('href' in to) router.push(to.href as Href);
    else if (isWeb) document.getElementById(to.seek)?.scrollIntoView({ block: 'start', behavior: t.prefs.reduceMotion ? 'auto' : 'smooth' });
  };
}

export function SinceList({ projectId, space: which = 'today', previewOf, open, heading = true, onGo }: SinceListProps) {
  const t = useTheme();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { projectRole } = useSession();
  const goThere = useSinceGo();
  const go = onGo ?? goThere;
  const s = t.m.since;
  const input = { projectId, space: which };
  const list = useQuery(trpc.since.list.queryOptions(input));
  // The first visit stays said for as long as the list is on screen, though a fetch again finds the visit made. Only an
  // answer fetched while the list is on screen fixes it: the offline copy of the first visit's answer, shown until the
  // fetch comes back (it can be a second behind, src/lib/query.ts), says so meanwhile and never fixes it, or a later
  // visit would go on saying it is the first once its lines are opened.
  const [first, setFirst] = useState(false);
  if (list.data?.firstVisit && list.isFetchedAfterMount && !first) setFirst(true);
  const saysFirst = first || (!!list.data?.firstVisit && !list.isFetchedAfterMount);
  const [all, setAll] = useState(false);
  // Lines opened here leave at once, before the server answers.
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const refresh = () => void queryClient.invalidateQueries({ queryKey: trpc.since.list.queryKey(input) });
  const openLine = useMutation(trpc.since.open.mutationOptions({ onSettled: refresh }));
  const markAll = useMutation(trpc.since.markAll.mutationOptions({ onSettled: refresh }));

  const onOpen = (line: SinceLineView, newest: string) => {
    setOpened((was) => new Set([...was, line.id]));
    openLine.mutate({ ...input, lineId: line.id, newest });
    go(open?.(line.opens) ?? sinceOpen(line.opens, projectRole));
  };

  const view = list.data;
  const lines = view ? withoutOpened(view.lines, opened) : [];
  const { shown, more } = shownLines(lines, all);
  const newest = view?.newest ?? null;

  return (
    <View style={{ gap: space[3] }} testID={`since-${which}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: space[2], minHeight: heading ? 36 : undefined }}>
        {heading ? (
          <Text variant="title2" level={2} style={{ flex: 1 }}>
            {s.title}
          </Text>
        ) : null}
        {newest && lines.length > 0 ? (
          <Button
            label={s.markAll}
            variant="quiet"
            size="small"
            loading={markAll.isPending}
            onPress={() => {
              setOpened(new Set(view?.lines.map((l) => l.id)));
              markAll.mutate({ ...input, newest });
            }}
          />
        ) : null}
      </View>
      {previewOf ? (
        <Text variant="footnote" tone="muted">
          {sincePreviewText(t.locale, previewOf)}
        </Text>
      ) : null}
      <Card padding={space[2]}>
        {list.isPending ? (
          <View style={{ gap: space[3], padding: space[3] }} aria-busy>
            <Skeleton width="60%" />
            <Skeleton width="40%" />
          </View>
        ) : list.isError ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[3], padding: space[3] }}>
            <Text variant="body" tone="danger" style={{ flexShrink: 1 }}>
              {s.loadFailed}
            </Text>
            <Button label={t.m.common.retry} size="small" loading={list.isFetching} onPress={() => void list.refetch()} />
          </View>
        ) : lines.length === 0 ? (
          <Text variant="body" tone="muted" style={{ padding: space[3] }} testID="since-empty">
            {saysFirst ? s.firstVisit : s.nothingNew}
          </Text>
        ) : (
          <View role="list" aria-label={s.title} style={{ borderRadius: radius.m, ...corner, overflow: 'hidden' }}>
            {shown.map((line, i) => {
              const words = lineWords(t.locale, line);
              return (
                <View key={line.id} role="listitem">
                  {i > 0 ? <View aria-hidden style={{ height: StyleSheet.hairlineWidth, marginStart: space[4], backgroundColor: t.c.line }} /> : null}
                  <GroupRow title={words.text} titleLines={3} subtitle={words.detail} subtitleAuto onPress={() => onOpen(line, newest ?? line.at)} />
                </View>
              );
            })}
          </View>
        )}
        {more ? (
          <View style={{ alignItems: 'flex-start', paddingHorizontal: space[2], paddingTop: space[1] }}>
            <Button label={s.showEarlier} variant="quiet" size="small" onPress={() => setAll(true)} />
          </View>
        ) : null}
        {view && lines.length > 0 && (view.earlier > 0 || view.olderCut) ? (
          <View style={{ gap: space[1], padding: space[3] }}>
            {view.earlier > 0 ? (
              <Text variant="footnote" tone="muted">
                {earlierNotListedText(t.locale, view.earlier)}
              </Text>
            ) : null}
            {view.olderCut ? (
              <Text variant="footnote" tone="muted">
                {s.olderNotListed}
              </Text>
            ) : null}
          </View>
        ) : null}
      </Card>
    </View>
  );
}
