import { describe, expect, it } from 'vitest';
import { plan as planOf, task } from '../../../tasks/fixture';
import { taskName } from './taskName';

describe('a new name, drawn before the server has answered', () => {
  const [a, b] = [task('a'), task('b')] as const;
  it('stands in its own row, at the version the server gave, and leaves every other row as it is', () => {
    const plan = taskName.draw(planOf([a, b]), { taskId: 'a', name: 'Draw the forms' });
    expect(plan.tasks[0]).toEqual({ ...a, name: 'Draw the forms' });
    expect(plan.tasks[1]).toBe(b);
  });

  it('is put back to what the row was called, and has nothing to put back in a plan without it', () => {
    expect(taskName.back(planOf([a, b]), { taskId: 'a', name: 'Draw the forms' })).toEqual({ taskId: 'a', name: a.name });
    expect(taskName.back(planOf([b]), { taskId: 'a', name: 'Draw the forms' })).toBeNull();
    expect(taskName.see(planOf([b]), { taskId: 'a', name: 'Draw the forms' })).toBeNull();
  });
});
