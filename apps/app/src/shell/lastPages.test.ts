import { describe, expect, it } from 'vitest';
import { lastOf, listFrom, visited } from './lastPages';

const offered = ['today', 'schedule', 'risks', 'budget', 'team'].map((key) => ({ key }));
const keys = (list: { key: string }[]) => list.map(({ key }) => key);

describe('the pages a person had open last', () => {
  it('has the last one first, each of them once', () => {
    const list = ['today', 'schedule', 'today', 'risks'].reduce(visited, [] as string[]);
    expect(list).toEqual(['risks', 'today', 'schedule']);
    expect(listFrom(list.join(' '))).toEqual(list);
    expect(listFrom(null)).toEqual([]);
  });

  it('shows three, and none that isn’t offered now', () => {
    expect(keys(lastOf(['health', 'budget', 'today', 'risks', 'team'], offered))).toEqual(['budget', 'today', 'risks']);
    expect(lastOf(['health'], offered)).toEqual([]);
  });

  it('keeps no more than it may need', () => {
    expect(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].reduce(visited, [] as string[])).toEqual(['h', 'g', 'f', 'e', 'd', 'c']);
  });
});
