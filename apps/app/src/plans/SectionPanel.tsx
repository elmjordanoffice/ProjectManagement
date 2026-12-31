/**
 * One section of a plan opened to be changed: every line a field with the clauses it stands on, its place and the way to
 * take it out. What is typed is saved as it is typed, as on the sheet itself, so there is nothing to confirm.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { isIsoDate, LIMITS, type ColumnDef, type EntryCheck, type EntryOrigin, type ListItem, type PlanRef, type SectionValue, type TableRow } from '@almodeer/domain';
import { clauseLabel, dueDayText, formatDate, interpolate, type Locale, planPageWords } from '@almodeer/i18n';
import { Act, Acts, ChangedMeanwhile, DayField, Field, NotSaved, Panel, Second, useLanding, useLook, useTell, Words } from '../kit';
import { parseDay } from '../lib/dates';
import { Named } from '../documents/FileFields';
import { newId } from './data';
import { twoDays, type TwoDays } from './marks';
import { sectionWordsIn, type PlanPart } from './parts';
import { CitesList, useCites } from './sheet/Cites';
import { newItem } from './sheet/Lines';
import { useTakeOut } from './useTakeOut';
import { useOnSheet } from './sheet/onSheet';
import type { Desk } from './usePlan';

export interface OpenSection {
  part: PlanPart;
  /** The line that the way here was about, and what of it is asked for. */
  entryId?: string | null;
  column?: string;
}

function moved<T>(list: readonly T[], at: number): T[] {
  const next = [...list];
  [next[at - 1], next[at]] = [next[at]!, next[at - 1]!];
  return next;
}

export function SectionPanel({ open: { part, entryId = null, column }, title, why, onClose }: { open: OpenSection; title: string; why: (error: unknown) => string; onClose: () => void }) {
  const { locale } = useLook();
  const { desk } = useOnSheet();
  const w = planPageWords(locale);
  const { kind } = desk.page;
  const { failed, saving } = desk.written;
  const several = part.defs.length > 1;
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={title}
      foot={
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 6 }}>
            <Second onPress={onClose}>{w.edit.done}</Second>
            {failed ? (
              <Act onPress={() => void desk.flush()}>{w.saveAgain}</Act>
            ) : (
              <Words as="note" tone="mute">
                {saving ? w.saving : w.saves}
              </Words>
            )}
          </View>
          {failed ? <NotSaved error={failed} why={why(failed)} /> : null}
        </>
      }
    >
      <View style={{ rowGap: 28 }}>
        {part.defs.map((def) => {
          const value = desk.content.sections[def.key];
          const words = sectionWordsIn(locale, kind, def.key);
          if (!value) return null;
          const form = <Form section={def.key} title={several ? words.title : title} columns={def.block === 'table' ? def.columns : []} names={words.columns ?? {}} value={value} entryId={entryId} column={column} />;
          return (
            <View key={def.key} style={{ rowGap: 16 }}>
              <Meanwhile section={def.key} title={words.title} />
              {several ? (
                <Named title={words.title} note={words.why}>
                  {form}
                </Named>
              ) : (
                <>
                  <Words as="note" tone="mute">
                    {words.why}
                  </Words>
                  {form}
                </>
              )}
            </View>
          );
        })}
      </View>
    </Panel>
  );
}

/** Of two people's words for a section, the lines that differ. */
function lines(locale: Locale, value: SectionValue): string[] {
  switch (value.block) {
    case 'text':
      return [value.text];
    case 'list':
      return value.items.map((i) => i.text);
    case 'table':
      return value.rows.map((r) => Object.values(r.cells).filter(Boolean).join(locale === 'ar' ? '، ' : ', '));
    case 'matrix':
      return value.rows.map((r) => r.activity);
  }
}

/** Someone else saved the same section while this person was writing in it. Both stand until one is kept. */
export function BothStand({ of: { written: { meanwhile }, keep }, section, title }: { of: Pick<Desk, 'written' | 'keep'>; section: string; title: string }) {
  const { locale } = useLook();
  if (meanwhile?.section !== section) return null;
  const [theirs, yours] = [lines(locale, meanwhile.theirs), lines(locale, meanwhile.yours)];
  const own = (of: string[], other: string[]) => of.filter((l) => !other.includes(l)).join('\n') || planPageWords(locale).sheet.empty;
  return (
    <View style={{ marginBottom: 16, rowGap: 8 }}>
      <Words as="note" tone="mute">
        {interpolate(planPageWords(locale).edit.meanwhile, { section: title })}
      </Words>
      <ChangedMeanwhile who={null} theirs={own(theirs, yours)} yours={own(yours, theirs)} onKeep={keep} />
    </View>
  );
}

export const Meanwhile = (of: { section: string; title: string }) => <BothStand of={useOnSheet().desk} {...of} />;

interface FormProps {
  section: string;
  title: string;
  columns: readonly ColumnDef[];
  names: Record<string, string>;
  value: SectionValue;
  entryId: string | null;
  column: string | undefined;
}

function Form({ section, title, columns, names, value, entryId, column }: FormProps) {
  const { locale } = useLook();
  const { desk } = useOnSheet();
  const land = useLanding();
  const tell = useTell();
  const w = planPageWords(locale).edit;
  const takeOut = useTakeOut(desk);
  const [added, setAdded] = useState<string | null>(null);
  if (value.block === 'text') {
    return (
      <View style={{ rowGap: 8 }}>
        <Field label={title} unlabelled kind="lines" focused value={value.text} onChange={(text) => desk.write(section, { ...value, text: text.slice(0, LIMITS.text) })} />
        <From refs={value.refs} origin={value.origin} check={value.check} why={value.why} />
      </View>
    );
  }
  if (value.block === 'matrix') return null;
  const isList = value.block === 'list';
  const entries: readonly (ListItem | TableRow)[] = isList ? value.items : value.rows;
  const write = (next: readonly (ListItem | TableRow)[]) => desk.write(section, isList ? { block: 'list', items: next as ListItem[] } : { block: 'table', rows: next as TableRow[] });
  const add = () => {
    const next = isList ? newItem() : { id: newId(), cells: Object.fromEntries(columns.map((c) => [c.key, ''])), origin: 'manager' as const, refs: [], why: null, check: null };
    setAdded(next.id);
    write([...entries, next]);
  };
  const first = entryId ?? (added ? null : entries[0]?.id);
  return (
    <View style={{ rowGap: isList ? 20 : 28 }}>
      <View role="list" style={{ rowGap: isList ? 20 : 28 }}>
        {entries.map((entry, i) => {
          const name = interpolate(w.line, { section: title, number: String(i + 1) });
          const here = added ? added === entry.id : first === entry.id;
          const put = (next: ListItem | TableRow) => write(entries.map((e) => (e.id === entry.id ? next : e)));
          return (
            <View key={entry.id} role="listitem" aria-label={name} style={{ rowGap: 8 }}>
              {'text' in entry ? (
                <Field label={name} unlabelled kind="lines" focused={here} value={entry.text} onChange={(text) => put({ ...entry, text: text.slice(0, LIMITS.item) })} />
              ) : (
                columns.map((c, at) => (
                  <Cell key={c.key} column={c} label={names[c.key] ?? c.key} focused={here && (column ? column === c.key : at === 0)} value={entry.cells[c.key] ?? ''} two={twoDays(desk.page.marks, section, entry, c.key)} onChange={(said) => put({ ...entry, cells: { ...entry.cells, [c.key]: said } })} />
                ))
              )}
              <From refs={entry.refs} origin={entry.origin} check={entry.check} why={entry.why}>
                {i ? (
                  <Act small said={`${w.up}: ${name}`} landing={`up:${entry.id}`} onPress={() => (write(moved(entries, i)), tell(w.moved))}>
                    {w.up}
                  </Act>
                ) : null}
                <Act
                  small
                  said={`${w.out}: ${name}`}
                  landing={`out:${entry.id}`}
                  onPress={() => {
                    takeOut(section, entry.id, interpolate(w.took, { section: title, number: String(i + 1) }));
                    land(entries.length > 1 ? `out:${(entries[i + 1] ?? entries[i - 1]!).id}` : `add:${section}`);
                  }}
                >
                  {w.out}
                </Act>
              </From>
            </View>
          );
        })}
      </View>
      {entries.length < LIMITS.entries ? (
        <Acts>
          <Act small onPress={add} landing={`add:${section}`}>
            {w.add}
          </Act>
        </Acts>
      ) : null}
    </View>
  );
}

/** Under a line: the clauses it stands on, or whose words it is, then what can be done with it, and Deputy's reason for it. */
function From({ refs, origin, check, why, children }: { refs: readonly PlanRef[]; origin: EntryOrigin; check: EntryCheck | null; why: string | null; children?: ReactNode }) {
  const { m } = useLook();
  const cites = useCites()(refs);
  return (
    <View style={{ rowGap: 2 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 6 }}>
        {cites.length ? (
          <CitesList refs={refs} across />
        ) : (
          <Words as="small" tone="mute">
            {m.plans.origins[origin]}
          </Words>
        )}
        {children ? <View style={{ flexDirection: 'row', columnGap: 16, marginStart: 'auto' }}>{children}</View> : null}
      </View>
      {check ? (
        <Words as="note" weight="600">
          {m.planChecks[check]}
        </Words>
      ) : null}
      {why ? (
        <Words as="note" tone="mute" record="whole" balance={false}>
          {why}
        </Words>
      ) : null}
    </View>
  );
}

/** "15 June 2027 (Clause 4.3)". */
const givenOn = (locale: Locale, on: string, source: string | null) => (source ? `${formatDate(locale, on, 'long')} (${clauseLabel(locale, source)})` : formatDate(locale, on, 'long'));

function Cell({ column, label, value, two, focused, onChange }: { column: ColumnDef; label: string; value: string; two: TwoDays | null; focused: boolean; onChange: (said: string) => void }) {
  const { locale } = useLook();
  const [typed, setTyped] = useState(() => (two ? dueDayText(locale, two.due, two.other.date, 'medium') : isIsoDate(value) ? formatDate(locale, value) : value));
  if (column.type === 'date') {
    return (
      <DayField
        label={label}
        value={typed}
        onChange={(said) => {
          setTyped(said);
          // Until it reads as one day the plan keeps the day it had.
          const day = said.trim() ? parseDay(said) : '';
          if (day !== null) onChange(day);
        }}
      />
    );
  }
  if (column.type === 'when') {
    // The contract may count a day without naming it, so what isn't one day stays as it is typed.
    return (
      <Field
        label={label}
        help={two ? interpolate(planPageWords(locale).edit.twoDays, { first: givenOn(locale, two.due, two.source), second: givenOn(locale, two.other.date, two.other.source) }) : undefined}
        focused={focused}
        value={typed}
        onChange={(said) => {
          setTyped(said.slice(0, LIMITS.cell));
          onChange(parseDay(said) ?? said.slice(0, LIMITS.cell));
        }}
      />
    );
  }
  const long = column.type === 'longText';
  return <Field label={label} kind={long ? 'lines' : 'text'} focused={focused} value={value} onChange={(said) => onChange(said.slice(0, long ? LIMITS.longCell : LIMITS.cell))} />;
}
