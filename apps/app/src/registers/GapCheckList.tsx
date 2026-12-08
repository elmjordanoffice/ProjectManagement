/**
 * The gap checks of the registers, for the managers (docs/spaces-and-registers.md section 7): one line
 * for each group of identical findings, the dates passed first, each with a fix that opens the right
 * register and, unless a date has passed, "Dismiss" or "Dismiss all" with a reason. A dismissal that
 * returned because the facts changed shows its earlier reason. Dismissed checks are listed under
 * "Dismissed", where either manager can reopen one. Used on Plan's home and in each register's list.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { aboutPassedDate, groupGaps, inRegister, type GapGroup, type GapRegister } from '@almodeer/domain';
import { formatDate, formatNumber, interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Divider, Icon, Press, Sheet, Skeleton, Text, TextField, useToast } from '../ui';
import { ArrowRightIcon, CaretDownIcon, CaretUpIcon, CheckSquareIcon, SquareIcon } from '../ui/icons';
import { useDismissGaps, useGaps, useReopenGap, type DismissedGap, type GapList, type OpenGap } from './data';
import { groupLine, gapLine, type Money } from './gapWords';
import { ENTRY_PLACE, registerHref } from './registerHref';

/** Where a finding's fix opens: its entry in its register, or the register it is about. */
function fixHref(f: OpenGap): string {
  if (f.target.kind === 'entry') return registerHref(ENTRY_PLACE[f.target.entryKind], f.target.id);
  return registerHref(f.register);
}

/** The open checks of a register, the dates passed first, grouped as they read. */
export function openGroups(list: GapList | undefined, register?: GapRegister | 'raid'): GapGroup<OpenGap>[] {
  const open = (list?.open ?? []).filter((f) => !register || inRegister(f, register));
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

function OpenRow({ group, money, onDismiss }: { group: GapGroup<OpenGap>; money: Money; onDismiss: () => void }) {
  const t = useTheme();
  const router = useRouter();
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
          {interpolate(g.earlier, { name: earlier.by, date: formatDate(t.locale, earlier.at), reason: earlier.reason })}
        </Text>
      ) : null}
      {!dismissible ? (
        <Text variant="footnote" tone="muted">
          {g.pastDate}
        </Text>
      ) : null}
      {expanded && !single ? (
        <View role="list" style={{ gap: space[1], paddingStart: space[3] }}>
          {group.items.map((i) => (
            <View role="listitem" key={i.key}>
              <Text variant="footnote" autoDirection>
                {gapLine(t.m, t.locale, i, money)}
              </Text>
              {i.earlier ? (
                <Text variant="caption" tone="muted" autoDirection>
                  {interpolate(g.earlier, { name: i.earlier.by, date: formatDate(t.locale, i.earlier.at), reason: i.earlier.reason })}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
        <Button
          label={g.fix}
          aria-label={interpolate(g.fixFor, { line })}
          size="small"
          icon={ArrowRightIcon}
          iconEnd
          iconDirectional
          onPress={() => router.push((single ? fixHref(single) : registerHref(group.register)) as never)}
        />
        {dismissible ? (
          <Button label={single ? g.dismiss : g.dismissAll} aria-label={interpolate(single ? g.dismissFor : g.dismissAllFor, { line })} size="small" variant="quiet" onPress={onDismiss} />
        ) : null}
        {!single ? (
          <Button
            label={expanded ? g.hideEntries : pluralise(t.locale, g.showEntries, group.items.length)}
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
        {interpolate(g.dismissedBy, { name: item.answer.by, date: formatDate(t.locale, item.answer.at), reason: item.answer.reason })}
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

/**
 * The open checks, grouped, and those dismissed. `register` keeps a register's own; `limit` shows the
 * first groups only, as Plan's home does with its three things, with the count of the rest said.
 */
export function GapCheckList({ register, limit, showDismissed = true }: { register?: GapRegister | 'raid'; limit?: number; showDismissed?: boolean }) {
  const t = useTheme();
  const g = t.m.gapChecks;
  const gaps = useGaps();
  const [dismissing, setDismissing] = useState<GapGroup<OpenGap> | null>(null);
  const [showAll, setShowAll] = useState(false);
  // On a home screen (with a limit) the dismissed checks wait behind their count; in a register they show.
  const [dismissedOpen, setDismissedOpen] = useState(!limit);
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
  const groups = openGroups(gaps.data, register);
  const shown = limit && !showAll ? groups.slice(0, limit) : groups;
  const dismissed = gaps.data.dismissed.filter((f) => !register || inRegister(f, register));
  const findings = groups.reduce((n, gr) => n + gr.items.length, 0);
  return (
    <View style={{ gap: space[2] }}>
      {groups.length === 0 ? (
        <Text variant="footnote" tone="muted">
          {g.none}
        </Text>
      ) : (
        <View role="list" aria-label={pluralise(t.locale, g.count, findings)}>
          {shown.map((group, i) => (
            <View key={group.key} role="listitem">
              {i > 0 ? <Divider /> : null}
              <OpenRow group={group} money={money} onDismiss={() => setDismissing(group)} />
            </View>
          ))}
        </View>
      )}
      {limit && groups.length > limit ? (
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
      {showDismissed && dismissed.length > 0 ? (
        <View style={{ gap: space[1], marginTop: space[2] }}>
          {limit ? (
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
          ) : (
            <Text variant="footnote" weight="600" level={3}>
              {`${g.dismissedTitle} · ${formatNumber(t.locale, dismissed.length)}`}
            </Text>
          )}
          {dismissedOpen ? (
            <View role="list" aria-label={g.dismissedTitle}>
              {dismissed.map((item, i) => (
                <View key={`${item.check}-${item.key}`} role="listitem">
                  {i > 0 ? <Divider /> : null}
                  <DismissedRow item={item} money={money} />
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
      <DismissSheet group={dismissing} money={money} onClose={() => setDismissing(null)} />
    </View>
  );
}

/**
 * A register's own gap checks in its page, under its plain list (docs/spaces-and-registers.md section
 * 7.1), for the managers: the open ones grouped, with their fixes and "Dismiss", and those dismissed
 * with their reasons. A register with no check, open or dismissed, shows nothing here.
 */
export function RegisterGaps({ register }: { register: GapRegister | 'raid' }) {
  const t = useTheme();
  const gaps = useGaps();
  if (!gaps.data) return null;
  const open = openGroups(gaps.data, register).length;
  const dismissed = gaps.data.dismissed.filter((f) => inRegister(f, register)).length;
  if (open + dismissed === 0) return null;
  return (
    <View style={{ gap: space[2] }} testID="register-gaps">
      <Text variant="footnote" tone="muted" level={2} style={{ paddingHorizontal: space[4] }}>
        {t.m.gapChecks.title}
      </Text>
      <View style={{ padding: space[4], borderRadius: radius.m, backgroundColor: t.c.card }}>
        <GapCheckList register={register} />
      </View>
    </View>
  );
}
