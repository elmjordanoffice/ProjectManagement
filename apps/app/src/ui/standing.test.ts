import { expect, it } from 'vitest';
import { standing } from './standing';

type One = Parameters<typeof standing>[1] & { id: number };
const undo = () => undefined;
const said = (id: number, message: string, more: Partial<One> = {}): One => ({ id, tone: 'success', message, ...more });
const after = (...all: One[]) => all.reduce<One[]>(standing, []).map((one) => one.id);

it('keeps the way back of each of two that say the same', () => {
  expect(after(said(1, 'Removed', { action: undo }), said(2, 'Removed', { action: undo }))).toEqual([1, 2]);
  // Without one, the same words are one message, and what carries a way back stands beside it.
  expect(after(said(1, 'Saved'), said(2, 'Saved'))).toEqual([2]);
  expect(after(said(1, 'Saved', { action: undo }), said(2, 'Saved'), said(3, 'Saved'))).toEqual([1, 3]);
});

it('asks one question once, however often it is asked', () => {
  const asked = { tone: 'asked', action: undo } as const;
  expect(after(said(1, 'Undo it?', asked), said(2, 'Undo it?', asked))).toEqual([2]);
});

it('stands three at once: what there is nothing to lose with goes first, and then the oldest', () => {
  const removed = (id: number) => said(id, 'Removed', { action: undo });
  expect(after(removed(1), said(2, 'Saved'), removed(3), removed(4))).toEqual([1, 3, 4]);
  expect(after(said(1, 'Not saved', { tone: 'error' }), removed(2), said(3, 'Saved'), removed(4))).toEqual([1, 2, 4]);
  expect(after(removed(1), removed(2), removed(3), removed(4))).toEqual([2, 3, 4]);
});
