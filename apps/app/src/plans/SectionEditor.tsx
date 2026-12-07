import { useRef, useState } from 'react';
import { View } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { interpolate } from '@almodeer/i18n';
import {
  isIsoDate,
  LEVELS,
  LIMITS,
  RACI,
  type ColumnDef,
  type ListItem,
  type MatrixRow,
  type PlanKind,
  type RaciLetter,
  type SectionDef,
  type SectionValue,
  type TableRow,
} from '@almodeer/domain';
import { useTheme } from '../theme/ThemeProvider';
import { Button, IconButton, Press, Segmented, Sheet, Text, TextField, type PressRef } from '../ui';
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, TrashIcon } from '../ui/icons';
import { newId, type PlanPerson } from './data';
import { Notice } from './Bits';
import { sectionWords } from './Sections';

const blankEntry = { origin: 'manager' as const, refs: [], why: null, check: null };

function move<T>(list: T[], at: number, delta: number): T[] {
  const to = at + delta;
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[at], next[to]] = [next[to]!, next[at]!];
  return next;
}

/** Up, down and remove for one entry of a list, table or matrix. */
function EntryTools({ index, count, name, onMove, onRemove }: { index: number; count: number; name: string; onMove: (delta: number) => void; onRemove: () => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      <IconButton icon={ArrowUpIcon} label={`${t.m.plans.moveUp}: ${name}`} onPress={() => onMove(-1)} disabled={index === 0} />
      <IconButton icon={ArrowDownIcon} label={`${t.m.plans.moveDown}: ${name}`} onPress={() => onMove(1)} disabled={index === count - 1} />
      <IconButton icon={TrashIcon} label={interpolate(t.m.plans.removeLabel, { name })} onPress={onRemove} />
    </View>
  );
}

/** One letter, or none, for a person on an activity: a radio group whose options say the letter's name. */
function LetterPicker({ label, value, onChange }: { label: string; value: RaciLetter | undefined; onChange: (letter: RaciLetter | undefined) => void }) {
  const t = useTheme();
  const options: (RaciLetter | 'none')[] = ['none', ...RACI];
  const current = value ?? 'none';
  const refs = useRef<(PressRef | null)[]>([]);
  const choose = (at: number) => {
    const next = options[(at + options.length) % options.length]!;
    onChange(next === 'none' ? undefined : next);
    refs.current[(at + options.length) % options.length]?.focus();
  };
  return (
    <View role="radiogroup" aria-label={label} style={{ flexDirection: 'row', gap: 4, flexWrap: 'wrap' }}>
      {options.map((o, i) => {
        const selected = o === current;
        return (
          <Press
            key={o}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="radio"
            aria-checked={selected}
            aria-label={o === 'none' ? t.m.plans.noLetter : t.m.plans.raci[o].name}
            tabIndex={selected ? 0 : -1}
            onPress={() => onChange(o === 'none' ? undefined : o)}
            onKeyDown={(e: { nativeEvent: { key: string }; preventDefault?: () => void }) => {
              const k = e.nativeEvent.key;
              const forward = t.isRTL ? 'ArrowLeft' : 'ArrowRight';
              const backward = t.isRTL ? 'ArrowRight' : 'ArrowLeft';
              if (k === forward || k === 'ArrowDown') {
                e.preventDefault?.();
                choose(i + 1);
              } else if (k === backward || k === 'ArrowUp') {
                e.preventDefault?.();
                choose(i - 1);
              }
            }}
            style={({ hovered }) => ({
              minWidth: t.layout === 'phone' ? 44 : 32,
              height: t.layout === 'phone' ? 44 : 32,
              paddingHorizontal: space[2],
              borderRadius: radius.pill,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              // Choosing no letter is quiet: a filled chip, not the ink of a chosen letter.
              borderColor: selected && o !== 'none' ? t.c.ink : selected ? 'transparent' : t.c.controlLine,
              backgroundColor: selected ? (o === 'none' ? t.c.fill : t.c.button) : hovered ? t.c.surface : 'transparent',
            })}
          >
            <Text variant="footnote" weight="600" tone={selected && o !== 'none' ? 'onButton' : 'primary'}>
              {o === 'none' ? '–' : t.m.plans.raci[o].short}
            </Text>
          </Press>
        );
      })}
    </View>
  );
}

function ListForm({ items, onChange }: { items: ListItem[]; onChange: (items: ListItem[]) => void }) {
  const t = useTheme();
  return (
    <View style={{ gap: space[4] }}>
      {items.map((item, i) => {
        const name = interpolate(t.m.plans.itemLabel, { number: i + 1 });
        return (
          <View key={item.id} style={{ gap: space[2] }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text variant="footnote" weight="600" style={{ flex: 1 }}>
                {name}
              </Text>
              <EntryTools
                index={i}
                count={items.length}
                name={name}
                onMove={(d) => onChange(move(items, i, d))}
                onRemove={() => onChange(items.filter((x) => x.id !== item.id))}
              />
            </View>
            <TextField
              label={name}
              labelHidden
              value={item.text}
              onChangeText={(text) => onChange(items.map((x) => (x.id === item.id ? { ...x, text } : x)))}
              multiline
              maxLength={LIMITS.item}
            />
          </View>
        );
      })}
      <View style={{ alignSelf: 'flex-start' }}>
        <Button label={t.m.plans.addItem} icon={PlusIcon} onPress={() => onChange([...items, { id: newId(), text: '', ...blankEntry }])} />
      </View>
    </View>
  );
}

/** A table cell as a form field: words, a level, or a date written as 2027-06-15. */
function CellField({ column, label, value, onChange }: { column: ColumnDef; label: string; value: string; onChange: (v: string) => void }) {
  const t = useTheme();
  if (column.type === 'level') {
    return (
      <View style={{ gap: 6 }}>
        <Text variant="footnote" weight="600">
          {label}
        </Text>
        <Segmented
          label={label}
          value={value}
          onChange={onChange}
          segments={[{ value: '', label: t.m.plans.notSet }, ...LEVELS.map((l) => ({ value: l as string, label: t.m.plans.levels[l] }))]}
        />
      </View>
    );
  }
  const badDate = column.type === 'date' && value !== '' && !isIsoDate(value);
  return (
    <TextField
      label={label}
      value={value}
      onChangeText={onChange}
      multiline={column.type === 'longText'}
      maxLength={column.type === 'longText' ? LIMITS.longCell : LIMITS.cell}
      help={column.type === 'date' ? t.m.plans.dateHelp : undefined}
      error={badDate ? t.m.plans.dateHelp : null}
      inputMode={column.type === 'date' ? 'numeric' : undefined}
    />
  );
}

function TableForm({ rows, columns, names, onChange }: { rows: TableRow[]; columns: readonly ColumnDef[]; names: Record<string, string>; onChange: (rows: TableRow[]) => void }) {
  const t = useTheme();
  const blankRow = (): TableRow => ({ id: newId(), cells: Object.fromEntries(columns.map((c) => [c.key, ''])), ...blankEntry });
  return (
    <View style={{ gap: space[4] }}>
      {rows.map((row, i) => {
        const name = interpolate(t.m.plans.rowLabel, { number: i + 1 });
        return (
          <View key={row.id} role="group" aria-label={name} style={{ gap: space[3], padding: space[4], borderRadius: radius.m, borderWidth: 1, borderColor: t.c.cardEdge }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text variant="footnote" weight="600" style={{ flex: 1 }}>
                {name}
              </Text>
              <EntryTools index={i} count={rows.length} name={name} onMove={(d) => onChange(move(rows, i, d))} onRemove={() => onChange(rows.filter((x) => x.id !== row.id))} />
            </View>
            {columns.map((c) => (
              <CellField
                key={c.key}
                column={c}
                label={names[c.key] ?? c.key}
                value={row.cells[c.key] ?? ''}
                onChange={(v) => onChange(rows.map((x) => (x.id === row.id ? { ...x, cells: { ...x.cells, [c.key]: v } } : x)))}
              />
            ))}
          </View>
        );
      })}
      <View style={{ alignSelf: 'flex-start' }}>
        <Button label={t.m.plans.addRow} icon={PlusIcon} onPress={() => onChange([...rows, blankRow()])} />
      </View>
    </View>
  );
}

type MatrixValue = Extract<SectionValue, { block: 'matrix' }>;

function MatrixForm({ value, people, onChange }: { value: MatrixValue; people: PlanPerson[]; onChange: (v: MatrixValue) => void }) {
  const t = useTheme();
  const [adding, setAdding] = useState(false);
  const inColumns = new Set(value.columns.map((c) => c.personId).filter(Boolean));
  const addable = people.filter((p) => !inColumns.has(p.id));
  const setRows = (rows: MatrixRow[]) => onChange({ ...value, rows });
  return (
    <View style={{ gap: space[5] }}>
      <View style={{ gap: space[2] }}>
        <Text variant="footnote" weight="600">
          {t.m.plans.matrixColumns}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          {value.columns.map((c) => (
            <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 2, paddingStart: space[3], borderRadius: radius.pill, backgroundColor: t.c.fill }}>
              <Text variant="footnote" autoDirection>
                {c.name}
              </Text>
              <IconButton
                icon={TrashIcon}
                label={interpolate(t.m.plans.removeLabel, { name: c.name })}
                onPress={() =>
                  onChange({
                    columns: value.columns.filter((x) => x.id !== c.id),
                    rows: value.rows.map((r) => ({ ...r, cells: Object.fromEntries(Object.entries(r.cells).filter(([k]) => k !== c.id)) })),
                    block: 'matrix',
                  })
                }
              />
            </View>
          ))}
          <Button label={t.m.plans.addPerson} icon={PlusIcon} size="small" onPress={() => setAdding((a) => !a)} aria-expanded={adding} />
        </View>
        {adding ? (
          addable.length === 0 ? (
            <Text variant="footnote" tone="muted">
              {t.m.plans.noOneToAdd}
            </Text>
          ) : (
            <View role="group" aria-label={t.m.plans.choosePerson} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
              {addable.map((p) => (
                <Button
                  key={p.id}
                  label={p.name}
                  size="small"
                  variant="quiet"
                  icon={PlusIcon}
                  onPress={() => {
                    onChange({ ...value, columns: [...value.columns, { id: newId(), name: p.name, personId: p.id }] });
                    setAdding(false);
                  }}
                />
              ))}
            </View>
          )
        ) : null}
      </View>
      {value.rows.map((row, i) => {
        const name = row.activity.trim() || interpolate(t.m.plans.rowLabel, { number: i + 1 });
        return (
          <View key={row.id} role="group" aria-label={name} style={{ gap: space[3], padding: space[4], borderRadius: radius.m, borderWidth: 1, borderColor: t.c.cardEdge }}>
            {/* The row's tools sit on a line of their own, as in a table, so the activity has the full width. */}
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text variant="footnote" weight="600" style={{ flex: 1 }}>
                {interpolate(t.m.plans.rowLabel, { number: i + 1 })}
              </Text>
              <EntryTools index={i} count={value.rows.length} name={name} onMove={(d) => setRows(move(value.rows, i, d))} onRemove={() => setRows(value.rows.filter((x) => x.id !== row.id))} />
            </View>
            <TextField
              label={t.m.plans.activity}
              value={row.activity}
              onChangeText={(activity) => setRows(value.rows.map((x) => (x.id === row.id ? { ...x, activity } : x)))}
              maxLength={LIMITS.cell}
            />
            {value.columns.map((c) => (
              <View key={c.id} style={{ flexDirection: t.layout === 'phone' ? 'column' : 'row', alignItems: t.layout === 'phone' ? 'stretch' : 'center', gap: space[2] }}>
                <Text variant="body" autoDirection style={{ flex: t.layout === 'phone' ? undefined : 1 }}>
                  {c.name}
                </Text>
                <LetterPicker
                  label={interpolate(t.m.plans.chooseLetter, { person: c.name, activity: name })}
                  value={row.cells[c.id]}
                  onChange={(letter) =>
                    setRows(
                      value.rows.map((x) => {
                        if (x.id !== row.id) return x;
                        const cells = { ...x.cells };
                        if (letter) cells[c.id] = letter;
                        else delete cells[c.id];
                        return { ...x, cells };
                      }),
                    )
                  }
                />
              </View>
            ))}
          </View>
        );
      })}
      <View style={{ alignSelf: 'flex-start' }}>
        <Button label={t.m.plans.addRow} icon={PlusIcon} onPress={() => setRows([...value.rows, { id: newId(), activity: '', cells: {}, ...blankEntry }])} />
      </View>
    </View>
  );
}

/** Drops entries left empty, so the server gets only what the manager wrote. */
function tidy(value: SectionValue): SectionValue {
  switch (value.block) {
    case 'text':
      return value;
    case 'list':
      return { ...value, items: value.items.filter((i) => i.text.trim() !== '') };
    case 'table':
      return { ...value, rows: value.rows.filter((r) => Object.values(r.cells).some((c) => c.trim() !== '')) };
    case 'matrix':
      return { ...value, rows: value.rows.filter((r) => r.activity.trim() !== '') };
  }
}

function hasBadDate(def: SectionDef, value: SectionValue): boolean {
  if (def.block !== 'table' || value.block !== 'table') return false;
  const dates = def.columns.filter((c) => c.type === 'date').map((c) => c.key);
  return value.rows.some((r) => dates.some((k) => (r.cells[k] ?? '') !== '' && !isIsoDate(r.cells[k]!)));
}

const sameValue = (a: SectionValue, b: SectionValue) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Editing one section of a draft. An entry the manager changes or adds becomes theirs. The plan page
 * refreshes live, so a co-manager can save this section while it is open: the manager's typing is
 * kept, and they are told, so they choose between saving over it and starting from what was saved.
 */
export function SectionEditor({
  kind,
  def,
  value,
  people,
  busy,
  error,
  onClose,
  onSave,
}: {
  kind: PlanKind;
  def: SectionDef | null;
  value: SectionValue | null;
  people: PlanPerson[];
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (value: SectionValue) => void;
}) {
  const t = useTheme();
  const phone = t.layout === 'phone';
  const [working, setWorking] = useState<SectionValue | null>(value);
  // The saved section the working copy started from, and the section it is for.
  const [base, setBase] = useState<SectionValue | null>(value);
  const [openFor, setOpenFor] = useState<string | null>(def?.key ?? null);
  const startFrom = (saved: SectionValue | null) => {
    setWorking(saved);
    setBase(saved);
  };
  if ((def?.key ?? null) !== openFor) {
    setOpenFor(def?.key ?? null);
    startFrom(value);
  }
  const changedElsewhere = value !== null && base !== null && !sameValue(value, base);
  const words = def ? sectionWords(t.m, kind, def.key) : null;
  const blocked = def && working ? hasBadDate(def, working) : false;
  return (
    <Sheet
      open={def !== null && working !== null}
      onClose={onClose}
      title={words ? interpolate(t.m.plans.editSection, { section: words.title }) : ''}
      description={words?.why}
      width={def?.block === 'table' || def?.block === 'matrix' ? 760 : 600}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={t.m.plans.save} variant="primary" onPress={() => working && onSave(tidy(working))} loading={busy} disabled={blocked} block={phone} />
        </>
      }
    >
      {/* A live region that is there from the start, so a screen reader announces a warning that
          arrives while the manager is typing, such as the co-manager saving this section. While it
          is empty, its negative margin takes back the sheet's gap, so the fields do not move down. */}
      <View role="status" aria-live="polite" accessibilityLiveRegion="polite" style={{ gap: space[4], marginBottom: error || changedElsewhere ? 0 : -space[4] }}>
        {error ? <Notice tone="warning">{error}</Notice> : null}
        {changedElsewhere ? (
          <Notice tone="warning" action={<Button label={t.m.plans.startFromSaved} size="small" onPress={() => startFrom(value)} />}>
            {t.m.plans.sectionChangedElsewhere}
          </Notice>
        ) : null}
      </View>
      {def && working && words ? (
        working.block === 'text' ? (
          <TextField label={words.title} value={working.text} onChangeText={(text) => setWorking({ ...working, text })} multiline maxLength={LIMITS.text} />
        ) : working.block === 'list' ? (
          <ListForm items={working.items} onChange={(items) => setWorking({ ...working, items })} />
        ) : working.block === 'table' && def.block === 'table' ? (
          <TableForm rows={working.rows} columns={def.columns} names={words.columns ?? {}} onChange={(rows) => setWorking({ ...working, rows })} />
        ) : working.block === 'matrix' ? (
          <MatrixForm value={working} people={people} onChange={setWorking} />
        ) : null
      ) : null}
    </Sheet>
  );
}
