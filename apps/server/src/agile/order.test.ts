import { describe, expect, it } from 'vitest';
import { orderFor, placeFor } from './order';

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

describe('a drag in the backlog names only the item and those it passes', () => {
  const group = ['a', 'b', 'c', 'd', 'e'];

  it('lists the items it passes, in their new order, dragged down or up', () => {
    expect(placeFor(group, 'b', 3)).toEqual(['c', 'd', 'b']);
    expect(placeFor(group, 'd', 1)).toEqual(['d', 'b', 'c']);
    expect(placeFor(group, 'e', 0)).toEqual(['e', 'a', 'b', 'c', 'd']);
  });

  it('agrees with the menu’s moves for a neighbour’s place, the top and the bottom', () => {
    expect(placeFor(group, 'c', 1)).toEqual(orderFor(group, 'c', 'up'));
    expect(placeFor(group, 'c', 3)).toEqual(orderFor(group, 'c', 'down'));
    expect(placeFor(group, 'c', 0)).toEqual(orderFor(group, 'c', 'top'));
    expect(placeFor(group, 'c', 4)).toEqual(orderFor(group, 'c', 'bottom'));
  });

  it('changes nothing for its own place, a place outside the group or an item not in it', () => {
    expect(placeFor(group, 'c', 2)).toBeNull();
    expect(placeFor(group, 'c', 5)).toBeNull();
    expect(placeFor(group, 'c', -1)).toBeNull();
    expect(placeFor(group, 'x', 0)).toBeNull();
  });
});
