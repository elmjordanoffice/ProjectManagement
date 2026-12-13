import { describe, expect, it } from 'vitest';
import { orderFor } from './order';

describe('a move in the backlog names only the items that change places', () => {
  const group = ['a', 'b', 'c', 'd'];

  it('swaps an item with its neighbour to move it up or down', () => {
    expect(orderFor(group, 'c', 'up')).toEqual(['c', 'b']);
    expect(orderFor(group, 'b', 'down')).toEqual(['c', 'b']);
  });

  it('lists the items it passes to move it to the top or the bottom', () => {
    expect(orderFor(group, 'c', 'top')).toEqual(['c', 'a', 'b']);
    expect(orderFor(group, 'b', 'bottom')).toEqual(['c', 'd', 'b']);
  });

  it('changes nothing for a move that would leave it where it is, or for an item not in the group', () => {
    expect(orderFor(group, 'a', 'up')).toBeNull();
    expect(orderFor(group, 'a', 'top')).toBeNull();
    expect(orderFor(group, 'd', 'down')).toBeNull();
    expect(orderFor(group, 'd', 'bottom')).toBeNull();
    expect(orderFor(group, 'x', 'up')).toBeNull();
  });
});
