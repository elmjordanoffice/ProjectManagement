import { beforeEach, describe, expect, it } from 'vitest';
import { onFiles, type Folder } from './deviceFiles';

let files: Map<string, string>;
let full: boolean;
const folder = (): Folder => ({
  open: () => undefined,
  names: () => [...files.keys()],
  read: (name) => files.get(name)!,
  write: (name, text) => {
    if (full) throw new Error('no room');
    files.set(name, text);
  },
  remove: (name) => {
    if (!files.delete(name)) throw new Error('no such file');
  },
});
/** The app closed and opened again. */
const opened = () => onFiles(folder());

beforeEach(() => {
  files = new Map();
  full = false;
});

describe('what a phone keeps by a name', () => {
  it('is there after the app was closed, the last value alone', () => {
    const store = opened();
    store.setItem('a letter', 'Dear Dana');
    store.setItem('a letter', 'Dear Dana,\n«مرحبًا»');
    store.setItem('language', 'ar');
    const again = opened();
    expect([again.getItem('a letter'), again.getItem('language'), again.getItem('nothing')]).toEqual(['Dear Dana,\n«مرحبًا»', 'ar', null]);
    expect(files.size).toBe(2);
  });

  it('names what it keeps, as a browser does', () => {
    const store = opened();
    store.setItem('one', '1');
    store.setItem('two', '2');
    expect(Array.from({ length: store.length }, (_, i) => store.key(i))).toEqual(['one', 'two']);
    expect(store.key(2)).toBeNull();
  });

  it('is gone from the phone once it is taken away', () => {
    const store = opened();
    store.setItem('a letter', 'Dear Dana');
    store.removeItem('a letter');
    store.removeItem('a letter');
    expect([store.getItem('a letter'), opened().getItem('a letter'), files.size]).toEqual([null, null, 0]);
  });

  it('keeps the value before where the app was stopped in the middle of a write', () => {
    opened().setItem('a letter', 'Dear Dana');
    files.set('7.json', '{"key":"a letter","value":"Dear Dana, tha');
    const again = opened();
    expect(again.getItem('a letter')).toBe('Dear Dana');
    again.setItem('a letter', 'Dear Dana, thank you');
    expect(opened().getItem('a letter')).toBe('Dear Dana, thank you');
    expect(files.size).toBe(1);
  });

  it('takes the later value where the app was stopped before the earlier one had gone, whatever order they are found in', () => {
    const [early, late] = [JSON.stringify({ key: 'a letter', value: 'early' }), JSON.stringify({ key: 'a letter', value: 'late' })];
    files = new Map([
      ['12.json', late],
      ['9.json', early],
    ]);
    expect(opened().getItem('a letter')).toBe('late');
    expect([...files.keys()]).toEqual(['12.json']);
    files = new Map([
      ['9.json', early],
      ['12.json', late],
    ]);
    expect(opened().getItem('a letter')).toBe('late');
  });

  it('says that there is no room, and keeps what it had', () => {
    const store = opened();
    store.setItem('a letter', 'Dear Dana');
    full = true;
    expect(() => store.setItem('a letter', 'more')).toThrow('no room');
    expect([store.getItem('a letter'), opened().getItem('a letter')]).toEqual(['Dear Dana', 'Dear Dana']);
  });

  it('leaves alone what is not its own', () => {
    files.set('.DS_Store', 'x');
    expect(opened().length).toBe(0);
    expect(files.size).toBe(1);
  });
});
