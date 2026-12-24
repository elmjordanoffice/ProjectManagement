import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { keyText, letterOf, shortcutText } from './keys';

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

describe('the letter of a shortcut', () => {
  it('is the one on the key when the keyboard types Arabic', () => {
    expect(letterOf({ key: 'ن', code: 'KeyK' })).toBe('k');
    expect(letterOf({ key: 'ئ', code: 'KeyZ' })).toBe('z');
    // With Shift the same key types a sign.
    expect(letterOf({ key: '~', code: 'KeyZ' })).toBe('z');
  });

  it('is the one typed on any Latin layout, wherever its key stands', () => {
    expect(letterOf({ key: 'k', code: 'KeyT' })).toBe('k');
    expect(letterOf({ key: 'Z', code: 'KeyW' })).toBe('z');
  });

  it('is the key itself for everything else, but for the backslash, which moves with the layout', () => {
    expect(letterOf({ key: 'Escape', code: 'Escape' })).toBe('Escape');
    expect(letterOf({ key: '؟', code: 'Slash' })).toBe('؟');
    expect(letterOf({ key: '#', code: 'Backslash' })).toBe('\\');
  });
});

it('no part of the app compares a pressed key with a letter by itself, which would do nothing on an Arabic keyboard', () => {
  const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const wrong = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
    .filter((file) => /\be(vent)?\.key(\.toLowerCase\(\))? *(===|!==) *['"]([a-z]|\\\\)['"]|\be(vent)?\.key\.toLowerCase\(\)/i.test(readFileSync(path.join(src, file), 'utf8')));
  expect(wrong).toEqual([]);
});
