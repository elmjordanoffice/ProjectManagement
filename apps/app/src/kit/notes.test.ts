import { describe, expect, it } from 'vitest';
import { settleNotes } from './notes';

describe('notes beside a sheet', () => {
  it('stand level with their words where there is room', () => {
    expect(settleNotes([{ key: 'a', y: 0, height: 60 }, { key: 'b', y: 200, height: 40 }])).toEqual({ a: 0, b: 0 });
  });

  it('move down only as far as the note above needs, and pass the move on', () => {
    const moved = settleNotes([{ key: 'c', y: 90, height: 20 }, { key: 'a', y: 0, height: 60 }, { key: 'b', y: 40, height: 40 }]);
    expect(moved).toEqual({ a: 0, b: 36, c: 42 });
  });
});
