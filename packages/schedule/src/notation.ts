import type { Lag, LinkType } from './types';

/** One entry of a predecessors cell: which task, how it links, and the lag. */
export interface PredecessorLink {
  predecessorId: string;
  type: LinkType;
  lag: Lag;
}

export type PredecessorParse =
  | { ok: true; links: PredecessorLink[] }
  | { ok: false; error: { code: 'syntax' | 'unknown_row' | 'duplicate_row'; at: string } };

// Row, optional type, optional signed lag with an optional unit: "5SS+2d", "9sf + 50%", "3".
const ITEM = /^(\d+)\s*(FS|SS|FF|SF)?\s*(?:([+-])\s*(\d+)\s*([d%])?)?$/i;
// Arabic text fields slip in direction marks the person cannot see; they carry no meaning here.
const INVISIBLE = /[؜‎‏‪-‮⁦-⁩]/g;

/** Arabic-Indic and Persian digits to ASCII, and the Arabic percent sign to '%'. */
function normalise(text: string): string {
  return text
    .replace(INVISIBLE, '')
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(/٪/g, '%');
}

/**
 * Reads MS Project-style predecessor text such as `3, 5SS+2d, 7FF-1d, 9SF+50%`. The type defaults
 * to FS and the unit to working days. Arabic digits and the Arabic comma are accepted, letters in
 * any case, and blank entries are skipped. `at` is the entry as typed, for highlighting.
 */
export function parsePredecessors(text: string, rowToId: (row: number) => string | undefined): PredecessorParse {
  const links: PredecessorLink[] = [];
  const seen = new Set<string>();
  for (const raw of text.split(/[,،]/)) {
    const at = raw.trim();
    const item = normalise(at).trim();
    if (!item) continue;
    const match = ITEM.exec(item);
    if (!match) return { ok: false, error: { code: 'syntax', at } };
    const id = rowToId(Number(match[1]));
    if (id === undefined) return { ok: false, error: { code: 'unknown_row', at } };
    // One link per pair, as in MS Project; a repeat is almost always a typo.
    if (seen.has(id)) return { ok: false, error: { code: 'duplicate_row', at } };
    seen.add(id);
    const magnitude = match[4] ? Number(match[4]) : 0;
    links.push({
      predecessorId: id,
      type: (match[2]?.toUpperCase() ?? 'FS') as LinkType,
      lag: { value: match[3] === '-' && magnitude > 0 ? -magnitude : magnitude, unit: match[5] === '%' ? '%' : 'd' },
    });
  }
  return { ok: true, links };
}

/**
 * The canonical text for a task's predecessors: `3`, `5SS+2d`, `7FF-1d`, `9SF+50%`. FS is left out
 * when there is no lag; with a lag it is written out, as MS Project does. Links whose predecessor
 * has no row (hidden or filtered out) are left out.
 */
export function formatPredecessors(
  links: readonly PredecessorLink[],
  idToRow: (id: string) => number | undefined,
  separator = ', ',
): string {
  const parts: string[] = [];
  for (const link of links) {
    const row = idToRow(link.predecessorId);
    if (row === undefined) continue;
    const { value, unit } = link.lag;
    const lag = value === 0 ? '' : `${value > 0 ? '+' : '-'}${Math.abs(value)}${unit}`;
    const type = link.type === 'FS' && lag === '' ? '' : link.type;
    parts.push(`${row}${type}${lag}`);
  }
  return parts.join(separator);
}
