/** The plan's toolbar: the edits a project manager makes most, then how the timeline is shown. */
import { forwardRef, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { formatDate, interpolate } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, Material, MenuItem, MenuSection, Popover, Press, Segmented, Text, type IconComponent, type PressRef } from '../ui';
import {
  ArrowDownIcon,
  ArrowUUpLeftIcon,
  ArrowUpIcon,
  CalendarCheckIcon,
  CrosshairIcon,
  DiamondIcon,
  DotsThreeIcon,
  FlagBannerIcon,
  FunnelIcon,
  LinkSimpleIcon,
  PlusIcon,
  StackIcon,
  TextIndentIcon,
  TextOutdentIcon,
} from '../ui/icons';
import type { PlanFilter, PlanSnapshot } from './data';
import type { Zoom } from './scale';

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
        height: 32,
        minWidth: 32,
        justifyContent: 'center',
        paddingHorizontal: showLabel ? space[3] : 0,
        borderRadius: radius.pill,
        opacity: disabled ? 0.4 : 1,
        backgroundColor: primary || active ? t.c.button : pressed ? t.c.fill : hovered ? t.c.glassHover : 'transparent',
      })}
    >
      <Icon icon={icon} size={18} color={ink} directional={directional} />
      {showLabel ? (
        <Text variant="footnote" weight="600" style={{ color: ink }} numberOfLines={1}>
          {label}
        </Text>
      ) : null}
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
  onToday: () => void;
  onSaveBaseline: () => void;
  onCalendar: () => void;
  compact: boolean;
}

export function Toolbar(p: ToolbarProps) {
  const t = useTheme();
  const showRef = useRef<PressRef>(null);
  const moreRef = useRef<PressRef>(null);
  const [showOpen, setShowOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const selected = p.snapshot.tasks.find((x) => x.id === p.selectedId) ?? null;
  const edit = p.snapshot.canEdit;
  const filters: { value: PlanFilter; label: string }[] = [
    { value: 'all', label: t.m.plan.filterAll },
    ...(p.snapshot.myPersonId ? [{ value: 'mine' as const, label: t.m.plan.filterMine }] : []),
    { value: 'late', label: t.m.plan.filterLate },
    { value: 'critical', label: t.m.plan.filterCritical },
  ];
  const baseline = p.snapshot.baseline;
  const keys = outlineKeys(t.isRTL);

  const group = (children: ReactNode) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>{children}</View>;

  return (
    <Material level={1} borderRadius={radius.pill} variant="floating" style={{ alignSelf: 'flex-start', maxWidth: '100%' }}>
      <View role="toolbar" aria-label={t.m.plan.title} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[1], padding: 4 }}>
        {edit
          ? group(
              <>
                <ToolButton icon={PlusIcon} label={t.m.plan.addTask} showLabel primary onPress={p.onAddTask} shortcut="Insert" />
                <ToolButton icon={DiamondIcon} label={t.m.plan.addMilestone} onPress={p.onAddMilestone} />
                <Gap />
                <ToolButton icon={TextOutdentIcon} label={t.m.plan.outdent} onPress={p.onOutdent} disabled={!selected} directional shortcut={`Alt+Shift+${keys.outdent}`} />
                <ToolButton icon={TextIndentIcon} label={t.m.plan.indent} onPress={p.onIndent} disabled={!selected} directional shortcut={`Alt+Shift+${keys.indent}`} />
                <ToolButton icon={ArrowUpIcon} label={t.m.plan.moveUp} onPress={() => p.onMove('up')} disabled={!selected} shortcut="Alt+Shift+ArrowUp" />
                <ToolButton icon={ArrowDownIcon} label={t.m.plan.moveDown} onPress={() => p.onMove('down')} disabled={!selected} shortcut="Alt+Shift+ArrowDown" />
                <ToolButton
                  icon={LinkSimpleIcon}
                  label={p.linking ? t.m.plan.linkStop : t.m.plan.link}
                  onPress={p.onLink}
                  active={p.linking}
                  disabled={!selected || selected.summary}
                />
                <ToolButton icon={ArrowUUpLeftIcon} label={t.m.plan.undo} onPress={p.onUndo} directional shortcut="Control+Z Meta+Z" />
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
            <ToolButton icon={CrosshairIcon} label={t.m.plan.criticalPath} showLabel={!p.compact} onPress={p.onCritical} active={p.showCritical} />
            <ToolButton icon={StackIcon} label={t.m.plan.baseline} showLabel={!p.compact} onPress={p.onBaseline} active={p.showBaseline} disabled={!baseline} />
            <ToolButton icon={CalendarCheckIcon} label={t.m.plan.today} showLabel={!p.compact} onPress={p.onToday} />
            <ToolButton
              ref={showRef}
              icon={FunnelIcon}
              label={p.filter === 'all' ? t.m.plan.show : (filters.find((f) => f.value === p.filter)?.label ?? t.m.plan.show)}
              showLabel={!p.compact || p.filter !== 'all'}
              active={p.filter !== 'all'}
              haspopup="menu"
              onPress={() => setShowOpen(true)}
            />
            {/* Someone who cannot change the plan finds only the baseline's details here, not a menu. */}
            <ToolButton ref={moreRef} icon={DotsThreeIcon} label={t.m.plan.more} haspopup={edit ? 'menu' : 'dialog'} onPress={() => setMoreOpen(true)} />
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
      <Popover open={moreOpen} onClose={() => setMoreOpen(false)} anchor={moreRef} label={t.m.plan.more} width={300}>
        {edit ? (
          <View role="menu" aria-label={t.m.plan.more}>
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
            </MenuSection>
          </View>
        ) : null}
        {/* About the baseline, not a choice: it sits beside the menu, not in it. */}
        <Text variant="caption" tone="muted" style={{ paddingHorizontal: space[2], paddingVertical: space[2] }}>
          {baseline
            ? interpolate(t.m.plan.baselineInfo, { date: formatDate(t.locale, baseline.savedAt, 'medium', 'local'), name: baseline.savedBy ?? t.m.task.someone })
            : t.m.plan.noBaseline}
        </Text>
      </Popover>
    </Material>
  );
}
