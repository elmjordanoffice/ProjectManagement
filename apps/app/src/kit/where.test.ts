import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GestureResponderEvent } from 'react-native';

const on = vi.hoisted(() => ({ isWeb: true }));
vi.mock('../ui/web', () => ({
  get isWeb() {
    return on.isWeb;
  },
}));
import { isAlone, whenOf, whereOf } from './where';

const press = (e: object) => e as unknown as GestureResponderEvent;
const row = { getBoundingClientRect: () => ({ x: 100, y: 40, width: 200, height: 44 }) };

describe('where and when something was pressed', () => {
  beforeEach(() => void (on.isWeb = true));

  it('is where the pointer or the finger was, when the browser heard of it', () => {
    const e = press({ nativeEvent: { clientX: 12, clientY: 34, timeStamp: 1500 }, currentTarget: row });
    expect([whereOf(e), whenOf(e)]).toEqual([{ x: 12, y: 34 }, 1500]);
  });

  it('is the middle of a button that was pressed by a key, which the browser makes a click', () => {
    const e = press({ nativeEvent: { clientX: 0, clientY: 0, timeStamp: 1500 }, currentTarget: row });
    expect([whereOf(e), whenOf(e)]).toEqual([{ x: 200, y: 62 }, 1500]);
  });

  it('is the middle of a menu’s row, a radio or a checkbox too, where Enter comes as the key’s own event, heard by the whole page', () => {
    const e = press({ key: 'Enter', timeStamp: 1500, target: row, currentTarget: { nodeName: '#document' } });
    expect([whereOf(e), whenOf(e)]).toEqual([{ x: 200, y: 62 }, 1500]);
  });

  it('on a phone is where the finger was, and nowhere for a screen reader’s press, which says no place', () => {
    on.isWeb = false;
    expect(whereOf(press({ nativeEvent: { pageX: 5, pageY: 6 } }))).toEqual({ x: 5, y: 6 });
    expect(whereOf(press({ nativeEvent: {} }))).toBeNull();
    expect(whenOf(press({ nativeEvent: {} }))).toBeGreaterThan(0);
  });

  it('is a press of its own where the browser counts a mouse’s as the first, and a half of two is told by its time everywhere else', () => {
    const by = (of: object) => isAlone(press({ nativeEvent: { clientX: 12, clientY: 34, timeStamp: 1500, ...of }, currentTarget: row }));
    expect([by({ pointerType: 'mouse', detail: 1 }), by({ pointerType: 'mouse', detail: 2 }), by({ pointerType: 'touch', detail: 1 }), by({ detail: 1 })]).toEqual([true, false, false, false]);
    expect(isAlone(press({ key: 'Enter', timeStamp: 1500, target: row }))).toBe(false);
    on.isWeb = false;
    expect(by({ pointerType: 'mouse', detail: 1 })).toBe(false);
  });
});
