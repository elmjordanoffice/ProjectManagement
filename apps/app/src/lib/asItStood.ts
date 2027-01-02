import type { QueryClient } from '@tanstack/react-query';

type Rec = Record<string, unknown>;
/** A record by its id, and the version it is at now. None for one whose changes carry none, such as who is on a task. */
export interface Now {
  id: string;
  version?: number;
}

const plain = (x: unknown): x is Rec => typeof x === 'object' && x !== null && Object.getPrototypeOf(x) === Object.prototype;
/** A row drawn from a fact of the contract has that fact's id under this name. */
const idOf = (x: Rec) => x.id ?? x.factId;
/** An answer may hold the same record in two forms, such as a row of its own and a name in another's. */
const formOf = (x: Rec) => `${String(idOf(x))} ${Object.keys(x).join()}`;

/** The answer with `to` done to each record in it that has one of these ids; the very same one where that changes nothing. */
function each<T>(answer: T, ids: ReadonlySet<unknown>, to: (record: Rec) => Rec): T {
  if (Array.isArray(answer)) {
    const next = answer.map((x: unknown) => each(x, ids, to));
    return next.some((x, at) => x !== answer[at]) ? (next as T) : answer;
  }
  if (!plain(answer)) return answer;
  if (ids.has(idOf(answer))) return to(answer) as T;
  const next = Object.entries(answer).map(([key, x]) => [key, each(x, ids, to)] as const);
  return next.some(([key, x]) => x !== answer[key]) ? (Object.fromEntries(next) as T) : answer;
}

type Stood = ReadonlyMap<string, ReadonlyMap<string, Rec>>;
function read(qc: QueryClient, ids: ReadonlySet<unknown>): Stood {
  const stood = new Map<string, Map<string, Rec>>();
  for (const { queryHash, state } of qc.getQueryCache().getAll()) {
    const here = new Map<string, Rec>();
    const unlike = new Set<string>();
    each(state.data, ids, (record) => {
      const form = formOf(record);
      if (here.has(form) && JSON.stringify(here.get(form)) !== JSON.stringify(record)) unlike.add(form);
      here.set(form, record);
      return record;
    });
    // Rows that only name the record, each with words of its own, are none of them it.
    for (const form of unlike) here.delete(form);
    if (here.size) stood.set(queryHash, here);
  }
  return stood;
}

/**
 * What is taken back stands on the page again with the Undo itself. Until the page had read it, it would show what is no longer so, and the
 * next press, at the version of that, would be refused for a change that was the person's own.
 *
 * It is called before a change is sent, and keeps how these records stand in every answer on this device. What it gives is called with the
 * versions that the Undo left them at, and puts them back so; called again once the change is made again, it puts back what the Undo took the
 * place of. What was read meanwhile at such a version, or a later one, is left alone, and so is everything else in the answers: they are
 * asked for again, as after any change.
 */
export function asItStood(qc: QueryClient, ids: readonly string[]): (now: readonly Now[]) => void {
  const of = new Set<unknown>(ids);
  let stood = read(qc, of);
  return (now) => {
    const versions = new Map(now.map(({ id, version }) => [id, version]));
    const replaced = read(qc, of);
    for (const query of qc.getQueryCache().getAll()) {
      const { queryHash, queryKey, state } = query;
      const here = stood.get(queryHash);
      if (!here) continue;
      const next = each(state.data, of, (record) => {
        const was = here.get(formOf(record));
        if (!was || !versions.has(idOf(was) as string)) return record;
        if (typeof record.version !== 'number') return was;
        const version = versions.get(idOf(was) as string);
        if (version === undefined) return record.version === was.version ? was : record;
        return record.version < version ? { ...was, version } : record;
      });
      if (next === state.data) continue;
      // It is as old as it was, and still to be read again: only these records are newer.
      qc.setQueryData(queryKey, next, { updatedAt: state.dataUpdatedAt });
      query.invalidate();
    }
    stood = replaced;
  };
}
