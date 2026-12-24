/**
 * Keeps what is typed on a plan's sheet as it is typed: a section at a time, a moment after the last letter, one save
 * after another, each on the version the server has now. What someone else saved in another section goes through
 * unseen; in the same section both are kept until the person says which stands, whether the page heard of the other's
 * words before the save or because of it. No screen here, so it is tested alone.
 */
import type { SectionValue } from '@almodeer/domain';

export interface PlanAt {
  rowVersion: number;
  sections: Readonly<Record<string, SectionValue>>;
}

export interface Meanwhile {
  section: string;
  theirs: SectionValue;
  yours: SectionValue;
}

/** What was typed in each section and isn't with the server, and what the section said there when the first letter of it was typed. */
export type Unsaved = Readonly<Record<string, { value: SectionValue; from?: SectionValue | undefined }>>;

export interface Written {
  /** The sections as they read now, where that isn't yet what the page was given. */
  mine: Readonly<Record<string, SectionValue>>;
  saving: boolean;
  /** What the last save failed with. The words stay, and the next letter or `flush` tries again. */
  failed: unknown;
  meanwhile: Meanwhile | null;
  /** Words that an earlier visit couldn't save are here again. Until the next letter. */
  back: boolean;
}

export interface Saves {
  /** Saves a section on the version the server last said, and gives the next one. */
  save: (section: string, value: SectionValue, rowVersion: number) => Promise<number>;
  /** The plan as it is on the server now. */
  load: () => Promise<PlanAt>;
  /** The save was refused because the plan is no longer the version it was made on. */
  changed: (error: unknown) => boolean;
  /** Nothing is left to save. */
  onSaved: () => void;
  /** What is typed and not with the server, each time that changes: whoever keeps it can put it back on the next visit. */
  onUnsaved?: (unsaved: Unsaved) => void;
  /** A section without what nobody has written yet, where that isn't whole lines of a list or a table. */
  tidy?: (value: SectionValue) => SectionValue;
}

const filled = (cells: Readonly<Record<string, string>>) => Object.values(cells).some((cell) => cell.trim() !== '');

/** A section without the lines nobody has written anything in. */
export function tidy(value: SectionValue): SectionValue {
  switch (value.block) {
    case 'list':
      return { ...value, items: value.items.filter((item) => item.text.trim() !== '') };
    case 'table':
      return { ...value, rows: value.rows.filter((row) => filled(row.cells)) };
    default:
      return value;
  }
}

/** What a section says, without where it came from: the server says that anew with each save. It keeps no space at a line's end. */
function said(value: SectionValue | undefined, typed: (words: string) => string): string {
  if (!value) return '';
  switch (value.block) {
    case 'text':
      return typed(value.text);
    case 'list':
      return JSON.stringify(value.items.map((i) => [i.id, typed(i.text)]));
    case 'table':
      // A cell that says nothing is the same as none, and the server gives a row's cells in an order of its own.
      return JSON.stringify(value.rows.map((r) => [r.id, Object.keys(r.cells).sort().flatMap((key) => (typed(r.cells[key]!) ? [[key, typed(r.cells[key]!)]] : []))]));
    case 'matrix':
      return JSON.stringify([value.columns, value.rows.map((r) => [r.id, r.activity, r.cells])]);
  }
}
export const sameWords = (a: SectionValue | undefined, b: SectionValue | undefined): boolean => said(a, (w) => w.trim()) === said(b, (w) => w.trim());
/** Letter for letter: a space at the end is there while someone goes on typing after it. */
const sameLetters = (a: SectionValue | undefined, b: SectionValue | undefined) => said(a, (w) => w) === said(b, (w) => w);

/** After the last letter. */
const WAIT = 800;
/** Someone else is saving at the same moment: how often to follow them before saying so. */
const TRIES = 4;

export function planWriter(saves: Saves, wait = WAIT) {
  const clean = saves.tidy ?? tidy;
  let server: PlanAt | null = null;
  /** What each section said on the server when the first unsaved letter was typed in it. */
  const from = new Map<string, SectionValue | undefined>();
  let state: Written = { mine: {}, saving: false, failed: null, meanwhile: null, back: false };
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<void> | null = null;
  /** What is on its way to the server. */
  let sending: { section: string; value: SectionValue; was: SectionValue | undefined } | null = null;
  const listeners = new Set<() => void>();

  const set = (next: Partial<Written>) => {
    state = { ...state, ...next };
    for (const listener of listeners) listener();
    saves.onUnsaved?.(Object.fromEntries(Object.entries(state.mine).flatMap(([key, value]) => (from.has(key) ? [[key, { value, from: from.get(key) }]] : sending?.section === key ? [[key, { value, from: sending.was }]] : []))));
  };
  const without = (section: string) => Object.fromEntries(Object.entries(state.mine).filter(([key]) => key !== section));

  /** What someone else made of a section after this person began writing in it, unless both wrote the same. */
  function other(section: string): SectionValue | null {
    const theirs = server?.sections[section];
    return theirs && !sameWords(theirs, from.get(section)) && !sameWords(theirs, clean(state.mine[section]!)) ? theirs : null;
  }
  const waiting = () => Object.keys(state.mine).filter((section) => from.has(section));
  /** The next section to save: this person's words may only replace the ones that they were written over. */
  const next = () => waiting().find((section) => !other(section));
  function clash(): Meanwhile | null {
    const section = waiting().find(other);
    return section === undefined ? null : { section, theirs: other(section)!, yours: clean(state.mine[section]!) };
  }

  async function run(): Promise<void> {
    set({ saving: true, failed: null });
    let tries = 0;
    for (let section = next(); section !== undefined && server; section = next()) {
      const value = clean(state.mine[section]!);
      const was = from.get(section);
      from.delete(section);
      sending = { section, value, was };
      try {
        const rowVersion = await saves.save(section, value, server.rowVersion);
        server = { rowVersion, sections: { ...server.sections, [section]: value } };
        tries = 0;
      } catch (error) {
        from.set(section, was);
        sending = null;
        if (!saves.changed(error) || tries >= TRIES) {
          set({ saving: false, failed: error });
          return;
        }
        tries += 1;
        try {
          server = await saves.load();
        } catch (lost) {
          set({ saving: false, failed: lost });
          return;
        }
        if (sameWords(server.sections[section], clean(state.mine[section]!))) from.delete(section);
      }
      sending = null;
    }
    set({ saving: false, meanwhile: clash() });
    saves.onSaved();
  }

  /** Everything typed so far is with the server once this is done, or `failed` says why not. */
  async function flush(): Promise<void> {
    clearTimeout(timer);
    while (running || (next() !== undefined && server)) {
      running ??= run().finally(() => {
        running = null;
      });
      await running;
      if (state.failed) return;
    }
  }

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    now: () => state,
    /** A section as it reads now, typed or kept. */
    at: (section: string): SectionValue | undefined => state.mine[section] ?? server?.sections[section],
    /** The version that the server has now: what is approved is this one. */
    rowVersion: () => server?.rowVersion ?? null,
    /** The page was given the plan as the server has it. */
    read(given: PlanAt) {
      if (server && given.rowVersion < server.rowVersion) return;
      server = given;
      // What was kept, and what someone else has written since, is read from the page; a line still empty, or the space after a word, is only here.
      const mine = Object.fromEntries(
        Object.entries(state.mine).filter(([key, value]) => from.has(key) || (sameWords(clean(value), given.sections[key]) && !sameLetters(value, given.sections[key]))),
      );
      if (Object.keys(mine).length !== Object.keys(state.mine).length) set({ mine });
      // The page can hear of the other's words before it saves: they aren't replaced unseen then either.
      if (running) return;
      const { meanwhile } = state;
      const now = clash();
      if (now || meanwhile) set({ meanwhile: now });
      if (meanwhile && !now) void flush();
    },
    write(section: string, value: SectionValue) {
      const kept = sending?.section === section ? sending.value : server?.sections[section];
      if (!from.has(section) && !sameWords(clean(value), kept)) from.set(section, kept);
      set({ mine: { ...state.mine, [section]: value }, back: false });
      clearTimeout(timer);
      if (from.size) timer = setTimeout(() => void flush(), wait);
    },
    flush,
    /** Puts back what an earlier visit left unsaved, unless the server has it by now, and saves it like anything typed. */
    restore(unsaved: Unsaved) {
      const back = Object.entries(unsaved).filter(([section, { value }]) => !state.mine[section] && !sameWords(clean(value), server?.sections[section]));
      for (const [section, was] of back) from.set(section, was.from);
      set({ mine: { ...state.mine, ...Object.fromEntries(back.map(([section, { value }]) => [section, value])) }, back: back.length > 0 });
      if (!back.length) return;
      set({ meanwhile: clash() });
      void flush();
    },
    /** Which of two people's words stand. */
    keep(which: 'theirs' | 'yours') {
      const { meanwhile } = state;
      if (!meanwhile) return;
      const { section, theirs } = meanwhile;
      if (which === 'theirs') {
        from.delete(section);
        set({ mine: without(section) });
        set({ meanwhile: clash() });
        saves.onSaved();
        return;
      }
      from.set(section, theirs);
      set({ meanwhile: clash() });
      void flush();
    },
    /** Something is typed that the server hasn't got. */
    waits: () => from.size > 0 || state.saving,
  };
}

export type PlanWriter = ReturnType<typeof planWriter>;
