/**
 * Report → Stages → Closing → Check the archive (docs/knowledge-and-archive.md sections 9 and 10), for
 * the managers: "Is everything kept before we close?" The sentence first ("9 of 10 checks in place; 1
 * gap to close."), the ring of checks in place drawn as Today's ring, then each check, a gap with its
 * items and what closes it, or answered with its reason. Beneath, the live links still open with "Stop
 * all links"; then, for the project manager once the project is in Closing, "Archive the project". On an
 * archived project the project manager restores it here, and the history keeps every archiving and
 * restoring.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ReasonSchema, type ArchiveCheck } from '@almodeer/domain';
import { archiveCheckLine, archiveCheckSentence, archivePhrase, formatDate, interpolate, isolate, packAwaitingLine, packTitle } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { useManages } from '../living/data';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import Svg, { Path } from 'react-native-svg';
import { layoutRing } from '@almodeer/charts';
import { Button, Card, EmptyState, ErrorState, Icon, PageBack, PageHeader, PageSkeleton, Sheet, Switch, Text, TextField, useToast } from '../ui';
import { LTR, ltrStyle } from '../visuals/Frame';
import { ArchiveIcon, ArrowCounterClockwiseIcon, CheckIcon, LinkBreakIcon } from '../ui/icons';
import { AddFileSheet } from './AddFileSheet';
import { useArchiveCheck, useArchiveItems, useArchiveRefresh } from './data';
import { ExportPanel } from './ExportPanel';

const RING = 96;

/**
 * The checks in place, drawn as Today's ring (docs/design-system.md section 14.4): a segment per check,
 * filled in ink where the check is in place and left empty, outlined, where a gap remains, so a gap is
 * told by its shape and not by a shade of grey. "9/10" in the middle is the value to read.
 */
function CheckRing({ met, total }: { met: number; total: number }) {
  const t = useTheme();
  const ring = layoutRing({ total, filled: met, size: RING, dir: t.dir });
  // The outline of an empty segment: 1.5 wide, the segment's inside in the card's colour.
  const hollow = Math.max(1, ring.stroke - 3);
  return (
    <View {...LTR} style={[ltrStyle, { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' }]}>
      <Svg width={RING} height={RING}>
        {ring.segments.map((s) => (
          <Path key={s.index} d={s.path} stroke={t.c.ink} strokeWidth={ring.stroke} strokeLinecap="round" fill="none" />
        ))}
        {/* A gap's segment is hollowed out to its outline. */}
        {ring.segments
          .filter((s) => s.index >= met)
          .map((s) => (
            <Path key={`h${s.index}`} d={s.path} stroke={t.c.card} strokeWidth={hollow} strokeLinecap="round" fill="none" />
          ))}
      </Svg>
      <View style={{ position: 'absolute' }}>
        <Text variant="headline" tabular align="center">
          {interpolate(t.m.archive.check.ringValue, { met, total })}
        </Text>
      </View>
    </View>
  );
}

export function CheckScreen() {
  const t = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const toast = useToast();
  const manages = useManages();
  const { project } = useSession();
  const check = useArchiveCheck();
  const index = useArchiveItems();
  const refresh = useArchiveRefresh();
  const history = useQuery(trpc.archive.history.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages }));
  const [dismissing, setDismissing] = useState<ArchiveCheck | null>(null);
  const [attaching, setAttaching] = useState<{ id: string; label: string } | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const w = t.m.archive.check;
  const stop = useMutation(
    trpc.archive.stopLinks.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success(w.stopped);
      },
    }),
  );
  const back = <PageBack label={t.m.nav.stages} onPress={() => router.navigate('/report/stages')} />;
  if (!manages) return <EmptyState icon={ArchiveIcon} title={w.title} body={w.managersOnly} />;
  if (check.isPending) return <PageSkeleton rows={5} />;
  if (!check.data || !project) return <ErrorState onRetry={() => void check.refetch()} detail={check.error?.message} />;
  const c = check.data;
  // A reason or note written in English keeps its own direction in an Arabic line.
  const own = (text: string) => (t.locale === 'ar' ? isolate(text) : text);
  const sentence = archiveCheckSentence(t.locale, c.summary);
  const gaps = c.summary.gaps;
  const isPm = index.data?.isProjectManager === true;

  return (
    <View style={{ gap: space[2] }}>
      {back}
      <PageHeader
        title={w.title}
        main={c.canArchive ? { label: t.m.archive.archiving.action, icon: ArchiveIcon, onPress: () => setArchiving(true) } : undefined}
        action={c.archived && isPm ? <Button label={t.m.archive.restoring.action} icon={ArrowCounterClockwiseIcon} onPress={() => setRestoring(true)} /> : undefined}
      />
      <Card padding={space[5]}>
        <View style={{ flexDirection: t.layout === 'phone' ? 'column' : 'row', gap: space[5], alignItems: t.layout === 'phone' ? 'flex-start' : 'center' }}>
          <View role="img" aria-label={interpolate(w.ringLabel, { met: c.summary.met, total: c.summary.total })}>
            <CheckRing met={c.summary.met} total={c.summary.total} />
          </View>
          <View style={{ flex: 1, gap: space[2] }}>
            <Text variant="title2" role="status">
              {sentence}
            </Text>
            {c.stage !== 'closing' && !c.archived ? (
              <Text variant="body" tone="muted">
                {t.m.archive.archiving.notClosing}
              </Text>
            ) : null}
            {/* The co-manager checks and exports, and is told why there is no Archive button (docs/knowledge-and-archive.md section 3.4). */}
            {c.stage === 'closing' && !c.archived && !c.canArchive && !isPm ? (
              <Text variant="body" tone="muted" testID="archive-only-pm">
                {t.m.archive.archiving.onlyPm}
              </Text>
            ) : null}
          </View>
        </View>
      </Card>
      <Card padding={0}>
        <View role="list" aria-label={w.title}>
          {c.lines.map((l, i) => (
            <View key={l.check} role="listitem" style={{ padding: space[4], gap: space[2], borderTopWidth: i === 0 ? 0 : 1, borderTopColor: t.c.cardEdge }}>
              <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>
                <View
                  aria-hidden
                  style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: l.state === 'gap' || l.state === 'nothing' ? 'transparent' : t.c.fill, borderWidth: l.state === 'gap' ? 2 : 0, borderColor: t.c.ink }}
                >
                  {l.state === 'in_place' || l.state === 'answered' ? <Icon icon={CheckIcon} size={12} color={t.c.ink} /> : null}
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text variant="body" weight={l.state === 'gap' ? '600' : '400'} tone={l.state === 'nothing' ? 'muted' : undefined}>
                    {archiveCheckLine(t.locale, l)}
                  </Text>
                  {l.state === 'answered' && l.answer ? (
                    <Text variant="footnote" tone="muted">
                      {interpolate(w.answered, { reason: own(l.answer.reason) })}
                    </Text>
                  ) : null}
                  {l.state === 'gap' && l.answer ? (
                    <Text variant="footnote" tone="muted">
                      {interpolate(w.cameBack, { reason: own(l.answer.reason) })}
                    </Text>
                  ) : null}
                </View>
              </View>
              {l.state === 'gap' && !c.archived ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], paddingStart: 34 }}>
                  {l.check === 'signed_copy_missing'
                    ? l.items.map((it) => <Button key={it.id} label={`${w.fixSigned}: ${it.label}`} size="small" onPress={() => setAttaching({ id: it.id, label: it.label })} />)
                    : l.items
                        .filter((it) => it.kind === 'outgoing' && it.id !== 'closure_report')
                        .map((it) => <Button key={it.id} label={`${w.open}: ${it.label}`} size="small" variant="quiet" onPress={() => router.push(`/plan/documents/outgoing/${it.id}`)} />)}
                  <Button label={w.dismiss} size="small" variant="quiet" onPress={() => setDismissing(l.check)} />
                </View>
              ) : null}
            </View>
          ))}
        </View>
      </Card>
      {/* Closure packs sent with no answer, beneath the ten checks as lines, not an eleventh check (docs/closure-and-portfolio.md section 4.9). */}
      {c.packs.length > 0 ? (
        <Card padding={space[5]}>
          <View style={{ gap: space[2] }} testID="archive-packs">
            {c.packs.map((p) => (
              // Each line with its way to act: the pack opens, where its answer is recorded.
              <View key={p.id} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space[3], rowGap: space[1] }}>
                <Text variant="body" style={{ flexGrow: 1, flexShrink: 1, flexBasis: 280 }} testID="archive-pack-line">
                  {packAwaitingLine(t.locale, { number: p.number, party: p.party, sentOn: p.sentOn })}
                </Text>
                <Button
                  label={t.m.closure.archive.openPack}
                  aria-label={interpolate(t.m.closure.archive.openPackNamed, { title: packTitle(t.locale, { number: p.number, party: p.party }) })}
                  size="small"
                  variant="secondary"
                  onPress={() => router.push(`/report/stages/closure/${p.id}`)}
                />
              </View>
            ))}
          </View>
        </Card>
      ) : null}
      <Card padding={space[5]}>
        <View style={{ gap: space[2] }}>
          <Text variant="headline" level={2}>
            {w.links}
          </Text>
          {c.packLinks.map((l) => (
            <Text key={l.id} variant="body">
              {interpolate(t.m.closure.archive.linkLine, { title: packTitle(t.locale, { number: l.number, party: l.party }), date: formatDate(t.locale, l.expiresOn, 'long') })}
            </Text>
          ))}
          {c.links.length === 0 && c.packLinks.length > 0 ? (
            <View style={{ flexDirection: 'row' }}>
              <Button label={w.stopAll} icon={LinkBreakIcon} onPress={() => stop.mutate({ projectId: project.id })} loading={stop.isPending} />
            </View>
          ) : null}
          {c.links.length === 0 && c.packLinks.length === 0 ? (
            <Text variant="body" tone="muted">
              {w.linksNone}
            </Text>
          ) : c.links.length === 0 ? null : (
            <>
              {c.links.map((l) => (
                <Text key={l.id} variant="body">
                  {interpolate(w.linkExpires, { title: l.title, date: formatDate(t.locale, l.expiresOn, 'long') })}
                </Text>
              ))}
              <Text variant="footnote" tone="muted">
                {w.linksNote}
              </Text>
              <View style={{ flexDirection: 'row' }}>
                <Button label={w.stopAll} icon={LinkBreakIcon} onPress={() => stop.mutate({ projectId: project.id })} loading={stop.isPending} />
              </View>
            </>
          )}
        </View>
      </Card>
      <ExportPanel />
      {history.data && history.data.length > 0 ? (
        <Card padding={space[5]}>
          <Text variant="headline" level={2} style={{ marginBottom: space[2] }}>
            {t.m.archive.history.title}
          </Text>
          {history.data.map((h, i) => {
            const date = formatDate(t.locale, h.on, 'long');
            const h2 = t.m.archive.history;
            const line =
              h.event === 'archived'
                ? h.gaps > 0
                  ? interpolate(h2.archivedWithGaps, { date, name: h.by, gaps: archivePhrase(t.locale, 'gaps', h.gaps), note: own(h.note ?? '') })
                  : interpolate(h2.archived, { date, name: h.by })
                : interpolate(h2[h.event], { date, name: h.by, note: own(h.note ?? '') });
            return (
              <Text key={i} variant="body">
                {line}
              </Text>
            );
          })}
        </Card>
      ) : null}
      <DismissSheet check={dismissing} onClose={() => setDismissing(null)} />
      {attaching ? (
        <AddFileSheet
          open
          onClose={() => setAttaching(null)}
          projectId={project.id}
          mode={{ kind: 'signed', of: attaching }}
          parties={index.data?.parties ?? []}
          projectTags={[]}
          orgTags={[]}
        />
      ) : null}
      <ArchiveSheet open={archiving} onClose={() => setArchiving(false)} gaps={gaps} guests={c.guests} />
      <RestoreSheet open={restoring} onClose={() => setRestoring(false)} />
    </View>
  );
}

function DismissSheet({ check, onClose }: { check: ArchiveCheck | null; onClose: () => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useArchiveRefresh();
  const { project } = useSession();
  const w = t.m.archive.check;
  const [reason, setReason] = useState('');
  const dismiss = useMutation(
    trpc.archive.dismissCheck.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success(w.dismissed);
        setReason('');
        onClose();
      },
      onError: () => toast.error(t.m.archive.add.errors.failed),
    }),
  );
  const valid = ReasonSchema.safeParse(reason).success;
  return (
    <Sheet
      open={check !== null}
      onClose={onClose}
      title={w.dismissTitle}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} />
          <Button label={w.dismissSave} variant="primary" disabled={!valid} loading={dismiss.isPending} onPress={() => project && check && dismiss.mutate({ projectId: project.id, check, reason: reason.trim() })} />
        </>
      }
    >
      <TextField label={w.reason} value={reason} onChangeText={setReason} maxLength={500} multiline />
    </Sheet>
  );
}

function ArchiveSheet({ open, onClose, gaps, guests }: { open: boolean; onClose: () => void; gaps: number; guests: { name: string; party: string | null }[] }) {
  const t = useTheme();
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useArchiveRefresh();
  const { project } = useSession();
  const w = t.m.archive.archiving;
  const [note, setNote] = useState('');
  const archive = useMutation(
    trpc.archive.archive.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success(w.archived);
        onClose();
      },
      onError: () => toast.error(t.m.archive.add.errors.failed),
    }),
  );
  const byParty = new Map<string, string[]>();
  for (const g of guests) byParty.set(g.party ?? '', [...(byParty.get(g.party ?? '') ?? []), g.name]);
  const needsReason = gaps > 0;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={w.title}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} />
          <Button
            label={w.confirm}
            variant="primary"
            icon={ArchiveIcon}
            disabled={needsReason && !note.trim()}
            loading={archive.isPending}
            onPress={() => project && archive.mutate({ projectId: project.id, note: note.trim() || null })}
          />
        </>
      }
    >
      {needsReason ? (
        <TextField label={interpolate(w.gapsReason, { gaps: archivePhrase(t.locale, 'gaps', gaps) })} help={w.reasonHint} value={note} onChangeText={setNote} maxLength={500} multiline />
      ) : null}
      <View style={{ gap: space[2], padding: space[3], borderRadius: radius.m, backgroundColor: t.c.fill }}>
        <Text variant="body">{w.whoReads}</Text>
        {byParty.size === 0 ? (
          <Text variant="body">{w.noGuests}</Text>
        ) : (
          [...byParty.entries()].map(([party, names]) => (
            <Text key={party} variant="body">
              {interpolate(w.guestsLose, { party, names: names.join(t.locale === 'ar' ? '، ' : ', ') })}
            </Text>
          ))
        )}
      </View>
    </Sheet>
  );
}

function RestoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useArchiveRefresh();
  const { project } = useSession();
  const w = t.m.archive.restoring;
  const sheet = useQuery(trpc.archive.restoreSheet.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && open }));
  const [note, setNote] = useState('');
  const [back, setBack] = useState<string[]>([]);
  const restore = useMutation(
    trpc.archive.restore.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success(w.restored);
        onClose();
      },
      onError: () => toast.error(t.m.archive.add.errors.failed),
    }),
  );
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={w.title}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} />
          <Button
            label={w.confirm}
            variant="primary"
            icon={ArrowCounterClockwiseIcon}
            disabled={!note.trim()}
            loading={restore.isPending}
            onPress={() => project && restore.mutate({ projectId: project.id, note: note.trim(), guests: back, managerId: null })}
          />
        </>
      }
    >
      <TextField label={w.reason} value={note} onChangeText={setNote} maxLength={500} multiline />
      <Text variant="footnote" weight="600">
        {w.guests}
      </Text>
      {(sheet.data?.guests ?? []).length === 0 ? (
        <Text variant="body" tone="muted">
          {w.noGuests}
        </Text>
      ) : (
        <>
          <Text variant="footnote" tone="muted">
            {w.guestsNote}
          </Text>
          {sheet.data!.guests.map((g) => (
            <Switch
              key={g.userId}
              row
              label={g.party ? `${g.name} · ${g.party}` : g.name}
              value={back.includes(g.userId)}
              onChange={(on) => setBack(on ? [...back, g.userId] : back.filter((x) => x !== g.userId))}
            />
          ))}
        </>
      )}
    </Sheet>
  );
}
