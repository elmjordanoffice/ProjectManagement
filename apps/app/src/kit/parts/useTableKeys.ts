import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';
import { letterOf } from '../../ui/keys';
import { isWeb } from '../../ui/web';
import { useLook } from '../look';
import type { Leaving } from './Cells';
import { afterGone, between, goesTo, nextCell, type At, type Shape } from './tableKeys';

const OWN = 'own:';

export interface TableHands {
  /** The rows that are shown, in their order, and the cells of each that can be changed. */
  rows: readonly string[];
  cells: (row: string) => readonly string[];
  /** Whether the row's own name can be changed. */
  names: (row: string) => boolean;
  chosen: ReadonlySet<string> | null;
  onChoose: (chosen: ReadonlySet<string>) => void;
  /** A letter pressed on a cell. True where it gave the cell something. */
  onLetter: (at: At, letter: string) => boolean;
}

/**
 * The keyboard in a table. Its rows are one stop: the arrows move between them, along one to what can be changed or
 * pressed in it, and Escape comes back to its name. Space chooses rows and Shift stretches the choice. A row that goes
 * while the keyboard is on it leaves the keyboard on the one after it.
 */
export function useTableKeys(area: RefObject<ComponentRef<typeof View> | null>, hands: TableHands) {
  const { rtl } = useLook();
  const [at, setAt] = useState<At | null>(null);
  /** Whether the keyboard is in the table now. */
  const [within, setWithin] = useState(!isWeb);
  /** The cell that is being changed; the row's own name where it has no column. */
  const [open, setOpen] = useState<At | null>(null);
  /** Where a stretch of chosen rows began, and what was chosen before it. */
  const stretch = useRef<{ from: string; over: ReadonlySet<string> } | null>(null);
  const pressedFrom = useRef<Element | null>(null);
  const shifted = useRef(false);
  const node = useCallback(() => area.current as unknown as HTMLElement | null, [area]);

  /** What the table drew of a place: a row's name, one of its cells, or something of its own to press. */
  const find = useCallback(
    ({ row, cell }: At): HTMLElement | null => {
      const id = CSS.escape(row);
      if (cell === null) return node()?.querySelector<HTMLElement>(`[data-row="${id}"]`) ?? null;
      if (cell.startsWith(OWN)) return ownOf(node(), row)[Number(cell.slice(OWN.length))] ?? null;
      return node()?.querySelector<HTMLElement>(`[data-cellof="${id}"][data-cell="${cell}"]`) ?? null;
    },
    [node],
  );
  const go = useCallback(
    (to: At) => {
      // A column that has just lost the last of what it held isn't drawn any more.
      const on = find(to) ?? find({ row: to.row, cell: null });
      on?.focus({ preventScroll: true });
      on?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    },
    [find],
  );

  const now = useRef({ hands, at, rtl });
  useEffect(() => {
    now.current = { hands, at, rtl };
  });
  /** Chooses a row, or lets it go; pressed with Shift, every row from the last one chosen as well. */
  const pick = useCallback((row: string) => {
    const { hands: of } = now.current;
    const range = shifted.current;
    shifted.current = false;
    if (!of.chosen) return;
    if (range && stretch.current) return of.onChoose(new Set([...of.chosen, ...between(stretch.current.from, row, of.rows)]));
    const next = turned(of.chosen, row);
    stretch.current = { from: row, over: next };
    of.onChoose(next);
  }, []);

  useEffect(() => {
    const table = node();
    if (!isWeb || !table) return;
    const shape = (): Shape => {
      const { hands: of, rtl: turned } = now.current;
      return { rows: of.rows, rtl: turned, cells: (row) => [...of.cells(row), ...ownOf(table, row).map((_, i) => `${OWN}${i}`)] };
    };
    const came = (e: FocusEvent) => {
      const to = placeOf(table, e.target as HTMLElement);
      if (to) setAt((was) => (was?.row === to.row && was.cell === to.cell ? was : to));
      setWithin(true);
    };
    const went = (e: FocusEvent) => setWithin(table.contains(e.relatedTarget as Node | null));
    const down = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const on = placeOf(table, target);
      if (!on || e.altKey || target.closest('input, textarea')) return;
      const { hands: of } = now.current;
      const far = e.ctrlKey || e.metaKey;
      const take = () => {
        e.preventDefault();
        e.stopPropagation();
      };
      if (far && !e.shiftKey && letterOf(e) === 'a' && of.chosen) {
        take();
        return of.onChoose(new Set(of.rows));
      }
      const to = goesTo(e.key, on, shape(), far);
      if (to) {
        take();
        if (e.shiftKey && of.chosen && on.cell === null && to.cell === null) {
          const { from, over } = (stretch.current ??= { from: on.row, over: of.chosen });
          of.onChoose(new Set([...over, ...between(from, to.row, of.rows)]));
        } else if (to.row !== on.row) stretch.current = null;
        return go(to);
      }
      // An arrow at the table's edge stays there, and doesn't scroll the page from under it.
      if (/^(Arrow|Home$|End$)/.test(e.key)) return take();
      if (far) return;
      if (e.key === 'Escape' && on.cell !== null) {
        take();
        return go({ row: on.row, cell: null });
      }
      if (e.key === 'Escape' && of.chosen?.size) {
        take();
        return of.onChoose(new Set());
      }
      if (e.key === ' ' && on.cell === null && of.chosen && target.hasAttribute('data-row')) {
        take();
        return pick(on.row);
      }
      if (e.key === 'F2') {
        const cell = on.cell ?? (of.names(on.row) ? null : of.cells(on.row)[0]);
        if (cell === undefined || cell?.startsWith(OWN)) return;
        take();
        return setOpen({ row: on.row, cell });
      }
      if (on.cell !== null && !e.shiftKey && of.onLetter(on, e.key === 'Backspace' ? 'Delete' : letterOf(e))) take();
    };
    const press = (e: PointerEvent) => {
      pressedFrom.current = document.activeElement;
      shifted.current = e.shiftKey;
    };
    // With Shift a stretch of rows is chosen, and the browser would choose every word between as well. Kept from that, it leaves the keyboard where it was too.
    const hold = (e: MouseEvent) => {
      const box = e.shiftKey ? (e.target as HTMLElement).closest<HTMLElement>('[role="checkbox"]') : null;
      if (!box) return;
      e.preventDefault();
      box.focus({ preventScroll: true });
    };
    table.addEventListener('focusin', came);
    table.addEventListener('focusout', went);
    table.addEventListener('keydown', down, true);
    table.addEventListener('pointerdown', press, true);
    table.addEventListener('mousedown', hold);
    return () => {
      table.removeEventListener('focusin', came);
      table.removeEventListener('focusout', went);
      table.removeEventListener('keydown', down, true);
      table.removeEventListener('pointerdown', press, true);
      table.removeEventListener('mousedown', hold);
    };
  }, [node, go, pick]);

  const { rows } = hands;
  const was = useRef(rows);
  const held = useRef<Element | null>(null);
  useEffect(() => {
    const table = node();
    if (!isWeb || !table) return;
    const came = (e: FocusEvent) => {
      held.current = e.target as Element;
    };
    const elsewhere = (e: FocusEvent) => {
      if (!table.contains(e.target as Node)) held.current = null;
    };
    table.addEventListener('focusin', came);
    document.addEventListener('focusin', elsewhere);
    return () => {
      table.removeEventListener('focusin', came);
      document.removeEventListener('focusin', elsewhere);
    };
  }, [node]);
  useLayoutEffect(() => {
    const before = was.current;
    was.current = rows;
    if (before === rows || !at) return;
    const next = rows.includes(at.row) ? at.row : afterGone(at.row, before, rows);
    if (next !== at.row) setAt(next === null ? null : { row: next, cell: null });
    // The row, or the button in it that was pressed, went with the keyboard on it.
    if (isWeb && next !== null && held.current && !held.current.isConnected && document.activeElement === document.body) go(next === at.row ? at : { row: next, cell: null });
  }, [rows, at, go]);

  /** A press on a cell puts the keyboard there; one on the cell that has it already opens it, and so does Enter or a screen reader. */
  const press = useCallback(
    (row: string, cell: string) => {
      const here = now.current.at?.row === row && now.current.at.cell === cell;
      const again = isWeb ? pressedFrom.current === null || pressedFrom.current === find({ row, cell }) : here;
      pressedFrom.current = null;
      setAt({ row, cell });
      if (again) setOpen({ row, cell });
      // Not every browser puts the keyboard on a button that is pressed.
      else if (isWeb) go({ row, cell });
    },
    [find, go],
  );
  const leave = useCallback(
    (from: At, how: Leaving) => {
      const { hands: of } = now.current;
      const next = how === 'on' || how === 'back' ? nextCell(from, how === 'back', of) : null;
      setOpen(next);
      if (next) setAt(next);
      // A press elsewhere keeps the keyboard where it was put.
      else if (isWeb && how !== 'gone') requestAnimationFrame(() => go(from));
    },
    [go],
  );
  // The table's one stop is where the keyboard was last, or its first row. What a row holds of its own is reached from its name.
  const stop: At | null = at && rows.includes(at.row) ? { row: at.row, cell: at.cell?.startsWith(OWN) ? null : at.cell } : rows[0] === undefined ? null : { row: rows[0], cell: null };
  const back = () => stop && go(stop);
  return { at: within ? at : null, stop, open, press, leave, pick, back };
}

const turned = (chosen: ReadonlySet<string>, id: string) => new Set(chosen.has(id) ? [...chosen].filter((x) => x !== id) : [...chosen, id]);

/** What a row holds to press that isn't its name, a tick or a cell of a column: *Confirm*, a link in its words. */
function ownOf(table: HTMLElement | null, row: string): HTMLElement[] {
  const line = table?.querySelector(`[data-line="${CSS.escape(row)}"]`);
  return line ? Array.from(line.querySelectorAll<HTMLElement>('button, a[href]')).filter((el) => !el.matches('[data-row], [data-cell], [role="checkbox"]')) : [];
}

/** Which place of the table something in it is; null for its heading and its groups' heads. */
function placeOf(table: HTMLElement, el: HTMLElement): At | null {
  const row = el.closest<HTMLElement>('[data-line]')?.dataset.line;
  if (row === undefined) return null;
  const cell = el.closest<HTMLElement>('[data-cell]')?.dataset.cell;
  if (cell) return { row, cell };
  const own = ownOf(table, row).findIndex((x) => x.contains(el));
  return { row, cell: own < 0 ? null : `${OWN}${own}` };
}
