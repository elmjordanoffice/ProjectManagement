import { describe, expect, it } from 'vitest';
import { keyText, shortcutText } from './keys';

describe('shortcuts as printed on the keyboard', () => {
  it('names keys as their caps do, with arrows as arrows', () => {
    expect(keyText('Alt+Shift+ArrowRight', false)).toBe('Alt+Shift+→');
    expect(keyText('Alt+Shift+ArrowLeft', false)).toBe('Alt+Shift+←');
    expect(keyText('Control+k', false)).toBe('Ctrl+K');
    expect(keyText('Insert', false)).toBe('Insert');
    expect(keyText('Alt+Shift+ArrowUp', true)).toBe('⌥+Shift+↑');
  });

  it('shows the combination for this keyboard when a control lists several', () => {
    expect(shortcutText('Control+Z Meta+Z', false)).toBe('Ctrl+Z');
    expect(shortcutText('Control+Z Meta+Z', true)).toBe('⌘+Z');
    expect(shortcutText('Control+Shift+Z Meta+Shift+Z Control+Y', true)).toBe('⌘+Shift+Z');
    expect(shortcutText('Insert', true)).toBe('Insert');
  });
});
