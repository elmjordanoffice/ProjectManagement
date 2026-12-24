/** Columns and limits, for whoever runs the sprints: each column's name and the most it should hold; one more; and taking one away, its items first moved to another of their kind. */
import { useState } from 'react';
import { View } from 'react-native';
import { BOARD_LIMITS, columnsProblems, columnsToMoveTo, type ColumnCategory } from '@almodeer/domain';
import { corners } from '@almodeer/tokens';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { useLook } from '../kit/look';
import { Ground } from '../kit/Ground';
import { Act, Acts, Answers, Field, Go, NotSaved, Panel, PickField, Second } from '../kit/parts';
import { Words } from '../kit/Words';
import { useTRPCClient } from '../lib/trpc';
import { useStands, type Named } from '../registers/Stands';
import { useCorrections, type Correction } from '../registers/useCorrection';
import { useSave, type Column, type Work } from './useWork';

const limitFrom = (text: string): number | null | undefined => {
  const typed = text.trim().replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  if (!typed) return null;
  const n = Number(typed);
  return Number.isInteger(n) && n >= BOARD_LIMITS.minLimit && n <= BOARD_LIMITS.maxLimit ? n : undefined;
};

interface Typed {
  name: string;
  limit: string;
}

export function ColumnsPanel({ page }: { page: Work }) {
  const { w, columns, projectId, close } = page;
  const client = useTRPCClient();
  const save = useSave();
  // What somebody else changes meanwhile stays, and stands under what the person wrote over it.
  const { of: correctionOf, done, back } = useCorrections<Typed>('boardColumns', 'all', columns.map((c) => ({ id: c.id, version: c.version, now: { name: c.name ?? '', limit: c.limit === null ? '' : String(c.limit) } })));
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const valueOf = (c: Column) => correctionOf(c.id).draft;
  const changed = columns.filter((c) => {
    const { name, limit } = valueOf(c);
    return (name.trim() || null) !== c.name || limitFrom(limit) !== c.limit;
  });
  const valid = columns.every((c) => limitFrom(valueOf(c).limit) !== undefined);
  const stands = (rest: readonly Column[]) => columnsProblems(rest.map((c) => ({ id: c.id, name: 'x', category: c.category, limit: null }))).length === 0;
  const saveAll = () => {
    const left = [...changed];
    save.run(
      async () => {
        for (; left[0]; left.shift()) {
          const { draft, version } = correctionOf(left[0].id);
          await client.sprints.setColumn.mutate({ projectId, columnId: left[0].id, version, name: draft.name.trim() || null, limit: limitFrom(draft.limit)! });
        }
      },
      w.columns.saved,
      () => (done(), close()),
      () => correctionOf(left[0]!.id).refused(),
    );
  };
  const news = columns.find((c) => correctionOf(c.id).news) ?? columns[0]!;
  const said = useStands(correctionOf(news.id), namedIn(w, news));
  return (
    <Panel
      open
      onClose={close}
      title={w.columns.title}
      sub={
        <Words as="note" tone="mute">
          {w.columns.note}
        </Words>
      }
      fills
      foot={
        changed.length ? (
          <>
            {save.why ? <NotSaved why={said.why ?? save.why} /> : null}
            <Go wide waiting={save.busy} notYet={valid ? null : w.columns.limitError} onPress={saveAll}>
              {w.columns.save}
            </Go>
          </>
        ) : undefined
      }
    >
      <View style={{ gap: 20 }}>
        <Brought of={{ back }} changed={columns.some((c) => correctionOf(c.id).clashes.length > 0)} />
        {columns.map((c) => {
          const named = w.column(c);
          return (
            <View key={c.id} role="group" aria-label={named} style={{ gap: 6 }}>
              <ColumnFields column={c} correction={correctionOf(c.id)} w={w} />
              {removing === c.id ? (
                <RemoveColumn page={page} column={c} onDone={() => setRemoving(null)} />
              ) : stands(columns.filter((x) => x !== c)) ? (
                <Act small landing={`remove:${c.id}`} onPress={() => setRemoving(c.id)}>
                  {w.fill(w.columns.removeIt, { column: named })}
                </Act>
              ) : null}
            </View>
          );
        })}
        {columns.length >= BOARD_LIMITS.maxColumns ? null : adding ? (
          <AddColumn page={page} onDone={() => setAdding(false)} />
        ) : (
          <Acts>
            <Second landing="add-column" onPress={() => setAdding(true)}>
              {w.columns.add}
            </Second>
          </Acts>
        )}
        <Words as="note" tone="mute">
          {w.columns.shape}
        </Words>
      </View>
    </Panel>
  );
}

/** What the panel calls a column's two fields, and what each says now. */
const namedIn = (w: Work['w'], column: Column): Named<Typed> => ({
  name: { label: `${w.columns.name}: ${w.column(column)}`, said: w.column(column) },
  limit: { label: w.columns.limit, said: column.limit === null ? w.columns.noLimit : w.n(column.limit) },
});

/** A column's name and the most it should hold. Where somebody else changed it meanwhile, what it says now stands under each. */
function ColumnFields({ column, correction, w }: { column: Column; correction: Correction<Typed>; w: Work['w'] }) {
  const { layout } = useLook();
  const { draft, set } = correction;
  const { name, limit } = draft;
  const usual = column.preset ? w.column({ name: null, preset: column.preset }) : null;
  const named = namedIn(w, column);
  const { label } = named.name;
  const stands = useStands(correction, named);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Field label={label} value={name} placeholder={usual ?? undefined} help={stands.help('name') ?? (usual && name.trim() ? w.fill(w.columns.usual, { name: usual }) : undefined)} onChange={(v) => set({ name: v.slice(0, BOARD_LIMITS.name) })} />
        {stands.under('name', true)}
      </View>
      <View style={{ width: layout === 'phone' ? 104 : 120 }}>
        <Field label={w.columns.limit} help={stands.help('limit')} kind="number" value={limit} placeholder={w.columns.noLimit} onChange={(v) => set({ limit: v.slice(0, 2) })} error={limitFrom(limit) === undefined ? w.columns.limitError : null} />
        {stands.under('limit', true)}
      </View>
    </View>
  );
}

/** One more column, after any but the last, which holds what is done. */
function AddColumn({ page, onDone }: { page: Work; onDone: () => void }) {
  const { w, columns, projectId } = page;
  const client = useTRPCClient();
  const save = useSave();
  const form = useForm('boardColumns', null, { name: '', holds: 'in_progress' as ColumnCategory, after: null as string | null });
  const { name, holds } = form.written;
  const places = columns.slice(0, -1);
  const after = places.find((c) => c.id === form.written.after)?.id ?? places.find((c) => c.category === 'in_progress')?.id ?? places[0]?.id ?? '';
  const add = () => name.trim() && save.run(() => client.sprints.addColumn.mutate({ projectId, after, name: name.trim(), category: holds, limit: null }), w.fill(w.columns.added, { column: w.own(name.trim()) }), () => (form.letGo(), onDone()));
  return (
    <Ground of="quiet" role="group" aria-label={w.columns.add} style={{ borderRadius: corners.field, padding: 16, gap: 14 }}>
      <Brought of={form} />
      <Field label={w.columns.newName} value={name} onChange={(v) => form.set({ name: v.slice(0, BOARD_LIMITS.name) })} onSubmit={add} focused />
      <View style={{ gap: 6 }}>
        <Words as="note" weight="600">
          {w.columns.holds}
        </Words>
        <Answers snug label={w.columns.holds} answers={(['not_started', 'in_progress', 'done'] as const).map((id) => ({ id, words: w.columns.kinds[id] }))} chosen={holds} onAnswer={(next) => form.set({ holds: next })} />
      </View>
      <PickField label={w.columns.after} groups={[places.map((c) => ({ id: c.id, words: w.column(c) }))]} chosen={after} onChoose={(next) => form.set({ after: next })} />
      {save.why ? <NotSaved why={save.why} /> : null}
      <Acts>
        <Go waiting={save.busy} notYet={name.trim() ? null : w.columns.newName} onPress={add}>
          {w.columns.add}
        </Go>
        <Act small landing="add-column" onPress={onDone}>
          {w.cancel}
        </Act>
      </Acts>
    </Ground>
  );
}

function RemoveColumn({ page, column, onDone }: { page: Work; column: Column; onDone: () => void }) {
  const { w, columns, projectId } = page;
  const client = useTRPCClient();
  const save = useSave();
  const name = w.column(column);
  const homes = columnsToMoveTo(columns.map((c) => ({ id: c.id, name: w.column(c), category: c.category, limit: c.limit })), column.id);
  const [to, setTo] = useState<string | null>(homes[0]?.id ?? null);
  const holds = column.holds > 0;
  const can = !holds || homes.length > 0;
  return (
    <Ground of="quiet" role="group" aria-label={w.fill(w.columns.removeIt, { column: name })} style={{ borderRadius: corners.field, padding: 16, gap: 14 }}>
      <Words>{!holds ? w.columns.removeEmpty : can ? w.count(w.columns.removeHolds, column.holds) : w.columns.noneToTake}</Words>
      {holds && homes.length > 1 ? <PickField label={w.columns.to} groups={[homes.map((c) => ({ id: c.id, words: c.name }))]} chosen={to} onChoose={setTo} /> : null}
      {holds && homes.length === 1 ? <Words weight="600">{`${w.columns.to} ${homes[0]!.name}`}</Words> : null}
      {save.why ? <NotSaved why={save.why} /> : null}
      <Acts>
        {can ? (
          <Second waiting={save.busy} onPress={() => save.run(() => client.sprints.removeColumn.mutate({ projectId, columnId: column.id, moveTo: holds ? to : null }), w.fill(w.columns.removed, { column: name }), onDone)}>
            {w.fill(w.columns.removeIt, { column: name })}
          </Second>
        ) : null}
        <Act small landing={`remove:${column.id}`} onPress={onDone}>
          {w.cancel}
        </Act>
      </Acts>
    </Ground>
  );
}
