/**
 * People who need the reader (docs/redesign.md section 2): avatars, each in a workload ring, those
 * needing attention first and larger. Rings keep their size and wrap onto more rows rather than
 * shrink (docs/design-system.md section 14.2).
 */
import { round } from './geometry';
import { SIZES, type Dir, type Drawing } from './sizes';

export interface PersonInput {
  id: string;
  /** How much needs the reader's attention from this person; 0 for none. Higher comes first. */
  attention: number;
}

export interface PlacedPerson {
  id: string;
  attention: boolean;
  /** The ring's diameter. */
  size: number;
  /** The person's slot: the ring, with their name and words beneath it. */
  x: number;
  y: number;
  width: number;
  row: number;
}

export interface PeopleLayout {
  people: PlacedPerson[];
  rows: number;
  /** The width of the widest row, so a short row can be centred. */
  used: number;
}

/** Those who need attention first, most first; the rest keep the order given. */
export function orderPeople<T extends PersonInput>(people: readonly T[]): T[] {
  return people
    .map((p, i) => ({ p, i }))
    .sort((a, b) => {
      const pa = a.p.attention > 0 ? 1 : 0;
      const pb = b.p.attention > 0 ? 1 : 0;
      return pb - pa || (pa ? b.p.attention - a.p.attention : 0) || a.i - b.i;
    })
    .map(({ p }) => p);
}

export function layoutPeople({
  people,
  width,
  drawing,
  slotWidth = (size: number) => Math.max(size, 80),
  gap = 12,
  dir = 'ltr',
}: {
  people: readonly PersonInput[];
  width: number;
  drawing: Drawing;
  /** How wide a person's slot is for a ring of this size, so names have room under small rings. */
  slotWidth?: (size: number) => number;
  gap?: number;
  dir?: Dir;
}): PeopleLayout {
  const ordered = orderPeople(people);
  const placed: PlacedPerson[] = [];
  let row = 0;
  let at = 0;
  let used = 0;
  for (const p of ordered) {
    const attention = p.attention > 0;
    const size = SIZES.personRing[attention ? 'attention' : 'other'][drawing];
    const w = slotWidth(size);
    if (at > 0 && at + w > width) {
      row += 1;
      at = 0;
    }
    placed.push({ id: p.id, attention, size, x: round(dir === 'rtl' ? width - at - w : at), y: 0, width: w, row });
    at += w + gap;
    used = Math.max(used, at - gap);
  }
  return { people: placed, rows: placed.length > 0 ? row + 1 : 0, used: round(used) };
}
