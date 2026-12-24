/**
 * The gap checks of the registers, for the managers (docs/spaces-and-registers.md section 7): one line
 * for each group of identical findings, the dates passed first, each with a fix that opens the right
 * register, and, unless a date has passed, "Dismiss" or "Dismiss all" with a reason. A dismissal that
 * returned because the facts changed shows its earlier reason. Dismissed checks are listed under
 * "Dismissed", where either manager can reopen one. Used on Plan's home; a register's own page draws
 * its checks itself.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { aboutPassedDate, groupGaps, type GapGroup } from '@almodeer/domain';
import { formatDate, formatNumber, interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { Unfolds } from '../kit/parts';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Divider, Icon, Press, Sheet, Skeleton, Text, TextField, useToast } from '../ui';
import { ArrowRightIcon, CaretDownIcon, CaretUpIcon, CheckSquareIcon, SquareIcon } from '../ui/icons';
import { useDismissGaps, useGaps, useReopenGap, type DismissedGap, type GapList, type OpenGap } from './data';
import { gapLine, gapsHeading, groupLine, showLine, type Money } from './gapWords';
import { ENTRY_PLACE, registerHref } from './registerHref';

/** Where a finding's fix opens: its entry in its register, or the register it is about. */
function fixHref(f: OpenGap): string {
  if (f.target.kind === 'entry') return registerHref(ENTRY_PLACE[f.target.entryKind], f.target.id);
  return registerHref(f.register);
}

/** The open checks, the dates passed first, grouped as they read. */
export function openGroups(list: GapList | undefined): GapGroup<OpenGap>[] {
  const open = list?.open ?? [];
  const ordered = [...open.filter(aboutPassedDate), ...open.filter((f) => !aboutPassedDate(f))];
  return groupGaps(ordered);
}

/** A checkbox row in the "Dismiss all" sheet, one per entry the group stands for. */
function Tick({ label, checked, onToggle }: { label: string; checked: boolean; onToggle: () => void }) {
  const t = useTheme();
  return (
    <Press
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onPress={onToggle}
      style={({ hovered }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[3],
        minHeight: 44,
        paddingHorizontal: space[2],
        borderRadius: radius.s,
        backgroundColor: hovered ? t.c.surface : 'transparent',
      })}
    >
      <Icon icon={checked ? CheckSquareIcon : SquareIcon} size={22} color={checked ? t.c.ink : t.c.inkMuted} weight={checked ? 'fill' : 'regular'} />
      <Text variant="footnote" style={{ flex: 1 }} autoDirection>
        {label}
      </Text>
    </Press>
  );
}

/** Asks for the reason a check, or the checks of a group left ticked, need no fix. */
function DismissSheet({ group, money, onClose }: { group: GapGroup<OpenGap> | null; money: Money; onClose: () => void }) {
  const t = useTheme();
  const toast = useToast();
  const { project } = useSession();
  const g = t.m.gapChecks;
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [unticked, setUnticked] = useState<Set<string>>(new Set());
  const dismiss = useDismissGaps(
    (n) => {
      toast.success(pluralise(t.locale, g.dismissed, n));
      setReason('');
      setUnticked(new Set());
      onClose();
    },
    () => toast.error(t.m.plans.errors.other),
  );
  const several = (group?.items.length ?? 0) > 1;
  const items = group?.items ?? [];
  const chosen = items.filter((i) => !unticked.has(i.key));
  const submit = () => {
    const text = reason.trim();
    if (text.length < 1 || text.length > 500) {
      setError(g.reasonRequired);
      return;
    }
    if (!group || !project || chosen.length === 0) return;
    // A date passed is fixed on the entry, never dismissed.
    const items = chosen.filter((i) => i.dismissible).map((i) => ({ check: i.check as Exclude<OpenGap['check'], 'risk_review_due' | 'issue_review_due' | 'dependency_overdue'>, key: i.key }));
    dismiss.mutate({ projectId: project.id, items, reason: text });
  };
  return (
    <Sheet
      open={group !== null}
      onClose={onClose}
      title={several ? g.dismissAllTitle : g.dismissTitle}
      description={several ? g.dismissAllBody : g.dismissBody}
      width={560}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} />
          <Button label={several ? g.dismissAll : g.dismiss} variant="primary" loading={dismiss.isPending} disabled={chosen.length === 0} onPress={submit} />
        </>
      }
    >
      {several ? (
        <View role="group" aria-label={group ? groupLine(t.m, t.locale, group, money) : ''} style={{ gap: 2 }}>
          {items.map((i) => (
            <Tick
              key={i.key}
              label={gapLine(t.m, t.locale, i, money)}
              checked={!unticked.has(i.key)}
              onToggle={() =>
                setUnticked((s) => {
                  const next = new Set(s);
                  if (next.has(i.key)) next.delete(i.key);
                  else next.add(i.key);
                  return next;
                })
              }
            />
          ))}
        </View>
      ) : group ? (
        <Text variant="body" autoDirection>
          {gapLine(t.m, t.locale, group.items[0]!, money)}
        </Text>
      ) : null}
      <TextField
        label={g.reason}
        value={reason}
        onChangeText={(v) => {
          setReason(v);
          setError(null);
        }}
        multiline
        numberOfLines={3}
        maxLength={500}
        error={error}
      />
    </Sheet>
  );
}

/** Opens what fixes a finding, or a group of them: an entry, or the register it is about. */
function FixButton({ line, href }: { line: string; href: string }) {
  const g = useTheme().m.gapChecks;
  const router = useRouter();
  return <Button label={g.fix} aria-label={interpolate(g.fixFor, { line })} size="small" icon={ArrowRightIcon} iconEnd iconDirectional onPress={() => router.push(href as never)} />;
}

function OpenRow({ group, money, onDismiss }: { group: GapGroup<OpenGap>; money: Money; onDismiss: () => void }) {
  const t = useTheme();
  const g = t.m.gapChecks;
  const [expanded, setExpanded] = useState(false);
  const line = groupLine(t.m, t.locale, group, money);
  const single = group.items.length === 1 ? group.items[0]! : null;
  const dismissible = group.items.some((i) => i.dismissible);
  const earlier = single?.earlier ?? null;
  return (
    <View style={{ gap: space[2], paddingVertical: space[3] }}>
      <Text variant="body" autoDirection>
        {line}
      </Text>
      {earlier ? (
        <Text variant="footnote" tone="muted" autoDirection>
          {interpolate(g.earlier, { name: earlier.by, date: formatDate(t.locale, earlier.on), reason: earlier.reason })}
        </Text>
      ) : null}
      {!dismissible ? (
        <Text variant="footnote" tone="muted">
          {g.pastDate}
        </Text>
      ) : null}
      <Unfolds open={expanded && !single} role="list" style={{ gap: space[2], paddingStart: space[3] }}>
        {group.items.map((i) => (
          <View role="listitem" key={i.key} style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text variant="footnote" autoDirection>
                {gapLine(t.m, t.locale, i, money)}
              </Text>
              {i.earlier ? (
                <Text variant="caption" tone="muted" autoDirection>
                  {interpolate(g.earlier, { name: i.earlier.by, date: formatDate(t.locale, i.earlier.on), reason: i.earlier.reason })}
                </Text>
              ) : null}
            </View>
            <FixButton line={gapLine(t.m, t.locale, i, money)} href={fixHref(i)} />
          </View>
        ))}
      </Unfolds>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
        <FixButton line={line} href={single ? fixHref(single) : registerHref(group.register)} />
        {dismissible ? (
          <Button label={single ? g.dismiss : g.dismissAll} aria-label={interpolate(single ? g.dismissFor : g.dismissAllFor, { line })} size="small" variant="quiet" onPress={onDismiss} />
        ) : null}
        {!single ? (
          <Button
            label={expanded ? g.hideEntries : showLine(t.m, t.locale, group)}
            size="small"
            variant="quiet"
            aria-expanded={expanded}
            onPress={() => setExpanded((e) => !e)}
          />
        ) : null}
      </View>
    </View>
  );
}

function DismissedRow({ item, money }: { item: DismissedGap; money: Money }) {
  const t = useTheme();
  const toast = useToast();
  const { project } = useSession();
  const g = t.m.gapChecks;
  const reopen = useReopenGap(
    () => toast.success(g.reopened),
    () => toast.error(t.m.plans.errors.other),
  );
  const line = gapLine(t.m, t.locale, item, money);
  return (
    <View style={{ gap: space[1], paddingVertical: space[3] }}>
      <Text variant="footnote" autoDirection>
        {line}
      </Text>
      <Text variant="caption" tone="muted" autoDirection>
        {interpolate(g.dismissedBy, { name: item.answer.by, date: formatDate(t.locale, item.answer.on), reason: item.answer.reason })}
      </Text>
      <View style={{ flexDirection: 'row' }}>
        <Button
          label={g.reopen}
          aria-label={interpolate(g.reopenFor, { line })}
          size="small"
          variant="quiet"
          loading={reopen.isPending}
          onPress={() => project && reopen.mutate({ projectId: project.id, check: item.check as Parameters<typeof reopen.mutate>[0]['check'], key: item.key })}
        />
      </View>
    </View>
  );
}

/** The open checks, the first groups shown and the rest behind their count, and those dismissed behind theirs. */
export function GapCheckList({ limit }: { limit: number }) {
  const t = useTheme();
  const g = t.m.gapChecks;
  const gaps = useGaps();
  const [dismissing, setDismissing] = useState<GapGroup<OpenGap> | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [dismissedOpen, setDismissedOpen] = useState(false);
  if (gaps.isPending) {
    return (
      <View aria-busy style={{ gap: space[2] }}>
        <Skeleton width="80%" height={18} />
        <Skeleton width="60%" height={18} />
      </View>
    );
  }
  if (!gaps.data) {
    return (
      <Text variant="footnote" tone="muted">
        {g.failed}
      </Text>
    );
  }
  const money: Money = { currency: gaps.data.currency, minorDigits: gaps.data.minorDigits };
  const groups = openGroups(gaps.data);
  const shown = showAll ? groups : groups.slice(0, limit);
  const { dismissed } = gaps.data;
  return (
    <View style={{ gap: space[2] }}>
      {groups.length === 0 ? (
        <Text variant="footnote" tone="muted">
          {g.none}
        </Text>
      ) : (
        <View role="list" aria-label={gapsHeading(t.m, t.locale, groups)}>
          {shown.map((group, i) => (
            <View key={group.key} role="listitem">
              {i > 0 ? <Divider /> : null}
              <OpenRow group={group} money={money} onDismiss={() => setDismissing(group)} />
            </View>
          ))}
        </View>
      )}
      {groups.length > limit ? (
        <View style={{ flexDirection: 'row' }}>
          <Button
            label={showAll ? t.m.gapChecks.hideEntries : pluralise(t.locale, t.m.memory.showMore, groups.length - limit)}
            size="small"
            variant="quiet"
            aria-expanded={showAll}
            onPress={() => setShowAll((v) => !v)}
          />
        </View>
      ) : null}
      {dismissed.length > 0 ? (
        <View style={{ gap: space[1], marginTop: space[2] }}>
          <View style={{ flexDirection: 'row' }}>
            <Button
              label={`${g.dismissedTitle} · ${formatNumber(t.locale, dismissed.length)}`}
              size="small"
              variant="quiet"
              icon={dismissedOpen ? CaretUpIcon : CaretDownIcon}
              iconEnd
              aria-expanded={dismissedOpen}
              onPress={() => setDismissedOpen((v) => !v)}
            />
          </View>
          <Unfolds open={dismissedOpen} role="list" aria-label={g.dismissedTitle}>
            {dismissed.map((item, i) => (
              <View key={`${item.check}-${item.key}`} role="listitem">
                {i > 0 ? <Divider /> : null}
                <DismissedRow item={item} money={money} />
              </View>
            ))}
          </Unfolds>
        </View>
      ) : null}
      <DismissSheet group={dismissing} money={money} onClose={() => setDismissing(null)} />
    </View>
  );
}
