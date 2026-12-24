import { describe, expect, it } from 'vitest';
import { turnBack } from './keys';

const press = (key: string, held: Partial<Record<'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey', boolean>> = {}) => turnBack({ key, code: '', ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...held });

describe('the keys that take a change back', () => {
  it('undo with Ctrl or Cmd and Z', () => {
    expect(press('z', { ctrlKey: true })).toBe('undo');
    expect(press('z', { metaKey: true })).toBe('undo');
  });

  it('make it again with Shift too, or with Ctrl and Y', () => {
    expect(press('Z', { ctrlKey: true, shiftKey: true })).toBe('redo');
    expect(press('Z', { metaKey: true, shiftKey: true })).toBe('redo');
    expect(press('y', { ctrlKey: true })).toBe('redo');
  });

  it('do the same on an Arabic keyboard, whose keys type other letters', () => {
    const arabic = (key: string, code: string, shiftKey = false) => turnBack({ key, code, ctrlKey: true, metaKey: false, shiftKey, altKey: false });
    expect([arabic('ئ', 'KeyZ'), arabic('~', 'KeyZ', true), arabic('غ', 'KeyY')]).toEqual(['undo', 'redo', 'redo']);
  });

  it('leave every other press alone', () => {
    expect(press('z')).toBeNull();
    expect(press('y', { metaKey: true })).toBeNull();
    expect(press('z', { ctrlKey: true, altKey: true })).toBeNull();
    expect(press('a', { ctrlKey: true })).toBeNull();
  });
});
