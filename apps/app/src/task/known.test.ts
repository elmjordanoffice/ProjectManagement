import { describe, expect, it, vi } from 'vitest';
import { nameIn } from './known';

vi.mock('../lib/trpc', () => ({}));
vi.mock('../state/session', () => ({}));

describe('what a task is called before its plan has come', () => {
  it('is read wherever an answer names it', () => {
    expect(nameIn({ tasks: [{ id: 'a', name: 'Design' }, { id: 'b', name: 'Build', parentId: 'a' }] }, 'b')).toBe('Build');
    expect(nameIn({ matters: [{ kind: 'facts', count: 2 }, { kind: 'chain', tasks: [{ taskId: 'c', name: 'Map lab results', owners: [{ name: 'Yousef' }] }], next: [] }] }, 'c')).toBe('Map lab results');
    expect(nameIn({ matters: [{ kind: 'asked', taskId: 'd', taskName: 'Load test', askedBy: 'Layla' }] }, 'd')).toBe('Load test');
  });

  it('is not guessed from what only points at it', () => {
    expect(nameIn({ tasks: [{ id: 'b', name: 'Build', parentId: 'a' }] }, 'a')).toBeNull();
    expect(nameIn({ decision: { taskId: 'a', question: 'When?' } }, 'a')).toBeNull();
    expect(nameIn(undefined, 'a')).toBeNull();
  });
});
