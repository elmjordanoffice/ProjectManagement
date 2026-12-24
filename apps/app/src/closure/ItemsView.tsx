/**
 * "What goes in" (docs/closure-and-portfolio.md sections 3.4 and 4.2): the archive's index for the party,
 * grouped by kind, each item with a tick, what code proposed already ticked, and the flag "Not shared with
 * {party} before." beside an item the party did not have once it is ticked. A task's file not kept in the
 * archive reads "Keep it in the archive first", one tap away on the task; an older version of a picked file
 * offers "Use the newer version". On a computer and a tablet the items are tiles with their thumbnails; on a
 * phone each is a row 44 high that toggles. Approved packs keep what they were approved with.
 *
 * A tile's mark is a checkbox's square, the same in both appearances: filled ink with a white tick when the
 * item is in the pack, a hollow box when not, each on a white backing that reads over any thumbnail, with
 * "In the pack" or "Not in the pack" in words under the item's title. Never colour alone.
 */
import { Image, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { formatDate, formatNumber, interpolate, packItemShownKind, packItemShownName, setApart } from '@almodeer/i18n';
import { brand, radius, space } from '@almodeer/tokens';
import { errorCode, useTRPCClient } from '../lib/trpc';
import { useThumbnails, fileUrl } from '../archive/data';
import { Notice } from '../plans/Bits';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, EmptyState, ErrorState, Icon, Press, Skeleton, Switch, Text, useToast } from '../ui';
import { ArchiveIcon, CheckIcon, FileIcon, FlagIcon } from '../ui/icons';
import { closureErrorText, useClosureRefresh, usePackOffers, type ManagerPack, type PackOffer } from './data';

const GROUPS = ['sources', 'files', 'plans', 'outgoing', 'task_files'] as const;
type Group = (typeof GROUPS)[number];
const groupOf = (o: PackOffer): Group =>
  o.offer === 'keep_first' ? 'task_files' : o.itemType === 'source' ? 'sources' : o.itemType === 'plan' ? 'plans' : o.itemType === 'outgoing' ? 'outgoing' : o.packType === 'task_file' ? 'task_files' : 'files';

/** The pick mark on a tile, read the same over any thumbnail and in both appearances: a box ticked, or a box empty. */
function PickMark({ picked }: { picked: boolean }) {
  return (
    <View
      aria-hidden
      style={{ position: 'absolute', top: space[2], end: space[2], width: 32, height: 32, borderRadius: radius.xs, alignItems: 'center', justifyContent: 'center', backgroundColor: brand.white, boxShadow: '0 1px 3px rgba(0,0,0,0.35)' }}
    >
      <View style={{ width: 22, height: 22, borderRadius: 5, borderWidth: 2, borderColor: brand.ink, backgroundColor: picked ? brand.ink : brand.white, alignItems: 'center', justifyContent: 'center' }}>
        {picked ? <Icon icon={CheckIcon} size={15} weight="bold" color={brand.white} /> : null}
      </View>
    </View>
  );
}

export function ItemsView({ pack, documentsInHeader = false }: { pack: ManagerPack; documentsInHeader?: boolean }) {
  const t = useTheme();
  const w = t.m.closure.items;
  const router = useRouter();
  const client = useTRPCClient();
  const { project } = useSession();
  const toast = useToast();
  const refresh = useClosureRefresh();
  const offers = usePackOffers(pack.id, true);
  const thumbnails = useThumbnails();
  const phone = t.layout === 'phone';
  const editable = pack.actions.edit;
  const own = (s: string) => (t.locale === 'ar' ? setApart(s) : s);
  // Picking or unpicking one item, applied to the items picked now. Deputy's letter, drafted as a job just after
  // preparing, moves the pack's version, so a pick refused as changed elsewhere is applied once more to the pack
  // as it then is: the same item picked or unpicked, and every other pick as it stands.
  const pick = useMutation({
    mutationFn: async ({ item, on }: { item: PackOffer; on: boolean }) => {
      const send = (version: number, current: readonly PackOffer[]) => {
        const others = current.filter((p) => p.picked && p.id !== item.id);
        const next = on ? [...others, item] : others;
        return client.closurePack.setItems.mutate({ id: pack.id, version, items: next.map((p) => ({ type: p.packType, id: p.id })) });
      };
      try {
        return await send(pack.version, offers.data?.offers ?? []);
      } catch (e) {
        if (errorCode(e) !== 'changedElsewhere') throw e;
        const [now, current] = await Promise.all([client.closurePack.get.query({ projectId: project?.id ?? '', id: pack.id }), client.closurePack.offers.query({ id: pack.id })]);
        if (now.view !== 'manager' || !now.actions.edit) throw e;
        return send(now.version, current.offers);
      }
    },
    onSuccess: () => refresh(),
    onError: (e) => {
      refresh();
      toast.error(closureErrorText(t, e, pack.party));
    },
  });
  const newer = useMutation({
    mutationFn: (a: { itemId: string; newerId: string }) => client.closurePack.useNewerVersion.mutate({ id: pack.id, version: pack.version, ...a }),
    onSuccess: () => refresh(),
    onError: (e) => toast.error(closureErrorText(t, e, pack.party)),
  });
  if (offers.isPending)
    return (
      // Shaped like what it stands for: tiles on a computer and a tablet, rows 44 high on a phone.
      <View aria-busy aria-label={w.loading} role="progressbar" style={phone ? { gap: space[2] } : { flexDirection: 'row', flexWrap: 'wrap', gap: space[3] }}>
        {[0, 1, 2].map((i) =>
          phone ? (
            <Skeleton key={i} height={44} />
          ) : (
            <View key={i} style={{ width: 260, gap: space[2] }}>
              <Skeleton height={96} round={radius.m} />
              <Skeleton width="70%" height={14} />
            </View>
          ),
        )}
      </View>
    );
  if (!offers.data) return <ErrorState message={w.failed} onRetry={() => void offers.refetch()} detail={offers.error?.message} />;
  const list = offers.data.offers;
  if (list.length === 0) {
    // The empty state states what is there. The way to Documents is the page's main action when nothing is ready to
    // hand over (PackScreen); otherwise a secondary button here, so the page keeps one main action.
    return (
      <View style={{ gap: space[3], alignItems: 'center' }}>
        <EmptyState icon={ArchiveIcon} title={w.emptyTitle} body={w.emptyBody} />
        {documentsInHeader ? null : (
          <View>
            <Button label={w.openDocuments} variant="secondary" onPress={() => router.push('/plan/documents')} />
          </View>
        )}
      </View>
    );
  }
  const picked = list.filter((o) => o.picked);
  const toggle = (o: PackOffer, on: boolean) => {
    if (!editable || o.offer === 'keep_first') return;
    pick.mutate({ item: o, on });
  };
  const thumbFor = (o: PackOffer) => thumbnails.data?.[o.id] ?? null;
  const name = (o: PackOffer) => packItemShownName(t.locale, { type: o.packType, title: o.title ?? '', kind: o.subKind ?? '', label: o.label });
  const kind = (o: PackOffer) => packItemShownKind(t.locale, { type: o.packType, kind: o.subKind ?? '' });

  return (
    <View style={{ gap: space[5] }} testID="pack-items">
      <Text variant="body" tone="muted">
        {editable ? interpolate(w.explainer, { party: own(pack.party) }) : w.readOnly}
      </Text>
      {GROUPS.map((g) => {
        const rows = list.filter((o) => groupOf(o) === g);
        if (rows.length === 0) return null;
        return (
          <View key={g} style={{ gap: space[2] }} role="group" aria-label={w.groups[g]}>
            <Text variant="body" weight="600" level={3}>
              {w.groups[g]}
            </Text>
            <View role="list" style={phone ? { gap: 0 } : { flexDirection: 'row', flexWrap: 'wrap', gap: space[3] }}>
              {rows.map((o) => {
                const flagged = o.picked && o.flagged;
                const label = o.description && o.contentType?.startsWith('image/') ? o.description : name(o);
                const detail = `${kind(o)} · ${formatDate(t.locale, o.datedOn, 'medium')}${o.version && o.versions && o.versions > 1 ? ` · ${interpolate(w.version, { k: formatNumber(t.locale, o.version), n: formatNumber(t.locale, o.versions) })}` : ''}`;
                const keepFirst = o.offer === 'keep_first';
                const thumb = thumbFor(o);
                const newerRow =
                  o.picked && o.newestId && editable ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'center' }}>
                      <Text variant="footnote" tone="muted">
                        {interpolate(t.m.closure.items.newer, { k: formatNumber(t.locale, o.version ?? 1), n: formatNumber(t.locale, o.versions ?? 1) })}
                      </Text>
                      <Button label={w.useNewer} size="small" variant="quiet" onPress={() => newer.mutate({ itemId: o.id, newerId: o.newestId! })} />
                    </View>
                  ) : null;
                // The words of an item; the newer version's button sits beside them, never inside a card's checkbox.
                const words = (withNewer: boolean, mark = false) => (
                  <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
                    <Text variant="body" weight={o.picked ? '600' : '400'} autoDirection numberOfLines={2}>
                      {label}
                    </Text>
                    {mark ? (
                      <View style={{ flexDirection: 'row', gap: space[1], alignItems: 'center' }}>
                        {o.picked ? <Icon icon={CheckIcon} size={14} weight="bold" color={t.c.ink} /> : null}
                        <Text variant="footnote" weight={o.picked ? '600' : '400'} tone={o.picked ? undefined : 'muted'}>
                          {o.picked ? w.inPack : w.notInPack}
                        </Text>
                      </View>
                    ) : null}
                    <Text variant="footnote" tone="muted">
                      {detail}
                    </Text>
                    {flagged ? (
                      <View style={{ flexDirection: 'row', gap: space[1], alignItems: 'center' }}>
                        <Icon icon={FlagIcon} size={14} color={t.c.amberEdge} />
                        <Text variant="footnote" style={{ color: t.c.amberEdge }}>
                          {interpolate(w.flag, { party: own(pack.party) })}
                        </Text>
                      </View>
                    ) : null}
                    {keepFirst ? (
                      <Text variant="footnote" tone="muted">
                        {w.keepFirstHint}
                      </Text>
                    ) : null}
                    {withNewer ? newerRow : null}
                  </View>
                );
                const body = words(true);
                if (keepFirst) {
                  return (
                    <View key={o.id} role="listitem" style={phone ? { minHeight: 44, paddingVertical: space[2], flexDirection: 'row', gap: space[3], alignItems: 'center', borderBottomWidth: 1, borderBottomColor: t.c.cardEdge } : { width: 260, padding: space[3], gap: space[2], borderRadius: radius.m, borderWidth: 1, borderColor: t.c.cardEdge }}>
                      {body}
                      <Button label={w.keepFirst} size="small" onPress={() => o.taskId && router.push(`/tasks?task=${o.taskId}`)} />
                    </View>
                  );
                }
                if (phone) {
                  return (
                    <View key={o.id} role="listitem" style={{ minHeight: 44, paddingVertical: space[2], flexDirection: 'row', gap: space[3], alignItems: 'center', borderBottomWidth: 1, borderBottomColor: t.c.cardEdge }}>
                      {body}
                      <Switch label={interpolate(w.pick, { title: label })} value={o.picked} onChange={(v) => toggle(o, v)} compact />
                    </View>
                  );
                }
                return (
                  <View
                    key={o.id}
                    role="listitem"
                    style={{ width: 260, borderRadius: radius.m, borderWidth: o.picked ? 2 : 1, borderColor: o.picked ? t.c.ink : t.c.cardEdge, backgroundColor: t.c.card, overflow: 'hidden' }}
                  >
                    <Press role="checkbox" aria-checked={o.picked} aria-label={interpolate(w.pick, { title: label })} disabled={!editable} onPress={() => toggle(o, !o.picked)}>
                      <View style={{ height: 96, backgroundColor: t.c.fill, alignItems: 'center', justifyContent: 'center' }}>
                        {thumb ? <Image source={{ uri: fileUrl(thumb) }} style={{ width: '100%', height: 96 }} resizeMode="cover" accessibilityIgnoresInvertColors /> : <Icon icon={FileIcon} size={28} color={t.c.inkMuted} />}
                        <PickMark picked={o.picked} />
                      </View>
                      <View style={{ padding: space[3], flexDirection: 'row' }}>{words(false, true)}</View>
                    </Press>
                    {newerRow ? <View style={{ paddingHorizontal: space[3], paddingBottom: space[3] }}>{newerRow}</View> : null}
                  </View>
                );
              })}
            </View>
          </View>
        );
      })}
      {picked.length === 0 ? <Notice>{w.empty}</Notice> : null}
    </View>
  );
}
