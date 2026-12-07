/**
 * The one filter bar of All tasks, the Board and the Commitments list (UX-45): Person (several at
 * once), Party, Phase, Status and Due as menus, and four switches (Late, Critical, Waiting, At
 * risk) that combine. Saved views sit under it as a row of shortcuts. On a phone there is no row of
 * chips to scroll (docs/redesign.md section 4, rule 3): the filters are a sheet opened from a button
 * in the navigation bar, each a row of an inset grouped list, and what they keep is said under the
 * page's views with a way to clear them.
 */
import { forwardRef, useRef, useState, type ReactNode, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import { interpolate, pluralise } from '@almodeer/i18n';
import { corner, radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Icon, IconButton, MenuItem, MenuSection, Popover, Press, Sheet, Switch, Text, TextField, useBarActions, useToast, type PressRef } from '../ui';
import { BookmarkSimpleIcon, CaretDownIcon, CaretRightIcon, CheckIcon, FunnelIcon, XIcon } from '../ui/icons';
import type { PlanSnapshot } from '../plan/data';
import { joinList } from '../plan/format';
import { activeCount, DUE_WINDOWS, GROUPINGS, NOBODY, NO_FILTERS, sameFilters, STATUSES, SWITCHES, type Filters } from './filters';
import type { SavedView } from './useFilters';

/** What the menus offer, in the plan's own order: people are never ranked. */
export interface FilterChoices {
  people: { id: string; name: string; partyName: string }[];
  parties: { id: string; name: string }[];
  phases: { id: string; name: string }[];
  myPersonId: string | null;
  /** Offer "No one assigned": a commitment always has an owner, a task may not. */
  nobody: boolean;
  /** Offer Status: the Board's columns already are the status. */
  status: boolean;
  /** Offer the Board's rows. */
  group: boolean;
}

export function filterChoices(
  snapshot: Pick<PlanSnapshot, 'people' | 'parties' | 'tasks' | 'myPersonId'>,
  offer: Pick<FilterChoices, 'nobody' | 'status' | 'group'>,
): FilterChoices {
  return {
    people: snapshot.people.map((p) => ({ id: p.id, name: p.name, partyName: p.partyName })),
    parties: snapshot.parties.map((p) => ({ id: p.id, name: p.name })),
    phases: snapshot.tasks.filter((x) => x.parentId === null && x.summary).map((x) => ({ id: x.id, name: x.name })),
    myPersonId: snapshot.myPersonId,
    ...offer,
  };
}

type MenuName = 'people' | 'party' | 'phase' | 'status' | 'due' | 'group' | 'save';

export function FilterBar({
  choices,
  filters,
  onChange,
  saved,
  onSave,
  onRemove,
  shown,
  total,
}: {
  choices: FilterChoices;
  filters: Filters;
  onChange: (next: Filters) => void;
  saved: SavedView[];
  onSave: (name: string) => void;
  onRemove: (name: string) => void;
  /** How many items the filter keeps, of how many there are. */
  shown: number;
  total: number;
}) {
  const t = useTheme();
  const f = t.m.find.filters;
  const phone = t.layout === 'phone';
  // A small button is 32 points high; on a phone every control here is a full 44-point target.
  const size = phone ? 'regular' : 'small';
  const [open, setOpen] = useState<MenuName | null>(null);
  const refs = {
    people: useRef<PressRef>(null),
    party: useRef<PressRef>(null),
    phase: useRef<PressRef>(null),
    status: useRef<PressRef>(null),
    due: useRef<PressRef>(null),
    group: useRef<PressRef>(null),
    save: useRef<PressRef>(null),
  };
  const close = () => setOpen(null);
  const change = (next: Partial<Filters>) => onChange({ ...filters, ...next });
  const count = activeCount(filters);
  // On a phone the filters are a sheet, opened from the navigation bar.
  const [sheet, setSheet] = useState(false);
  const inBar = useBarActions(phone ? [{ key: 'filters', label: count > 0 ? pluralise(t.locale, f.on, count) : f.label, icon: FunnelIcon, onPress: () => setSheet(true) }] : null);
  const nameOf = new Map(choices.people.map((p) => [p.id, p.name]));
  const personLabel = (id: string) => (id === NOBODY ? f.nobody : id === choices.myPersonId ? interpolate(f.you, { name: nameOf.get(id) ?? '' }) : (nameOf.get(id) ?? ''));
  // A person chosen who has since left the project still narrows the list, so is still named.
  const people = filters.people.filter((id) => id === NOBODY || nameOf.has(id));
  const peopleLabel =
    people.length === 0 ? f.person : people.length === 1 ? interpolate(f.onePerson, { name: personLabel(people[0]!) }) : pluralise(t.locale, f.somePeople, people.length);
  const partyName = choices.parties.find((p) => p.id === filters.party)?.name;
  const phaseName = choices.phases.find((p) => p.id === filters.phase)?.name;
  // The work bar's parts a list was opened from: offered only once chosen there, and cleared here like any filter.
  const workLabel = filters.work.length > 0 ? interpolate(f.workPart, { parts: joinList(t.locale, filters.work.map((k) => f.parts[k])) }) : null;
  // People in their parties, in the plan's order of parties.
  const sections = [...new Set(choices.people.map((p) => p.partyName))].map((party) => ({ party, people: choices.people.filter((p) => p.partyName === party) }));

  const single = <T extends string>(name: MenuName, title: string, options: { value: T | null; label: string }[], current: T | null, pick: (value: T | null) => void) => (
    <Popover open={open === name} onClose={close} anchor={refs[name]} label={title} width={260}>
      <View role="menu" aria-label={title}>
        <MenuSection title={title}>
          {options.map((o) => (
            <MenuItem
              key={o.value ?? 'any'}
              label={o.label}
              checked={current === o.value}
              onPress={() => {
                close();
                pick(o.value);
              }}
            />
          ))}
        </MenuSection>
      </View>
    </Popover>
  );

  const controls: ReactNode[] = [
    <MenuButton key="people" ref={refs.people} label={peopleLabel} active={people.length > 0} expanded={open === 'people'} onPress={() => setOpen('people')} />,
    choices.parties.length > 1 ? (
      <MenuButton
        key="party"
        ref={refs.party}
        label={partyName ? interpolate(f.oneParty, { name: partyName }) : f.party}
        active={!!partyName}
        expanded={open === 'party'}
        onPress={() => setOpen('party')}
      />
    ) : null,
    choices.phases.length > 0 ? (
      <MenuButton
        key="phase"
        ref={refs.phase}
        label={phaseName ? interpolate(f.onePhase, { name: phaseName }) : f.phase}
        active={!!phaseName}
        expanded={open === 'phase'}
        onPress={() => setOpen('phase')}
      />
    ) : null,
    choices.status ? (
      <MenuButton
        key="status"
        ref={refs.status}
        label={filters.status ? interpolate(f.oneStatus, { name: t.m.task.statuses[filters.status] }) : f.status}
        active={!!filters.status}
        expanded={open === 'status'}
        onPress={() => setOpen('status')}
      />
    ) : null,
    <MenuButton
      key="due"
      ref={refs.due}
      label={filters.due ? interpolate(f.oneDue, { name: f.windows[filters.due] }) : f.due}
      active={!!filters.due}
      expanded={open === 'due'}
      onPress={() => setOpen('due')}
    />,
    ...SWITCHES.map((s) => (
      <SwitchChip
        key={s}
        label={t.m.tasks.filters[s]}
        on={filters.switches.includes(s)}
        onPress={() => change({ switches: filters.switches.includes(s) ? filters.switches.filter((x) => x !== s) : [...filters.switches, s] })}
      />
    )),
    workLabel ? <SwitchChip key="work" label={workLabel} on onPress={() => change({ work: [] })} /> : null,
    choices.group ? (
      <MenuButton
        key="group"
        ref={refs.group}
        label={filters.group ? `${f.groupBy}: ${f.groups[filters.group]}` : f.groupBy}
        active={false}
        expanded={open === 'group'}
        onPress={() => setOpen('group')}
      />
    ) : null,
    count > 0 ? <Button key="clear" label={f.clear} variant="quiet" size={size} icon={XIcon} onPress={() => onChange({ ...NO_FILTERS, group: filters.group })} /> : null,
    <Button
      key="save"
      ref={refs.save}
      label={f.save}
      variant="quiet"
      size={size}
      icon={BookmarkSimpleIcon}
      aria-haspopup="dialog"
      disabled={sameFilters(filters, NO_FILTERS)}
      onPress={() => setOpen('save')}
    />,
  ].filter(Boolean);

  const row = (
    <View role="group" aria-label={f.label} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[1] }}>
      <Icon icon={FunnelIcon} size={16} color={t.c.inkMuted} />
      {controls}
    </View>
  );
  const clear = () => onChange({ ...NO_FILTERS, group: filters.group });
  const groupLabel = filters.group ? f.groups[filters.group] : f.groups.none;

  // The menus each filter opens, wherever its control is: in the bar off a phone, in the sheet on one.
  const menus = (
    <>
      <Popover open={open === 'people'} onClose={close} anchor={refs.people} label={f.person} width={300}>
        <View role="menu" aria-label={f.person}>
          <MenuSection>
            <MenuItem
              label={f.any}
              checked={people.length === 0}
              onPress={() => {
                close();
                change({ people: [] });
              }}
            />
          </MenuSection>
          {sections.map((s) => (
            <MenuSection key={s.party} title={s.party}>
              {s.people.map((p) => (
                <MenuItem
                  key={p.id}
                  multiple
                  label={personLabel(p.id)}
                  checked={filters.people.includes(p.id)}
                  // Several people can be chosen, so the menu stays open; Escape or a tap outside closes it.
                  onPress={() => change({ people: filters.people.includes(p.id) ? filters.people.filter((x) => x !== p.id) : [...filters.people, p.id] })}
                />
              ))}
            </MenuSection>
          ))}
          {choices.nobody ? (
            <MenuSection>
              <MenuItem
                multiple
                label={f.nobody}
                checked={filters.people.includes(NOBODY)}
                onPress={() => change({ people: filters.people.includes(NOBODY) ? filters.people.filter((x) => x !== NOBODY) : [...filters.people, NOBODY] })}
              />
            </MenuSection>
          ) : null}
        </View>
      </Popover>
      {single('party', f.party, [{ value: null, label: f.any }, ...choices.parties.map((p) => ({ value: p.id, label: p.name }))], filters.party, (party) => change({ party }))}
      {single('phase', f.phase, [{ value: null, label: f.any }, ...choices.phases.map((p) => ({ value: p.id, label: p.name }))], filters.phase, (phase) => change({ phase }))}
      {single('status', f.status, [{ value: null, label: f.any }, ...STATUSES.map((s) => ({ value: s, label: t.m.task.statuses[s] }))], filters.status, (status) => change({ status }))}
      {single('due', f.due, [{ value: null, label: f.any }, ...DUE_WINDOWS.map((w) => ({ value: w, label: f.windows[w] }))], filters.due, (due) => change({ due }))}
      {single('group', f.groupBy, [{ value: null, label: f.groups.none }, ...GROUPINGS.map((g) => ({ value: g, label: f.groups[g] }))], filters.group, (group) => change({ group }))}
      <SaveView open={open === 'save'} anchor={refs.save} onClose={close} onSave={onSave} />
    </>
  );
  const sheetPart = (
    <>
      {inBar ? (
        <Sheet open={sheet} onClose={() => setSheet(false)} title={f.label} footer={<Button label={t.m.common.done} variant="primary" block onPress={() => setSheet(false)} />}>
          <SheetGroup label={f.label}>
            <FilterRow ref={refs.people} label={f.person} value={people.length === 0 ? f.any : people.length === 1 ? personLabel(people[0]!) : pluralise(t.locale, f.somePeople, people.length)} onPress={() => setOpen('people')} />
            {choices.parties.length > 1 ? <FilterRow ref={refs.party} label={f.party} value={partyName ?? f.any} onPress={() => setOpen('party')} /> : null}
            {choices.phases.length > 0 ? <FilterRow ref={refs.phase} label={f.phase} value={phaseName ?? f.any} onPress={() => setOpen('phase')} /> : null}
            {choices.status ? <FilterRow ref={refs.status} label={f.status} value={filters.status ? t.m.task.statuses[filters.status] : f.any} onPress={() => setOpen('status')} /> : null}
            <FilterRow ref={refs.due} label={f.due} value={filters.due ? f.windows[filters.due] : f.any} onPress={() => setOpen('due')} />
            {choices.group ? <FilterRow ref={refs.group} label={f.groupBy} value={groupLabel} onPress={() => setOpen('group')} /> : null}
          </SheetGroup>
          <SheetGroup label={f.label}>
            {SWITCHES.map((sw) => (
              <Switch
                key={sw}
                row
                label={t.m.tasks.filters[sw]}
                value={filters.switches.includes(sw)}
                onChange={(on) => change({ switches: on ? [...filters.switches, sw] : filters.switches.filter((x) => x !== sw) })}
              />
            ))}
            {workLabel ? <Switch row label={workLabel} value onChange={(on) => (on ? undefined : change({ work: [] }))} /> : null}
          </SheetGroup>
          {saved.length > 0 ? <SavedViews saved={saved} filters={filters} onApply={onChange} onRemove={onRemove} /> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            <Button ref={refs.save} label={f.save} variant="secondary" icon={BookmarkSimpleIcon} aria-haspopup="dialog" disabled={sameFilters(filters, NO_FILTERS)} onPress={() => setOpen('save')} />
            {count > 0 ? <Button label={f.clear} variant="quiet" icon={XIcon} onPress={clear} /> : null}
          </View>
        </Sheet>
      ) : null}
    </>
  );
  // On a phone with nothing to say under the views, the page keeps no empty row for the filters.
  if (inBar && count === 0) {
    return (
      <>
        {sheetPart}
        {menus}
      </>
    );
  }
  return (
    <View style={{ gap: space[2] }}>
      {inBar ? (
        // On a phone, what the filters keep and a way to clear them, under the page's views.
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <Text variant="footnote" tone="muted" role="status" aria-live="polite" tabular style={{ flex: 1 }}>
            {pluralise(t.locale, f.showing, shown, { total })}
          </Text>
          <Button label={f.clear} variant="quiet" icon={XIcon} onPress={clear} />
        </View>
      ) : (
        row
      )}
      {saved.length > 0 && !inBar ? <SavedViews saved={saved} filters={filters} onApply={onChange} onRemove={onRemove} /> : null}
      {count > 0 && !inBar ? (
        <Text variant="footnote" tone="muted" role="status" aria-live="polite" tabular>
          {pluralise(t.locale, f.showing, shown, { total })}
        </Text>
      ) : null}

      {sheetPart}
      {menus}
    </View>
  );
}

/** A filter that opens a menu. It is filled while it narrows the list, and says what it is set to. */
const MenuButton = forwardRef<PressRef, { label: string; active: boolean; expanded: boolean; onPress: () => void }>(function MenuButton(
  { label, active, expanded, onPress },
  ref,
) {
  const t = useTheme();
  const ink = active ? t.c.onButton : t.c.ink;
  return (
    <Press
      ref={ref}
      role="button"
      aria-label={label}
      aria-haspopup="menu"
      aria-expanded={expanded}
      onPress={onPress}
      style={({ hovered }) => chipStyle(t, active, hovered)}
    >
      <Text variant="footnote" weight={active ? '600' : '500'} style={{ color: ink }} numberOfLines={1}>
        {label}
      </Text>
      <Icon icon={CaretDownIcon} size={12} color={ink} />
    </Press>
  );
});

/** One of the switches; each that is on must hold, so Late and At risk together keep what is both. */
function SwitchChip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  const ink = on ? t.c.onButton : t.c.ink;
  return (
    <Press role="switch" aria-checked={on} aria-label={label} onPress={onPress} style={({ hovered }) => chipStyle(t, on, hovered)}>
      {on ? <Icon icon={CheckIcon} size={12} color={ink} /> : null}
      <Text variant="footnote" weight={on ? '600' : '500'} style={{ color: ink }} numberOfLines={1}>
        {label}
      </Text>
    </Press>
  );
}

function chipStyle(t: ReturnType<typeof useTheme>, on: boolean, hovered: boolean) {
  return {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    minHeight: t.touch ? 44 : 32,
    paddingHorizontal: space[3],
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: on ? t.c.button : t.c.line,
    backgroundColor: on ? t.c.button : hovered ? t.c.fill : 'transparent',
  };
}

/** The saved views as shortcuts: one press shows that view, and the one shown now is marked. */
function SavedViews({ saved, filters, onApply, onRemove }: { saved: SavedView[]; filters: Filters; onApply: (f: Filters) => void; onRemove: (name: string) => void }) {
  const t = useTheme();
  const f = t.m.find.filters;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[1] }}>
      <Text variant="caption" weight="600" tone="muted" style={{ marginEnd: space[1] }}>
        {f.views}
      </Text>
      <View role="list" aria-label={f.views} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>
        {saved.map((v) => {
          const current = sameFilters(v.filters, filters);
          return (
            <View
              key={v.name}
              role="listitem"
              style={{ flexDirection: 'row', alignItems: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: current ? t.c.link : t.c.line, paddingStart: space[1] }}
            >
              <Press
                role="button"
                aria-label={v.name}
                aria-pressed={current}
                onPress={() => onApply(v.filters)}
                style={({ hovered }) => ({
                  minHeight: t.touch ? 44 : 30,
                  justifyContent: 'center',
                  paddingHorizontal: space[2],
                  borderRadius: radius.pill,
                  backgroundColor: hovered ? t.c.fill : 'transparent',
                })}
              >
                <Text variant="footnote" weight={current ? '600' : '500'} style={{ color: current ? t.c.link : t.c.ink }} numberOfLines={1} autoDirection>
                  {v.name}
                </Text>
              </Press>
              <IconButton icon={XIcon} label={interpolate(f.removeView, { name: v.name })} size={t.touch ? 44 : 30} onPress={() => onRemove(v.name)} />
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** Names the filter shown now and keeps it on this device; the note says so, so nobody expects to find it elsewhere. */
function SaveView({ open, anchor, onClose, onSave }: { open: boolean; anchor: RefObject<PressRef | null>; onClose: () => void; onSave: (name: string) => void }) {
  const t = useTheme();
  const f = t.m.find.filters;
  const toast = useToast();
  const [name, setName] = useState('');
  const save = () => {
    const clean = name.trim();
    if (!clean) return;
    onSave(clean);
    toast.success(interpolate(f.saved, { name: clean }));
    setName('');
    onClose();
  };
  return (
    <Popover open={open} onClose={onClose} anchor={anchor} label={f.saveTitle} width={320}>
      <View style={{ gap: space[3], padding: space[2] }}>
        <Text variant="headline" level={2}>
          {f.saveTitle}
        </Text>
        <TextField label={f.name} placeholder={f.namePlaceholder} value={name} onChangeText={setName} autoFocus maxLength={60} onSubmitEditing={save} />
        <Text variant="footnote" tone="muted">
          {f.keptHere}
        </Text>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: space[2] }}>
          <Button label={t.m.common.cancel} variant="secondary" size="small" onPress={onClose} />
          <Button label={f.save} variant="primary" size="small" disabled={!name.trim()} onPress={save} />
        </View>
      </View>
    </Popover>
  );
}

/** A group of the filter sheet's rows, as an iOS inset grouped list draws one, set off from the sheet's own white. */
function SheetGroup({ label, children }: { label: string; children: ReactNode }) {
  const t = useTheme();
  const rows = (Array.isArray(children) ? children : [children]).flat().filter(Boolean);
  return (
    <View role="group" aria-label={label} style={{ borderRadius: radius.m, ...corner, backgroundColor: t.c.surface, overflow: 'hidden' }}>
      {rows.map((row, i) => (
        <View key={i}>
          {i > 0 ? <View aria-hidden style={{ height: StyleSheet.hairlineWidth, marginStart: space[4], backgroundColor: t.c.line }} /> : null}
          {row}
        </View>
      ))}
    </View>
  );
}

/** A filter in the sheet: its name, what it is set to, and the menu it opens. It is named by what it shows. */
const FilterRow = forwardRef<PressRef, { label: string; value: string; onPress: () => void }>(function FilterRow({ label, value, onPress }, ref) {
  const t = useTheme();
  return (
    <Press
      ref={ref}
      role="button"
      aria-haspopup="menu"
      onPress={onPress}
      ring="inner"
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[3],
        minHeight: 44,
        paddingHorizontal: space[4],
        paddingVertical: space[2] + 2,
        backgroundColor: pressed ? t.c.fill : 'transparent',
      })}
    >
      <Text variant="body" style={{ flexShrink: 0 }}>
        {label}
      </Text>
      <View style={{ flex: 1 }} />
      <Text variant="body" tone="muted" numberOfLines={1} autoDirection style={{ flexShrink: 1 }}>
        {value}
      </Text>
      <Icon icon={CaretRightIcon} size={14} weight="bold" directional color={t.c.inkMuted} />
    </Press>
  );
});
