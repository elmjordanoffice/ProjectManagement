/**
 * What a manager does to several tasks at once (UX-60): the bar that appears when more than one row
 * is chosen, in the Project plan and in All tasks. Each change is one change that one undo puts
 * back. The bar is only for those who change the plan; the server refuses anyone else.
 */
import { forwardRef, useRef, useState } from 'react';
import { View } from 'react-native';
import { pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Button, ConfirmDialog, Icon, Material, MenuItem, MenuSection, Popover, Press, RadioGroup, Segmented, Sheet, Text, TextField, Tooltip, type IconComponent, type PressRef } from '../ui';
import { ArrowsLeftRightIcon, CheckCircleIcon, FlowArrowIcon, TrashIcon, UserPlusIcon, XIcon } from '../ui/icons';
import { usePlanActions } from './actions';
import type { PlanSnapshot, PlanTask } from './data';
import { sequenceLinks, tasksIn, topMost } from './selection';

const STATUSES: PlanTask['status'][] = ['not_started', 'in_progress', 'done'];

export function SelectionBar({
  snapshot,
  selected,
  onClear,
  deleting,
  onDeleting,
}: {
  snapshot: PlanSnapshot;
  selected: ReadonlySet<string>;
  onClear: () => void;
  /** Whether the delete question is open; the page opens it from the Delete key too. */
  deleting: boolean;
  onDeleting: (open: boolean) => void;
}) {
  const t = useTheme();
  const actions = usePlanActions();
  const statusRef = useRef<PressRef>(null);
  const [open, setOpen] = useState<'assign' | 'shift' | 'status' | null>(null);
  const b = t.m.plan.bulk;
  const tasks = tasksIn(snapshot.tasks, selected);
  const tops = topMost(snapshot.tasks, selected);
  const canLink = sequenceLinks(snapshot.tasks, selected, snapshot.links).length > 0;
  const compact = t.layout !== 'desktop';
  const close = () => setOpen(null);

  // Tasks under the chosen ones go with them; the dialog says how many.
  const ids = new Set(tops.map((x) => x.id));
  const under = snapshot.tasks.filter((x) => !ids.has(x.id) && tops.some((top) => x.wbs.startsWith(`${top.wbs}.`))).length;

  return (
    <>
      <Material level={2} borderRadius={radius.pill} variant="floating" style={{ maxWidth: '100%' }}>
        <View role="toolbar" aria-label={b.bar} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[1], padding: 4 }}>
          <Text variant="footnote" weight="600" role="status" aria-live="polite" style={{ paddingHorizontal: space[3] }} tabular>
            {pluralise(t.locale, b.chosen, selected.size)}
          </Text>
          <ToolButton icon={UserPlusIcon} label={b.assign} showLabel={!compact} onPress={() => setOpen('assign')} disabled={tasks.length === 0} haspopup="dialog" />
          <ToolButton icon={ArrowsLeftRightIcon} label={b.shift} showLabel={!compact} onPress={() => setOpen('shift')} disabled={tasks.length === 0} haspopup="dialog" />
          <ToolButton ref={statusRef} icon={CheckCircleIcon} label={b.status} showLabel={!compact} onPress={() => setOpen('status')} disabled={tasks.length === 0} haspopup="menu" />
          <ToolButton icon={FlowArrowIcon} label={b.sequence} showLabel={!compact} onPress={() => void actions.linkInSequence(selected)} disabled={!canLink} directional />
          <ToolButton icon={TrashIcon} label={b.delete} showLabel={!compact} onPress={() => onDeleting(true)} haspopup="dialog" />
          <ToolButton icon={XIcon} label={b.clear} onPress={onClear} />
        </View>
      </Material>
      <Popover open={open === 'status'} onClose={close} anchor={statusRef} label={b.status} width={220}>
        <View role="menu" aria-label={b.status}>
          <MenuSection title={b.status}>
            {STATUSES.map((s) => (
              <MenuItem
                key={s}
                label={t.m.task.statuses[s]}
                onPress={() => {
                  close();
                  void actions.setStatusMany(selected, s);
                }}
              />
            ))}
          </MenuSection>
        </View>
      </Popover>
      {open === 'assign' ? <AssignSheet snapshot={snapshot} count={tasks.length} onClose={close} onAssign={(personId, how) => actions.assignMany(selected, personId, how)} /> : null}
      {open === 'shift' ? <ShiftSheet count={tasks.length} onClose={close} onShift={(days) => actions.shiftDates(selected, days)} /> : null}
      <ConfirmDialog
        open={deleting}
        title={pluralise(t.locale, b.deleteTitle, tops.length)}
        body={under > 0 ? pluralise(t.locale, b.deleteUnder, under) : b.deleteBody}
        confirmLabel={t.m.plan.delete}
        destructive
        onCancel={() => onDeleting(false)}
        onConfirm={() => {
          onDeleting(false);
          void actions.deleteTasks(tops).then((ok) => ok && onClear());
        }}
      />
    </>
  );
}

function AssignSheet({
  snapshot,
  count,
  onClose,
  onAssign,
}: {
  snapshot: PlanSnapshot;
  count: number;
  onClose: () => void;
  onAssign: (personId: string, how: 'add' | 'replace') => Promise<boolean>;
}) {
  const t = useTheme();
  const b = t.m.plan.bulk;
  const [who, setWho] = useState<string | null>(null);
  const [how, setHow] = useState<'add' | 'replace'>('add');
  const [busy, setBusy] = useState(false);
  const phone = t.layout === 'phone';
  const apply = async () => {
    if (!who) return;
    setBusy(true);
    const ok = await onAssign(who, how);
    setBusy(false);
    if (ok) onClose();
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title={pluralise(t.locale, b.assignTitle, count)}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={b.assignApply} variant="primary" disabled={!who} loading={busy} onPress={() => void apply()} block={phone} />
        </>
      }
    >
      <Segmented
        label={b.assignHow}
        value={how}
        segments={[
          { value: 'add', label: b.assignAdd },
          { value: 'replace', label: b.assignReplace },
        ]}
        onChange={setHow}
      />
      <RadioGroup
        label={b.assignWho}
        value={who}
        options={snapshot.people.map((p) => ({ value: p.id, label: p.name, hint: [p.roleTitle, p.partyName].filter(Boolean).join(' · ') }))}
        onChange={setWho}
      />
    </Sheet>
  );
}

function ShiftSheet({ count, onClose, onShift }: { count: number; onClose: () => void; onShift: (days: number) => Promise<boolean> }) {
  const t = useTheme();
  const b = t.m.plan.bulk;
  const [text, setText] = useState('1');
  const [way, setWay] = useState<'later' | 'earlier'>('later');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const phone = t.layout === 'phone';
  const apply = async () => {
    const value = text.trim().replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660));
    const n = /^\d+$/.test(value) ? Number(value) : NaN;
    if (!(n >= 1 && n <= 3650)) {
      setError(b.badDays);
      return;
    }
    setBusy(true);
    const ok = await onShift(way === 'later' ? n : -n);
    setBusy(false);
    if (ok) onClose();
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title={pluralise(t.locale, b.shiftTitle, count)}
      description={b.shiftBody}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={b.shiftApply} variant="primary" loading={busy} onPress={() => void apply()} block={phone} />
        </>
      }
    >
      <Segmented
        label={b.shiftWay}
        value={way}
        segments={[
          { value: 'later', label: b.later },
          { value: 'earlier', label: b.earlier },
        ]}
        onChange={setWay}
      />
      <TextField
        label={b.shiftDays}
        value={text}
        onChangeText={(v) => {
          setText(v);
          setError(null);
        }}
        keyboardType="number-pad"
        inputMode="numeric"
        error={error}
        onSubmitEditing={() => void apply()}
      />
    </Sheet>
  );
}

const ToolButton = forwardRef<
  PressRef,
  {
    icon: IconComponent;
    label: string;
    showLabel?: boolean;
    onPress: () => void;
    active?: boolean;
    disabled?: boolean;
    primary?: boolean;
    shortcut?: string;
    directional?: boolean;
    haspopup?: 'menu' | 'dialog';
  }
>(function ToolButton({ icon, label, showLabel, onPress, active, disabled, primary, shortcut, directional, haspopup }, ref) {
  const t = useTheme();
  const ink = primary ? t.c.onButton : active ? t.c.onButton : t.c.ink;
  return (
    <Press
      ref={ref}
      role="button"
      aria-label={label}
      aria-pressed={active === undefined ? undefined : active}
      aria-haspopup={haspopup}
      aria-keyshortcuts={shortcut}
      disabled={disabled}
      onPress={onPress}
      style={({ hovered, pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        height: t.touch ? 44 : 32,
        minWidth: t.touch ? 44 : 32,
        justifyContent: 'center',
        paddingHorizontal: showLabel ? space[3] : 0,
        borderRadius: radius.pill,
        opacity: disabled ? 0.4 : 1,
        backgroundColor: primary || active ? t.c.button : pressed ? t.c.fill : hovered ? t.c.glassHover : 'transparent',
      })}
    >
      {({ hovered, focusVisible }) => (
        <>
          <Icon icon={icon} size={18} color={ink} directional={directional} />
          {showLabel ? (
            <Text variant="footnote" weight="600" style={{ color: ink }} numberOfLines={1}>
              {label}
            </Text>
          ) : null}
          {/* An icon alone says its name on hover and focus; a labelled button says only its shortcut's keys there (UX-34). */}
          {!showLabel || shortcut ? <Tooltip label={label} shortcut={shortcut} show={hovered || focusVisible} /> : null}
        </>
      )}
    </Press>
  );
});
