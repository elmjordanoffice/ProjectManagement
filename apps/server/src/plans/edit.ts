/**
 * What a section edit is allowed to change. An entry the manager writes or changes becomes the
 * manager's: Deputy's reason and the "check this number" mark go with it. Sources can be taken off
 * an entry, never added, so a plan cites only what Almodeer itself linked. Entries the manager did
 * not touch keep their origin, reason and mark.
 */
import type { EntryCheck, EntryOrigin, MatrixSection, PlanRef, SectionValue } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';

interface Entry {
  origin: EntryOrigin;
  refs: PlanRef[];
  why: string | null;
  check: EntryCheck | null;
}

const refKey = (r: PlanRef) => `${r.kind}:${r.id}`;

/** The sources the manager kept on an entry: those it already had and still lists. */
function keptRefs(next: readonly PlanRef[], prev: readonly PlanRef[] | undefined): PlanRef[] {
  if (!prev) return [];
  const wanted = new Set(next.map(refKey));
  return prev.filter((r) => wanted.has(refKey(r)));
}

function settle<T extends Entry>(next: T, prev: T | undefined, unchanged: boolean): T {
  if (prev && unchanged) return { ...next, origin: prev.origin, why: prev.why, check: prev.check, refs: keptRefs(next.refs, prev.refs) };
  return { ...next, origin: 'manager', why: null, check: null, refs: keptRefs(next.refs, prev?.refs) };
}

function sameCells(a: Record<string, string>, b: Record<string, string>): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) if ((a[k] ?? '') !== (b[k] ?? '')) return false;
  return true;
}

function byId<T extends { id: string }>(entries: readonly T[]): Map<string, T> {
  const map = new Map(entries.map((e) => [e.id, e]));
  if (map.size !== entries.length) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
  return map;
}

/**
 * The section as it will be stored. `people` are the ids of the project's people, which a matrix
 * column may name. Throws BAD_REQUEST when the edit is not of the section's own kind.
 */
export function mergeSectionEdit(prev: SectionValue, next: SectionValue, people: ReadonlySet<string>): SectionValue {
  if (prev.block !== next.block) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
  switch (next.block) {
    case 'text': {
      const p = prev as typeof next;
      return settle({ ...next, text: next.text.trim() }, p, p.text.trim() === next.text.trim());
    }
    case 'list': {
      const old = byId((prev as typeof next).items);
      byId(next.items);
      return { block: 'list', items: next.items.map((item) => settle({ ...item, text: item.text.trim() }, old.get(item.id), old.get(item.id)?.text === item.text.trim())) };
    }
    case 'table': {
      const old = byId((prev as typeof next).rows);
      byId(next.rows);
      return {
        block: 'table',
        rows: next.rows.map((row) => {
          const cells = Object.fromEntries(Object.entries(row.cells).map(([k, v]) => [k, v.trim()]));
          const before = old.get(row.id);
          return settle({ ...row, cells }, before, before ? sameCells(before.cells, cells) : false);
        }),
      };
    }
    case 'matrix':
      return mergeMatrix(prev as MatrixSection, next, people);
  }
}

function mergeMatrix(prev: MatrixSection, next: MatrixSection, people: ReadonlySet<string>): MatrixSection {
  byId(next.columns);
  for (const c of next.columns) if (c.personId !== null && !people.has(c.personId)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
  const columns = next.columns.map((c) => ({ ...c, name: c.name.trim() }));
  const kept = new Set(columns.map((c) => c.id));
  const only = (cells: Record<string, string>) => Object.fromEntries(Object.entries(cells).filter(([k]) => kept.has(k)));
  const old = byId(prev.rows);
  byId(next.rows);
  return {
    block: 'matrix',
    columns,
    rows: next.rows.map((row) => {
      const before = old.get(row.id);
      const cells = only(row.cells) as typeof row.cells;
      // Taking a person off the matrix is not an edit of the rows they were on.
      const unchanged = before !== undefined && before.activity === row.activity.trim() && sameCells(only(before.cells), cells);
      return settle({ ...row, activity: row.activity.trim(), cells }, before, unchanged);
    }),
  };
}
