import { describe, expect, it } from 'vitest';
import { calledHere, holdsFor, sinceReturned } from './beside';
import type { SheetItem } from './facts';

const bare = (s: string) => s.replace(/[\u2060\u2066-\u2069\u200e\u200f]/g, '').replaceAll('\u00a0', ' ');
const file = (id: string, title: string, description: string | null = null) => ({ type: 'file', kind: 'deliverable', id, title, description, label: null }) as unknown as SheetItem;
const [guide, photo] = [file('g1', 'User guide'), file('p1', 'Go-live day', 'The results screen at the first clinic on go-live day.')];

describe('who else can read a pack here', () => {
  it('says in one line what it holds that a role doesn’t see', () => {
    expect(holdsFor('en', 'team', ['changes', 'payments'], 0)).toBe('Holds change requests and payments the team doesn’t see');
    expect(holdsFor('en', 'observer', ['payments'], 3)).toBe('Holds payments and 3 files observers don’t see');
    expect(bare(holdsFor('ar', 'team', ['changes', 'payments'], 3)!)).toBe('تتضمن ما لا يطّلع عليه الفريق: طلبات تغيير، دفعات و3 ملفات');
    expect(holdsFor('en', 'team', [], 0)).toBeNull();
  });
});

describe('a file that changed after the pack was approved', () => {
  it('has the name that the sheet gives it, though the server names it by its description', () => {
    expect(calledHere('en', [guide, photo], 'The results screen at the first clinic on go-live day.')).toBe('Go-live day');
    expect(calledHere('en', [guide], 'Hosting letter.')).toBe('Hosting letter');
  });
});

describe('a pack made from a returned one', () => {
  const why = 'The user guide has no Arabic edition.';
  it('keeps the words beside the file they speak of until a newer one is in', () => {
    expect(sinceReturned('en', why, [photo, guide], [guide, photo], {})).toEqual({ about: guide, fresh: [] });
    expect(sinceReturned('en', why, [photo, file('g2', 'User guide')], [guide, photo], {})).toEqual({ about: null, fresh: ['User guide'] });
  });
  it('names no file where the words speak of none', () => {
    expect(sinceReturned('en', 'Two dates are wrong.', [guide], [guide], {}).about).toBeNull();
  });
});
