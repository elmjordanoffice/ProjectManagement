import { letterOf } from '../ui/keys';

/** A key pressed in a field is the field's own. */
export const typing = (target: HTMLElement | null): boolean => !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

/** What takes the last change back, or makes it again: Ctrl+Z and Ctrl+Shift+Z (Cmd on a Mac), or Ctrl+Y, as in Office. */
export function turnBack(e: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>): 'undo' | 'redo' | null {
  const key = letterOf(e);
  if (e.altKey) return null;
  if (key === 'z' && (e.ctrlKey || e.metaKey)) return e.shiftKey ? 'redo' : 'undo';
  return key === 'y' && e.ctrlKey && !e.shiftKey ? 'redo' : null;
}

/** The arrow that indents follows the reading direction: right in English, left in Arabic. */
export function outlineKeys(rtl: boolean): { indent: string; outdent: string } {
  return rtl ? { indent: 'ArrowLeft', outdent: 'ArrowRight' } : { indent: 'ArrowRight', outdent: 'ArrowLeft' };
}
