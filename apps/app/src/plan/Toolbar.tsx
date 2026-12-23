/** The plan's toolbar: the edits a project manager makes most, then how the timeline is shown. */
import { forwardRef, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { formatDate, interpolate, troubleLabel } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, Material, MenuItem, MenuSection, Popover, Press, Segmented, Text, Tooltip, type IconComponent, type PressRef } from '../ui';
import {
  ArrowsSplitIcon,
  ArrowDownIcon,
  ArrowUUpLeftIcon,
  ArrowUUpRightIcon,
  ArrowUpIcon,
  CalendarCheckIcon,
  ClockClockwiseIcon,
  CrosshairIcon,
  DiamondIcon,
  DotsThreeIcon,
  DownloadSimpleIcon,
  FlagBannerIcon,
  FunnelIcon,
  LinkSimpleIcon,
  PlusIcon,
  StackIcon,
  TextIndentIcon,
  TextOutdentIcon,
  UploadSimpleIcon,
} from '../ui/icons';
import type { PlanFilter, PlanSnapshot } from './data';
import type { Zoom } from './scale';
import { canIndent, canMove, canOutdent, topMost } from './selection';

/** The arrow that indents follows the reading direction: right in English, left in Arabic. */
export function outlineKeys(rtl: boolean): { indent: string; outdent: string } {
  return rtl ? { indent: 'ArrowLeft', outdent: 'ArrowRight' } : { indent: 'ArrowRight', outdent: 'ArrowLeft' };
}

export const ToolButton = forwardRef<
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

function Gap() {
  const t = useTheme();
  return <View aria-hidden style={{ width: 1, height: 20, backgroundColor: t.c.line, marginHorizontal: space[1] }} />;
}

export interface ToolbarProps {
  snapshot: PlanSnapshot;
  selectedId: string | null;
  /** The rows the outline buttons act on: the chosen rows, or the selected one. */
  picked: ReadonlySet<string>;
  zoom: Zoom;
  onZoom: (zoom: Zoom) => void;
  showCritical: boolean;
  onCritical: () => void;
  showBaseline: boolean;
  onBaseline: () => void;
  filter: PlanFilter;
  onFilter: (filter: PlanFilter) => void;
  linking: boolean;
  onAddTask: () => void;
  onAddMilestone: () => void;
  onIndent: () => void;
  onOutdent: () => void;
  onMove: (direction: 'up' | 'down') => void;
  onLink: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToday: () => void;
  onSaveBaseline: () => void;
  onCalendar: () => void;
  onMoveUnfinished: () => void;
  /** The plan as a PDF or Excel file, for everyone who sees it. */
  onExport: () => void;
  /** A plan from Microsoft Project or Excel, for managers. */
  onImport: () => void;
  compact: boolean;
  /**
   * Too little room for one row even with icons alone: Critical path, Baseline and Show wait under
   * More, so the toolbar never breaks onto a second line (UX-47).
   */
  tight?: boolean;
}

export function Toolbar(p: ToolbarProps) {
  const t = useTheme();
  const showRef = useRef<PressRef>(null);
  const moreRef = useRef<PressRef>(null);
  const [showOpen, setShowOpen] = useState(false);
  const router = useRouter();
  const [moreOpen, setMoreOpen] = useState(false);
  const selected = p.snapshot.tasks.find((x) => x.id === p.selectedId) ?? null;
  const edit = p.snapshot.canEdit;
  // Offered only when every chosen row can make the change, as the server would refuse otherwise.
  const tops = topMost(p.snapshot.tasks, p.picked);
  const several = p.picked.size > 1;
  // The same filter words as All tasks and the Commitments list, so "Late" means one thing everywhere.
  const filters: { value: PlanFilter; label: string }[] = [
    { value: 'all', label: t.m.tasks.filters.all },
    ...(p.snapshot.myPersonId ? [{ value: 'mine' as const, label: t.m.tasks.filters.mine }] : []),
    { value: 'late', label: t.m.tasks.filters.late },
    ...(p.snapshot.counts.behind > 0 || p.filter === 'behind' ? [{ value: 'behind' as const, label: troubleLabel(t.locale, 'behind') }] : []),
    { value: 'critical', label: t.m.tasks.filters.critical },
  ];
  const baseline = p.snapshot.baseline;
  const keys = outlineKeys(t.isRTL);

  // On a touch screen the tools used most are labelled and the rest wait under More, as a finger
  // needs room and has no hover to read an icon's name (UX-53).
  const tidy = t.touch;
  // Critical path and Baseline wait under More on a touch screen and whenever room is short.
  const folded = tidy || !!p.tight;

  const group = (children: ReactNode) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>{children}</View>;

  return (
    <Material borderRadius={radius.pill} variant="floating" style={{ alignSelf: 'flex-start', maxWidth: '100%' }}>
      <View role="toolbar" aria-label={t.m.plan.title} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[1], padding: 4 }}>
        {edit && tidy
          ? group(
              <>
                <ToolButton icon={PlusIcon} label={t.m.plan.addTask} showLabel primary onPress={p.onAddTask} />
                <ToolButton icon={ArrowUUpLeftIcon} label={t.m.plan.undo} showLabel onPress={p.onUndo} directional />
                <ToolButton icon={ArrowUUpRightIcon} label={t.m.plan.redo} onPress={p.onRedo} directional />
                {/* Linking is started from More; while it is on, the way to stop it stays in view. */}
                {p.linking ? <ToolButton icon={LinkSimpleIcon} label={t.m.plan.linkStop} showLabel onPress={p.onLink} active /> : null}
                <Gap />
              </>,
            )
          : edit
          ? group(
              <>
                <ToolButton icon={PlusIcon} label={t.m.plan.addTask} showLabel primary onPress={p.onAddTask} shortcut="Insert" />
                <ToolButton icon={DiamondIcon} label={t.m.plan.addMilestone} onPress={p.onAddMilestone} />
                <Gap />
                <ToolButton
                  icon={TextOutdentIcon}
                  label={t.m.plan.outdent}
                  onPress={p.onOutdent}
                  disabled={!canOutdent(tops)}
                  directional
                  shortcut={`Alt+Shift+${keys.outdent}`}
                />
                <ToolButton
                  icon={TextIndentIcon}
                  label={t.m.plan.indent}
                  onPress={p.onIndent}
                  disabled={!canIndent(p.snapshot.tasks, tops)}
                  directional
                  shortcut={`Alt+Shift+${keys.indent}`}
                />
                <ToolButton
                  icon={ArrowUpIcon}
                  label={t.m.plan.moveUp}
                  onPress={() => p.onMove('up')}
                  disabled={!canMove(p.snapshot.tasks, tops, 'up')}
                  shortcut="Alt+Shift+ArrowUp"
                />
                <ToolButton
                  icon={ArrowDownIcon}
                  label={t.m.plan.moveDown}
                  onPress={() => p.onMove('down')}
                  disabled={!canMove(p.snapshot.tasks, tops, 'down')}
                  shortcut="Alt+Shift+ArrowDown"
                />
                {/* One link from one task; several chosen tasks are linked with Link in sequence on the selection bar. */}
                <ToolButton
                  icon={LinkSimpleIcon}
                  label={p.linking ? t.m.plan.linkStop : t.m.plan.link}
                  onPress={p.onLink}
                  active={p.linking}
                  disabled={several || !selected || selected.summary}
                />
                <ToolButton icon={ArrowUUpLeftIcon} label={t.m.plan.undo} onPress={p.onUndo} directional shortcut="Control+Z Meta+Z" />
                <ToolButton icon={ArrowUUpRightIcon} label={t.m.plan.redo} onPress={p.onRedo} directional shortcut="Control+Shift+Z Meta+Shift+Z Control+Y" />
                <Gap />
              </>,
            )
          : null}
        <Segmented
          label={t.m.plan.zoom}
          value={p.zoom}
          segments={[
            { value: 'weeks', label: t.m.plan.weeks },
            { value: 'months', label: t.m.plan.months },
            { value: 'quarters', label: t.m.plan.quarters },
          ]}
          onChange={p.onZoom}
        />
        {group(
          <>
            {folded ? null : (
              <>
                <ToolButton icon={CrosshairIcon} label={t.m.plan.criticalPath} showLabel={!p.compact} onPress={p.onCritical} active={p.showCritical} />
                <ToolButton icon={StackIcon} label={t.m.plan.baseline} showLabel={!p.compact} onPress={p.onBaseline} active={p.showBaseline} disabled={!baseline} />
              </>
            )}
            <ToolButton icon={CalendarCheckIcon} label={t.m.plan.today} showLabel={tidy || !p.compact} onPress={p.onToday} />
            {p.tight && p.filter === 'all' ? null : (
              // While a filter is on, it stays in view even when room is short, so the shorter plan is never a mystery.
              <ToolButton
                ref={showRef}
                icon={FunnelIcon}
                label={p.filter === 'all' ? t.m.plan.show : (filters.find((f) => f.value === p.filter)?.label ?? t.m.plan.show)}
                showLabel={tidy || !p.compact || p.filter !== 'all'}
                active={p.filter !== 'all'}
                haspopup="menu"
                onPress={() => setShowOpen(true)}
              />
            )}
            {/* Someone who cannot change the plan finds Export here, and the baseline's details. */}
            <ToolButton ref={moreRef} icon={DotsThreeIcon} label={t.m.plan.more} showLabel={tidy} haspopup="menu" onPress={() => setMoreOpen(true)} />
          </>,
        )}
      </View>
      <Popover open={showOpen} onClose={() => setShowOpen(false)} anchor={showRef} label={t.m.plan.show} width={240}>
        <View role="menu" aria-label={t.m.plan.show}>
          <MenuSection title={t.m.plan.show}>
            {filters.map((f) => (
              <MenuItem
                key={f.value}
                label={f.label}
                checked={p.filter === f.value}
                onPress={() => {
                  setShowOpen(false);
                  p.onFilter(f.value);
                }}
              />
            ))}
          </MenuSection>
        </View>
      </Popover>
      {/* Wide enough for "Move unfinished work to after today" on one line in either language. */}
      <Popover open={moreOpen} onClose={() => setMoreOpen(false)} anchor={moreRef} label={t.m.plan.more} width={edit ? 360 : 300}>
        <View role="menu" aria-label={t.m.plan.more}>
          {edit && tidy ? (
            <MenuSection>
              {[
                { icon: DiamondIcon, label: t.m.plan.addMilestone, run: p.onAddMilestone, can: true },
                { icon: TextOutdentIcon, label: t.m.plan.outdent, run: p.onOutdent, can: canOutdent(tops) },
                { icon: TextIndentIcon, label: t.m.plan.indent, run: p.onIndent, can: canIndent(p.snapshot.tasks, tops) },
                { icon: ArrowUpIcon, label: t.m.plan.moveUp, run: () => p.onMove('up'), can: canMove(p.snapshot.tasks, tops, 'up') },
                { icon: ArrowDownIcon, label: t.m.plan.moveDown, run: () => p.onMove('down'), can: canMove(p.snapshot.tasks, tops, 'down') },
                { icon: LinkSimpleIcon, label: t.m.plan.link, run: p.onLink, can: !p.linking && !several && !!selected && !selected.summary },
              ]
                .filter((item) => item.can)
                .map((item) => (
                  <MenuItem
                    key={item.label}
                    icon={item.icon}
                    label={item.label}
                    onPress={() => {
                      setMoreOpen(false);
                      item.run();
                    }}
                  />
                ))}
            </MenuSection>
          ) : null}
          {p.tight ? (
            <MenuSection title={t.m.plan.show}>
              {filters.map((f) => (
                <MenuItem
                  key={f.value}
                  label={f.label}
                  checked={p.filter === f.value}
                  onPress={() => {
                    setMoreOpen(false);
                    p.onFilter(f.value);
                  }}
                />
              ))}
            </MenuSection>
          ) : null}
          {folded ? (
            <MenuSection>
              <MenuItem
                icon={CrosshairIcon}
                label={t.m.plan.criticalPath}
                checked={p.showCritical}
                multiple
                onPress={() => {
                  setMoreOpen(false);
                  p.onCritical();
                }}
              />
              {baseline ? (
                <MenuItem
                  icon={StackIcon}
                  label={t.m.plan.baseline}
                  checked={p.showBaseline}
                  multiple
                  onPress={() => {
                    setMoreOpen(false);
                    p.onBaseline();
                  }}
                />
              ) : null}
            </MenuSection>
          ) : null}
          {edit ? (
            <MenuSection>
              <MenuItem
                icon={FlagBannerIcon}
                label={t.m.plan.saveBaseline}
                onPress={() => {
                  setMoreOpen(false);
                  p.onSaveBaseline();
                }}
              />
              <MenuItem
                icon={CalendarCheckIcon}
                label={t.m.plan.workingDays}
                onPress={() => {
                  setMoreOpen(false);
                  p.onCalendar();
                }}
              />
              <MenuItem
                icon={ClockClockwiseIcon}
                label={t.m.plan.moveUnfinished}
                onPress={() => {
                  setMoreOpen(false);
                  p.onMoveUnfinished();
                }}
              />
              {/* The time machine: scenarios worked out on a copy of the plan, the managers' (docs/foresight.md section 3.1). */}
              <MenuItem
                icon={ArrowsSplitIcon}
                label={t.m.whatIf.title}
                onPress={() => {
                  setMoreOpen(false);
                  router.push('/plan/what-if' as Href);
                }}
              />
              <MenuItem
                icon={UploadSimpleIcon}
                label={t.m.transfer.import}
                onPress={() => {
                  setMoreOpen(false);
                  p.onImport();
                }}
              />
            </MenuSection>
          ) : null}
          <MenuSection>
            <MenuItem
              icon={DownloadSimpleIcon}
              label={t.m.transfer.export}
              onPress={() => {
                setMoreOpen(false);
                p.onExport();
              }}
            />
          </MenuSection>
        </View>
        {/* About the baseline, not a choice: it sits beside the menu, not in it. */}
        <Text variant="caption" tone="muted" style={{ paddingHorizontal: space[2], paddingVertical: space[2] }}>
          {baseline
            ? interpolate(t.m.plan.baselineInfo, { date: formatDate(t.locale, baseline.savedOn, 'medium'), name: baseline.savedBy ?? t.m.task.someone })
            : t.m.plan.noBaseline}
        </Text>
      </Popover>
    </Material>
  );
}
