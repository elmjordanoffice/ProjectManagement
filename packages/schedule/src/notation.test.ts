import { describe, expect, it } from 'vitest';
import { formatPredecessors, parsePredecessors } from './notation';

const rows = ['', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'];
const rowToId = (row: number) => (row >= 1 && row < rows.length ? rows[row] : undefined);
const idToRow = (id: string) => {
  const row = rows.indexOf(id);
  return row >= 1 ? row : undefined;
};

describe('predecessor notation', () => {
  it('reads every link type with lags, leads and percent lags', () => {
    expect(parsePredecessors('3, 5SS+2d, 7FF-1d, 9SF+50%', rowToId)).toEqual({
      ok: true,
      links: [
        { predecessorId: 'c', type: 'FS', lag: { value: 0, unit: 'd' } },
        { predecessorId: 'e', type: 'SS', lag: { value: 2, unit: 'd' } },
        { predecessorId: 'g', type: 'FF', lag: { value: -1, unit: 'd' } },
        { predecessorId: 'i', type: 'SF', lag: { value: 50, unit: '%' } },
      ],
    });
  });

  it('defaults to finish-to-start and working days, in any case and spacing', () => {
    expect(parsePredecessors(' 5 ss + 2 , 3+1, 4fs-2D ', rowToId)).toEqual({
      ok: true,
      links: [
        { predecessorId: 'e', type: 'SS', lag: { value: 2, unit: 'd' } },
        { predecessorId: 'c', type: 'FS', lag: { value: 1, unit: 'd' } },
        { predecessorId: 'd', type: 'FS', lag: { value: -2, unit: 'd' } },
      ],
    });
  });

  it('reads Arabic-Indic digits, the Arabic comma and the Arabic percent sign', () => {
    expect(parsePredecessors('٣، ٥SS+٢d، ١٢FF-٣٠٪', rowToId)).toEqual({
      ok: true,
      links: [
        { predecessorId: 'c', type: 'FS', lag: { value: 0, unit: 'd' } },
        { predecessorId: 'e', type: 'SS', lag: { value: 2, unit: 'd' } },
        { predecessorId: 'l', type: 'FF', lag: { value: -30, unit: '%' } },
      ],
    });
  });

  it('ignores invisible direction marks that Arabic text fields add', () => {
    expect(parsePredecessors('‏3‎, ⁦5SS+2d⁩', rowToId)).toMatchObject({ ok: true, links: [{ predecessorId: 'c' }, { predecessorId: 'e' }] });
  });

  it('reads blank text as no predecessors and skips empty entries', () => {
    expect(parsePredecessors('', rowToId)).toEqual({ ok: true, links: [] });
    expect(parsePredecessors('  ', rowToId)).toEqual({ ok: true, links: [] });
    expect(parsePredecessors('3,,5,', rowToId)).toMatchObject({ ok: true, links: [{ predecessorId: 'c' }, { predecessorId: 'e' }] });
  });

  it('points at the entry it cannot read', () => {
    expect(parsePredecessors('3, 5XX', rowToId)).toEqual({ ok: false, error: { code: 'syntax', at: '5XX' } });
    expect(parsePredecessors('SS+2', rowToId)).toEqual({ ok: false, error: { code: 'syntax', at: 'SS+2' } });
    expect(parsePredecessors('3SS2d', rowToId)).toEqual({ ok: false, error: { code: 'syntax', at: '3SS2d' } });
    expect(parsePredecessors('3+1.5d', rowToId)).toEqual({ ok: false, error: { code: 'syntax', at: '3+1.5d' } });
    expect(parsePredecessors('3; 4', rowToId)).toEqual({ ok: false, error: { code: 'syntax', at: '3; 4' } });
  });

  it('points at a row that does not exist or appears twice', () => {
    expect(parsePredecessors('3, 99SS', rowToId)).toEqual({ ok: false, error: { code: 'unknown_row', at: '99SS' } });
    expect(parsePredecessors('0', rowToId)).toEqual({ ok: false, error: { code: 'unknown_row', at: '0' } });
    expect(parsePredecessors('3, ٣SS', rowToId)).toEqual({ ok: false, error: { code: 'duplicate_row', at: '٣SS' } });
  });

  it('writes the canonical text, leaving out FS without lag and zero lags', () => {
    expect(
      formatPredecessors(
        [
          { predecessorId: 'c', type: 'FS', lag: { value: 0, unit: 'd' } },
          { predecessorId: 'e', type: 'SS', lag: { value: 2, unit: 'd' } },
          { predecessorId: 'g', type: 'FF', lag: { value: -1, unit: 'd' } },
          { predecessorId: 'i', type: 'SF', lag: { value: 50, unit: '%' } },
          { predecessorId: 'd', type: 'FS', lag: { value: 3, unit: 'd' } },
          { predecessorId: 'f', type: 'SS', lag: { value: 0, unit: '%' } },
        ],
        idToRow,
      ),
    ).toBe('3, 5SS+2d, 7FF-1d, 9SF+50%, 4FS+3d, 6SS');
  });

  it('leaves out links whose predecessor has no row and takes another separator', () => {
    const links = [
      { predecessorId: 'c', type: 'FS' as const, lag: { value: 0, unit: 'd' as const } },
      { predecessorId: 'gone', type: 'FS' as const, lag: { value: 0, unit: 'd' as const } },
      { predecessorId: 'e', type: 'SS' as const, lag: { value: 1, unit: 'd' as const } },
    ];
    expect(formatPredecessors(links, idToRow, '، ')).toBe('3، 5SS+1d');
  });

  it('round-trips canonical text and links', () => {
    for (const text of ['3', '5SS+2d', '7FF-1d', '9SF+50%', '3, 5SS+2d, 7FF-1d, 9SF+50%', '4FS+3d, 1SF-10%', '']) {
      const parsed = parsePredecessors(text, rowToId);
      expect(parsed.ok).toBe(true);
      if (parsed.ok) {
        expect(formatPredecessors(parsed.links, idToRow)).toBe(text);
        expect(parsePredecessors(formatPredecessors(parsed.links, idToRow), rowToId)).toEqual(parsed);
      }
    }
  });
});
