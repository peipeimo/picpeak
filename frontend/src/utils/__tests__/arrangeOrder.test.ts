import { describe, it, expect } from 'vitest';
import { moveItem, orderChanged } from '../arrangeOrder';

describe('moveItem', () => {
  it('moves forward and backward, shifting the rest', () => {
    expect(moveItem(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c']);
  });

  it('clamps past the ends and never mutates the input', () => {
    const list = ['a', 'b', 'c'];
    expect(moveItem(list, 0, 99)).toEqual(['b', 'c', 'a']);
    expect(moveItem(list, 2, -5)).toEqual(['c', 'a', 'b']);
    expect(moveItem(list, 1, 1)).toEqual(['a', 'b', 'c']);
    expect(list).toEqual(['a', 'b', 'c']);
  });
});

describe('orderChanged', () => {
  it('sees order and content changes only', () => {
    expect(orderChanged([1, 2, 3], [1, 2, 3])).toBe(false);
    expect(orderChanged([1, 3, 2], [1, 2, 3])).toBe(true);
    expect(orderChanged([1, 2], [1, 2, 3])).toBe(true);
  });
});
